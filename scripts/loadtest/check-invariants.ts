/**
 * Reads a BlanketRun table and asserts the claim invariants the load test must not break:
 *   1. zero oversell: no stock or need count below 0;
 *   2. stock reconciles: available + units in live claims (held, picked, delivered, redirected) == initial stock;
 *   3. needs reconcile: requested - remaining == units in non-expired claims (needs the load test never reduces);
 *   4. zero duplicate claims: one `claimed` event per claim, one claim item per `claimed` event;
 *   5. each volunteer's active counter equals their live claims and never exceeds the cap.
 *
 *   DDB_ENDPOINT=http://localhost:8000 npx tsx scripts/loadtest/check-invariants.ts <table> [initial.json]
 *   initial.json: { "P1": { "blanket": 100 } }  (initial stock by point; without it check 2 is skipped)
 * Exit code 1 on any violation.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ScanCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { makeDocClient } from '../../api/src/table.js';

type Raw = Record<string, any>;
export type Initial = Record<string, Record<string, number>>;
export interface InvariantReport {
  ok: boolean;
  violations: string[];
  warnings: string[];
  stats: { claims: number; claimedEvents: number; stock: number; needs: number; byStatus: Record<string, number> };
}

const LIVE = new Set(['held', 'picked', 'delivered', 'redirected']);
const ACTIVE = new Set(['held', 'picked', 'redirected']);

export async function scanAll(client: DynamoDBDocumentClient, table: string): Promise<Raw[]> {
  const out: Raw[] = [];
  let ExclusiveStartKey: Record<string, any> | undefined;
  do {
    const r = await client.send(new ScanCommand({ TableName: table, ExclusiveStartKey }));
    out.push(...((r.Items ?? []) as Raw[]));
    ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return out;
}

export async function checkInvariants(client: DynamoDBDocumentClient, table: string, initial?: Initial, maxActive = 3): Promise<InvariantReport> {
  const items = await scanAll(client, table);
  const pk = (p: string) => items.filter((i) => String(i.PK).startsWith(p));
  const stock = pk('POINT#').filter((i) => i.SK === 'STOCK');
  const needs = pk('NEED#').filter((i) => i.SK === 'META');
  const claims = pk('CLAIM#').filter((i) => i.SK === 'META');
  const events = pk('EVENT#');
  const active = pk('VOLACTIVE#');
  const violations: string[] = [];
  const warnings: string[] = [];

  // 1. no negatives
  for (const s of stock) for (const [k, v] of Object.entries(s.available ?? {})) if (Number(v) < 0) violations.push(`oversell: stock ${s.pointId}/${k} = ${v}`);
  for (const n of needs) for (const [k, v] of Object.entries(n.remaining ?? {})) if (Number(v) < 0) violations.push(`oversell: need ${n.id}/${k} remaining = ${v}`);

  // 2. stock reconciles
  const liveByPoint: Record<string, Record<string, number>> = {};
  for (const c of claims) if (LIVE.has(c.status)) { const p = (liveByPoint[c.pointId] ??= {}); p[c.item] = (p[c.item] ?? 0) + Number(c.qty); }
  if (initial) {
    for (const [p, items0] of Object.entries(initial)) {
      const s = stock.find((x) => x.pointId === p);
      for (const [k, start] of Object.entries(items0)) {
        const have = Number(s?.available?.[k] ?? 0);
        const out = liveByPoint[p]?.[k] ?? 0;
        if (have + out !== start) violations.push(`stock does not reconcile: ${p}/${k} available ${have} + claimed ${out} != initial ${start}`);
      }
    }
  } else warnings.push('no initial stock given: stock reconciliation skipped');

  // 3. needs reconcile (only needs with no detached claim: reduceNeed is not part of the load test)
  const detachedNeeds = new Set(claims.filter((c) => c.detached === true).map((c) => c.needId));
  for (const n of needs) {
    if (detachedNeeds.has(n.id)) continue;
    for (const [k, req] of Object.entries(n.requested ?? {})) {
      const taken = claims.filter((c) => c.needId === n.id && c.item === k && c.status !== 'expired').reduce((a, c) => a + Number(c.qty), 0);
      const diff = Number(req) - Number(n.remaining?.[k] ?? 0);
      if (diff !== taken) violations.push(`need does not reconcile: ${n.id}/${k} requested ${req} - remaining ${n.remaining?.[k] ?? 0} = ${diff}, claims hold ${taken}`);
    }
  }

  // 4. duplicate claims
  const claimedEvents = events.filter((e) => e.type === 'claimed');
  const perId = new Map<string, number>();
  for (const e of claimedEvents) perId.set(e.claimId, (perId.get(e.claimId) ?? 0) + 1);
  for (const [cid, n] of perId) if (n > 1) violations.push(`duplicate claim: ${cid} was claimed ${n} times`);
  const claimIds = new Set(claims.map((c) => c.id));
  for (const cid of perId.keys()) if (!claimIds.has(cid)) violations.push(`claimed event without a claim item: ${cid}`);
  for (const c of claims) if (!perId.has(c.id)) violations.push(`claim without a claimed event: ${c.id}`);

  // 5. active counters
  const liveBy = new Map<string, number>();
  for (const c of claims) if (ACTIVE.has(c.status)) liveBy.set(c.volunteerId, (liveBy.get(c.volunteerId) ?? 0) + 1);
  const counted = new Map(active.map((a) => [String(a.PK).slice('VOLACTIVE#'.length), Number(a.active)]));
  for (const [v, n] of counted) {
    if (n > maxActive) violations.push(`volunteer ${v} has ${n} active claims (cap ${maxActive})`);
    if (n !== (liveBy.get(v) ?? 0)) violations.push(`active counter of ${v} is ${n}, live claims ${liveBy.get(v) ?? 0}`);
  }
  for (const [v, n] of liveBy) if (!counted.has(v)) violations.push(`volunteer ${v} has ${n} live claims and no counter`);

  const byStatus: Record<string, number> = {};
  for (const c of claims) byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
  return {
    ok: violations.length === 0, violations, warnings,
    stats: { claims: claims.length, claimedEvents: claimedEvents.length, stock: stock.length, needs: needs.length, byStatus },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [table, initialFile] = process.argv.slice(2);
  if (!table) { console.error('usage: check-invariants.ts <table> [initial.json]'); process.exit(2); }
  const client = makeDocClient({ endpoint: process.env.DDB_ENDPOINT ?? 'http://localhost:8000', region: 'ap-south-1' });
  const initial = initialFile ? (JSON.parse(readFileSync(initialFile, 'utf8')) as Initial) : undefined;
  checkInvariants(client, table, initial).then((r) => {
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.ok ? 0 : 1);
  });
}
