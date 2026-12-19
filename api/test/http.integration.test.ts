// End to end through the local dev server and the real DynamoDB repo.
// Skipped when DynamoDB Local is not reachable on DDB_ENDPOINT (default :8000).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { startLocalServer } from '../src/local-server.js';
import { makeDocClient, ensureTable, TABLE_NAME } from '../src/table.js';
import { createRepo } from '../src/repo.js';

const ENDPOINT = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
const ddbUp = await fetch(ENDPOINT).then(() => true, () => false);

describe.skipIf(!ddbUp)('HTTP API on DynamoDB Local', () => {
  let server: Server;
  let base: string;
  const silent = { info() {}, warn() {}, error() {} };

  beforeAll(async () => {
    process.env.DEV_AUTH = '1';
    const client = makeDocClient({ endpoint: ENDPOINT, region: 'ap-south-1' });
    await ensureTable(client, TABLE_NAME);
    server = await startLocalServer(0, { repo: createRepo(client, TABLE_NAME), logger: silent });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server?.close(r));
    delete process.env.DEV_AUTH;
  });

  const req = (method: string, path: string, headers: Record<string, string>, body?: unknown) =>
    fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const coord = { 'x-dev-role': 'coordinator', 'x-dev-sub': 'it-coord' };
  const shelter = { 'x-dev-role': 'shelter', 'x-dev-sub': 'it-care', 'x-dev-shelter': 'S002' };
  // Unique per run: the table outlives a run and each volunteer may hold at most 3 active claims.
  const runId = Math.random().toString(36).slice(2, 8);
  const volId = (n: number) => `it-vol-${runId}-${n}`;
  const vol = (n: number) => ({ 'x-dev-role': 'volunteer', 'x-dev-sub': volId(n) });

  it('shelter posts, coordinator stocks, two volunteers race for the last blanket: one wins', async () => {
    const needRes = await req('POST', '/needs', shelter, {
      shelterId: 'S002', counts: { blanket: 5 }, flags: { womenChildren: true, elderly: false, wetNight: false }, peopleTonight: 5,
    });
    expect(needRes.status).toBe(201);
    const { need } = await needRes.json() as { need: { id: string; priority: number } };
    expect(need.priority).toBeGreaterThan(0);

    expect((await req('POST', '/stock/P6', coord, { counts: { blanket: 1 } })).status).toBe(200);

    const body = (claimId: string) => ({ claimId, pointId: 'P6', needId: need.id, item: 'blanket', qty: 1 });
    const [a, b] = await Promise.all([
      req('POST', '/claims', vol(1), body(`it-${randomUUID().slice(0, 8)}`)),
      req('POST', '/claims', vol(2), body(`it-${randomUUID().slice(0, 8)}`)),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const loser = a.status === 409 ? a : b;
    expect(await loser.json()).toMatchObject({ reason: 'stock' });

    const boardRes = await req('GET', '/board', coord);
    expect(boardRes.status).toBe(200);
    const boardJson = await boardRes.json() as { needs: { id: string }[]; metrics: unknown };
    expect(boardJson.needs.some((n) => n.id === need.id)).toBe(true);
    expect(boardJson.metrics).toHaveProperty('needsMetWithin24h');
  });

  it('dev pipeline: reducing a need mid-route redirects the volunteer, polled via /vol/<id>/events', async () => {
    const since = new Date(Date.now() - 1000).toISOString();
    const flags = { womenChildren: false, elderly: false, wetNight: false };
    const needRes = await req('POST', '/needs', shelter, { shelterId: 'S002', counts: { blanket: 10 }, flags, peopleTonight: 10 });
    const { need } = await needRes.json() as { need: { id: string } };
    expect((await req('POST', '/stock/P5', coord, { counts: { blanket: 20 } })).status).toBe(200);
    const claimId = `it-${randomUUID().slice(0, 8)}`;
    const c = await req('POST', '/claims', vol(7), { claimId, pointId: 'P5', needId: need.id, item: 'blanket', qty: 8 });
    expect(c.status).toBe(201);

    const board = await (await req('GET', '/board', coord)).json() as { activeClaims: { id: string }[]; night: { simulated?: boolean } };
    expect(board.activeClaims.some((x) => x.id === claimId)).toBe(true);
    expect(typeof board.night.simulated).toBe('boolean');

    // The shelter now needs only 3 in total: the 8 en route are over-committed.
    const upd = await req('POST', '/needs', shelter, { id: need.id, shelterId: 'S002', counts: { blanket: 3 }, flags, peopleTonight: 3 });
    expect(upd.status).toBe(201);

    const ev = await req('GET', `/vol/${volId(7)}/events?since=${encodeURIComponent(since)}`, vol(7));
    expect(ev.status).toBe(200);
    const { events } = await ev.json() as { events: { type: string; claimId: string; reason: string }[] };
    expect(events).toEqual([expect.objectContaining({ type: 'redirect', claimId, reason: 'need_reduced' })]);
    expect((await req('GET', `/vol/${volId(7)}/events`, vol(8))).status).toBe(403);
  });

  it('serves street clusters seeded from data/clusters.json and logs coverage idempotently', async () => {
    const list = await (await req('GET', '/clusters', vol(9))).json() as { clusters: { id: string; load: number }[] };
    expect(list.clusters.length).toBeGreaterThan(0);
    const k = list.clusters[0]!.id;
    const coverageId = `cov-${randomUUID().slice(0, 8)}`;
    const body = { coverageId, items: { blanket: 5 }, asleep: 3, wokeForTheft: false };
    const a = await req('POST', `/clusters/${k}/coverage`, vol(9), body);
    const b = await req('POST', `/clusters/${k}/coverage`, vol(9), body);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    const ja = await a.json() as { coverage: { id: string } };
    const jb = await b.json() as { coverage: { id: string } };
    expect(jb.coverage).toEqual(ja.coverage);
    const after = await (await req('GET', '/clusters', vol(9))).json() as { clusters: { id: string; coveredTonight: { drops: number } | null }[] };
    expect(after.clusters.find((c) => c.id === k)!.coveredTonight!.drops).toBeGreaterThanOrEqual(1);
  });

  it('answers CORS preflight for the Vite dev origin only', async () => {
    const ok = await fetch(`${base}/board`, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const other = await fetch(`${base}/night`, { headers: { origin: 'https://evil.example' } });
    expect(other.status).toBe(200);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });
});
