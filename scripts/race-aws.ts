/**
 * Race test against the DEPLOYED table: 50 volunteers claim 1 blanket each from a stock of 10.
 * Exactly 10 must win, stock must end at 0, and the need must show 90 remaining.
 *
 *   TABLE_NAME=<table from the stack outputs> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts
 *
 * Every record it creates carries a unique tag in its key or ids, and all of them
 * (stock, need, claims, volunteer counters, audit events) are deleted afterwards.
 */
import { randomUUID } from 'node:crypto';
import { DeleteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { makeDocClient } from '../api/src/table.js';
import { createRepo } from '../api/src/repo.js';

const table = process.env.TABLE_NAME;
const region = process.env.AWS_REGION ?? 'ap-southeast-2';
if (!table) throw new Error('Set TABLE_NAME to the deployed table name');

const client = makeDocClient({ region });
const repo = createRepo(client, table);
const tag = `RACE${randomUUID().slice(0, 6)}`;
const ATTEMPTS = 50;
const STOCK = 10;

async function cleanup(): Promise<number> {
  let removed = 0;
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await client.send(new ScanCommand({ TableName: table, ExclusiveStartKey: startKey }));
    for (const item of page.Items ?? []) {
      if (JSON.stringify(item).includes(tag)) {
        await client.send(new DeleteCommand({ TableName: table, Key: { PK: item.PK, SK: item.SK } }));
        removed++;
      }
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return removed;
}

async function main() {
  const pointId = `${tag}-P`;
  await repo.putStock(pointId, { blanket: STOCK });
  const need = await repo.upsertNeed({
    shelterId: `${tag}-S`,
    remaining: { blanket: 100 },
    requested: { blanket: 100 },
    flags: { womenChildren: false, elderly: false, wetNight: false },
    peopleTonight: 100,
    source: 'app',
  });
  const now = new Date();
  const started = Date.now();
  const results = await Promise.all(
    Array.from({ length: ATTEMPTS }, (_, i) =>
      repo.claim({ claimId: `${tag}-C${i}`, volunteerId: `${tag}-v${i}`, pointId, needId: need.id, item: 'blanket', qty: 1, now })),
  );
  const ms = Date.now() - started;
  const won = results.filter((r) => r.ok).length;
  const lost = results.filter((r) => !r.ok);
  const stock = (await repo.getStock(pointId))!.available.blanket;
  const remaining = (await repo.getNeed(need.id))!.remaining.blanket;
  console.log(`race on AWS (${region}): ${ATTEMPTS} attempts, ${won} won, stock ${stock}, need remaining ${remaining}, ${ms} ms`);
  console.log(`losers' reasons: ${[...new Set(lost.map((r) => (r.ok ? '' : r.reason)))].join(', ') || 'none'}`);
  const pass = won === STOCK && stock === 0 && remaining === 100 - STOCK;
  console.log(pass ? 'PASS: exactly 10 won, no oversell' : 'FAIL');
  process.exitCode = pass ? 0 : 1;
}

main()
  .catch((e) => {
    console.error('race failed:', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    const removed = await cleanup().catch((e) => {
      console.error('cleanup failed (remove items containing the tag manually):', tag, e instanceof Error ? e.message : e);
      return -1;
    });
    console.log(`cleanup: removed ${removed} test items tagged ${tag}`);
  });
