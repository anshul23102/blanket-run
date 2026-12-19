// The load test's invariant checker must itself catch the bugs it exists to catch.
import { describe, it, expect, beforeAll } from 'vitest';
import { UpdateCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { client, id } from './helpers.js';
import { createRepo } from '../src/repo.js';
import { ensureTable } from '../src/table.js';
import { checkInvariants } from '../../scripts/loadtest/check-invariants.js';

const T = `BlanketRunInv-${id('t')}`;
const repo = createRepo(client, T);
const flags = { womenChildren: false, elderly: false, wetNight: false };
beforeAll(async () => { await ensureTable(client, T); });

async function world() {
  const p = id('P'); const v = id('vol');
  await repo.putStock(p, { blanket: 10 });
  const need = await repo.upsertNeed({ shelterId: id('S'), remaining: { blanket: 8 }, requested: { blanket: 8 }, flags, peopleTonight: 8, source: 'app' });
  const now = new Date();
  const c1 = id('c');
  await repo.claim({ claimId: c1, volunteerId: v, pointId: p, needId: need.id, item: 'blanket', qty: 3, now, maxActive: 3 });
  return { p, v, need, c1, now, initial: { [p]: { blanket: 10 } } };
}

describe('checkInvariants', () => {
  it('passes on an honest table', async () => {
    const w = await world();
    const r = await checkInvariants(client, T, w.initial);
    expect(r.violations.filter((x) => x.includes(w.p) || x.includes(w.need.id))).toEqual([]);
    expect(r.stats.claims).toBeGreaterThan(0);
  });
  it('catches oversell, an unreconciled stock count, a double decrement and a missing counter', async () => {
    const w = await world();
    await client.send(new UpdateCommand({ TableName: T, Key: { PK: `POINT#${w.p}`, SK: 'STOCK' }, UpdateExpression: 'SET available.blanket = :n', ExpressionAttributeValues: { ':n': -2 } }));
    let r = await checkInvariants(client, T, w.initial);
    expect(r.violations.some((x) => x.startsWith('oversell: stock') && x.includes(w.p))).toBe(true);
    expect(r.violations.some((x) => x.startsWith('stock does not reconcile') && x.includes(w.p))).toBe(true);

    await client.send(new UpdateCommand({ TableName: T, Key: { PK: `NEED#${w.need.id}`, SK: 'META' }, UpdateExpression: 'SET remaining.blanket = :n', ExpressionAttributeValues: { ':n': 1 } }));
    r = await checkInvariants(client, T, w.initial);
    expect(r.violations.some((x) => x.startsWith('need does not reconcile') && x.includes(w.need.id))).toBe(true);

    await client.send(new PutCommand({ TableName: T, Item: { PK: `VOLACTIVE#${w.v}`, SK: 'META', active: 5 } }));
    r = await checkInvariants(client, T, w.initial);
    expect(r.violations.some((x) => x.includes(`volunteer ${w.v}`) && x.includes('cap 3'))).toBe(true);
  });
  it('catches a claim that was applied twice (two claimed events)', async () => {
    const w = await world();
    await repo.logEvent('claimed', { claimId: w.c1, pointId: w.p, needId: w.need.id, item: 'blanket', qty: 3 }, w.now);
    const r = await checkInvariants(client, T, w.initial);
    expect(r.violations.some((x) => x.startsWith('duplicate claim') && x.includes(w.c1))).toBe(true);
  });
  it('warns, not fails, when no initial stock is given', async () => {
    const r = await checkInvariants(client, T);
    expect(r.warnings.length).toBe(1);
  });
});
