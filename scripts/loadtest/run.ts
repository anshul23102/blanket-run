/**
 * Local load test of the HTTP API (api/src/local-server.ts) on DynamoDB Local.
 *
 *   npx tsx scripts/loadtest/run.ts [--scenarios steady,burst,storm] [--duration 30] [--port 3101] [--out results.json]
 *
 *   steady  800 volunteers polling GET /runs with If-None-Match (3 polls / 20 s each), 150 shelters on
 *           GET /shelters/{id}/view, 50 coordinators on GET /board, all at once
 *   burst   200 volunteers claim 1 blanket each from one stock item holding 100 (100 must win, 100 get "stock")
 *   storm   60 claims each sent 10 times with the same claimId, 30 needs each POSTed 10 times with the same
 *           idempotency-key, and one confirm sent 10 times: nothing may be applied twice
 *
 * Each scenario gets a fresh table and a fresh server process (so the numbers are not shared), and ends with
 * check-invariants.ts. This proves CORRECTNESS under concurrency. It does not measure AWS throughput: DynamoDB Local
 * is one in-memory JVM, there is no API Gateway throttle, no Lambda cold start and no network.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { DeleteTableCommand } from '@aws-sdk/client-dynamodb';
import { makeDocClient, ensureTable } from '../../api/src/table.js';
import { createRepo } from '../../api/src/repo.js';
import { checkInvariants, type Initial, type InvariantReport } from './check-invariants.js';

const require = createRequire(import.meta.url);
const autocannon = require('autocannon') as (opts: any, cb?: (err: Error | null, res: any) => void) => any;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const arg = (name: string, d: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1]! : d; };
const ENDPOINT = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
const PORT = Number(arg('port', '3101'));
const DURATION = Number(arg('duration', '30'));
const BASE = `http://127.0.0.1:${PORT}`;
const admin = makeDocClient({ endpoint: ENDPOINT, region: 'ap-south-1' });
const flags = { womenChildren: false, elderly: false, wetNight: false };

export interface Lat { n: number; p50: number; p95: number; p99: number; max: number }
export interface Stage {
  name: string; requests: number; rps: number; seconds: number; lat: Lat; statuses: Record<string, number>; notes?: string[];
}
export interface ScenarioResult { scenario: string; stages: Stage[]; invariants: InvariantReport; verdict: string[] }

function pct(sorted: number[], p: number) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]! : 0; }

/** Runs one autocannon job and returns exact percentiles from every response time (not the histogram's buckets). */
function shoot(name: string, opts: Record<string, any>): Promise<Stage> {
  return new Promise((resolve, reject) => {
    const times: number[] = []; const statuses: Record<string, number> = {};
    const t0 = Date.now();
    const inst = autocannon({ url: BASE, ...opts }, (err: Error | null) => {
      if (err) return reject(err);
      const seconds = (Date.now() - t0) / 1000;
      const s = times.sort((a, b) => a - b);
      resolve({
        name, requests: s.length, rps: Math.round((s.length / seconds) * 10) / 10, seconds: Math.round(seconds * 10) / 10,
        lat: { n: s.length, p50: pct(s, 0.5), p95: pct(s, 0.95), p99: pct(s, 0.99), max: s.at(-1) ?? 0 }, statuses,
      });
    });
    inst.on('response', (_c: unknown, status: number, _b: number, ms: number) => { times.push(ms); statuses[status] = (statuses[status] ?? 0) + 1; });
  });
}

async function reachable() { try { await fetch(ENDPOINT); return true; } catch { return false; } }
let ddb: ChildProcess | undefined;
async function ensureDdb() {
  if (await reachable()) return;
  if (!existsSync(`${ROOT}dynamodb-local/DynamoDBLocal.jar`)) throw new Error('DynamoDB Local is not running; run: bash scripts/ddb-local.sh &');
  ddb = spawn('bash', [`${ROOT}scripts/ddb-local.sh`], { stdio: 'ignore' });
  for (let i = 0; i < 100 && !(await reachable()); i++) await new Promise((r) => setTimeout(r, 200));
  if (!(await reachable())) throw new Error('DynamoDB Local failed to start');
}

async function startServer(table: string): Promise<ChildProcess> {
  const child = spawn(`${ROOT}node_modules/.bin/tsx`, [`${ROOT}api/src/local-server.ts`], {
    cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, PORT: String(PORT), TABLE_NAME: table, DDB_ENDPOINT: ENDPOINT, DEV_AUTH: '1', READ_CACHE_MS: '4000', AWS_REGION: 'ap-south-1' },
  });
  for (let i = 0; i < 150; i++) {
    try { const r = await fetch(`${BASE}/night`); if (r.ok) return child; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('local server did not start');
}

const dev = (role: string, sub: string, extra: Record<string, string> = {}) => ({ 'x-dev-role': role, 'x-dev-sub': sub, ...extra });

async function withTable<T>(scenario: string, fn: (table: string, repo: ReturnType<typeof createRepo>) => Promise<T>): Promise<T> {
  const table = `BlanketRunLoad-${scenario}-${Date.now()}`;
  await ensureTable(admin, table);
  try { return await fn(table, createRepo(admin, table)); } finally {
    await admin.send(new DeleteTableCommand({ TableName: table })).catch(() => {});
  }
}

async function runScenario(name: string, body: (repo: ReturnType<typeof createRepo>, table: string) => Promise<{ stages: Stage[]; initial?: Initial; verdict?: (inv: InvariantReport) => string[] }>): Promise<ScenarioResult> {
  return withTable(name, async (table, repo) => {
    const server = await startServer(table);
    try {
      const out = await body(repo, table);
      const inv = await checkInvariants(admin, table, out.initial);
      return { scenario: name, stages: out.stages, invariants: inv, verdict: out.verdict?.(inv) ?? [] };
    } finally { server.kill(); await new Promise((r) => setTimeout(r, 300)); }
  });
}

// ---------------------------------------------------------------- scenarios

async function steady(): Promise<ScenarioResult> {
  return runScenario('steady', async (repo) => {
    const shelters = (JSON.parse((await import('node:fs')).readFileSync(`${ROOT}data/shelters.json`, 'utf8')) as Array<{ id: string; locationKnown: boolean }>).filter((s) => s.locationKnown).slice(0, 150);
    const points = (JSON.parse((await import('node:fs')).readFileSync(`${ROOT}data/collection-points.json`, 'utf8')) as Array<{ id: string }>).slice(0, 6);
    for (const p of points) await repo.putStock(p.id, { blanket: 5000, ground_sheet: 2000, socks: 2000 });
    for (const [i, s] of shelters.entries()) {
      await repo.upsertNeed({ id: `ld-need-${i}`, shelterId: s.id, remaining: { blanket: 20 + (i % 30), socks: 10 }, requested: { blanket: 20 + (i % 30), socks: 10 }, flags, peopleTonight: 30, source: 'app', priority: 40 + (i % 50) });
    }
    // ETag-aware polling. autocannon's per-connection `context` is not shared between setupRequest and onResponse,
    // so the last ETag seen for a URL is kept in a shared map instead: every volunteer asks for the same /runs URL and
    // gets the same body, so this is what real clients holding the last ETag would send. (Shelter views differ per
    // shelter and are polled without an ETag here.)
    const etags = new Map<string, string>();
    const etagged = (key: string | null, path: (ctx: any) => string, who: (ctx: any) => Record<string, string>) => [{
      method: 'GET',
      setupRequest: (req: any, ctx: any) => {
        ctx.n ??= ++counter;
        req.path = path(ctx);
        const tag = key ? etags.get(key) : undefined;
        req.headers = { ...who(ctx), ...(tag ? { 'if-none-match': tag } : {}) };
        return req;
      },
      onResponse: (_s: number, _b: string, _ctx: any, headers: Record<string, string>) => { if (key && headers?.etag) etags.set(key, headers.etag); },
    }];
    let counter = 0;
    const [vols, shs, coords] = await Promise.all([
      shoot('800 volunteers: GET /runs (ETag, 3 polls / 20 s each = 120 rps)', {
        connections: 800, duration: DURATION, overallRate: 120, timeout: 20,
        requests: etagged('runs', (c) => `/runs?lat=28.6&lon=77.2`, (c) => dev('volunteer', `vol-${c.n}`, { 'accept-encoding': 'gzip' })),
      }),
      shoot('150 shelters: GET /shelters/{id}/view (~7.5 rps)', {
        connections: 150, duration: DURATION, overallRate: 8, timeout: 20,
        requests: etagged(null, (c) => `/shelters/${shelters[(c.n - 1) % shelters.length]!.id}/view`, (c) => dev('shelter', `care-${c.n}`, { 'x-dev-shelter': shelters[(c.n - 1) % shelters.length]!.id })),
      }),
      shoot('50 coordinators: GET /board (2.5 rps)', {
        connections: 50, duration: DURATION, overallRate: 3, timeout: 30,
        requests: etagged('board', () => '/board', (c) => dev('coordinator', `coord-${c.n}`, { 'accept-encoding': 'gzip' })),
      }),
    ]);
    const stages = [vols, shs, coords];
    const notes = (st: Stage) => { const ok = (st.statuses['200'] ?? 0) + (st.statuses['304'] ?? 0); st.notes = [`2xx/304: ${ok} of ${st.requests}; 304 share ${Math.round(((st.statuses['304'] ?? 0) / Math.max(1, st.requests)) * 100)}%`]; };
    stages.forEach(notes);
    return {
      stages,
      verdict: (inv) => [
        ...stages.filter((st) => Object.keys(st.statuses).some((k) => !['200', '304'].includes(k))).map((st) => `${st.name}: unexpected statuses ${JSON.stringify(st.statuses)}`),
        ...(inv.ok ? [] : inv.violations),
      ],
    };
  });
}

async function burst(): Promise<ScenarioResult> {
  return runScenario('burst', async (repo) => {
    const initial: Initial = { P1: { blanket: 100 } };
    await repo.putStock('P1', { blanket: 100 });
    await repo.upsertNeed({ id: 'burst-need', shelterId: 'S001', remaining: { blanket: 500 }, requested: { blanket: 500 }, flags, peopleTonight: 200, source: 'app', priority: 80 });
    let i = 0;
    const tally: Record<string, number> = {};
    const stage = await shoot('200 volunteers claim 1 blanket each from one item holding 100', {
      connections: 200, amount: 200, timeout: 30,
      requests: [{
        method: 'POST',
        setupRequest: (req: any, ctx: any) => {
          ctx.i ??= i++;
          req.path = '/claims';
          req.headers = { ...dev('volunteer', `bvol-${ctx.i}`), 'content-type': 'application/json' };
          req.body = JSON.stringify({ claimId: `burst-${ctx.i}`, pointId: 'P1', needId: 'burst-need', item: 'blanket', qty: 1 });
          return req;
        },
        onResponse: (status: number, body: string) => { let k = String(status); try { k += `:${JSON.parse(body).reason ?? ''}`; } catch { /* */ } tally[k] = (tally[k] ?? 0) + 1; },
      }],
    });
    // A 503 means "busy, retry": the client retries the SAME claimId. Do exactly that until every claim is decided.
    let retried = 0;
    for (let round = 0; round < 8 && (stage.statuses['503'] ?? 0) > 0; round++) {
      const pending: number[] = [];
      const done = new Set<number>();
      // find claim ids that never reached a final answer: ask the table through the API of the owner
      for (let c = 0; c < 200; c++) {
        const r = await fetch(`${BASE}/claims/mine`, { headers: dev('volunteer', `bvol-${c}`) });
        const mine = ((await r.json()) as { claims?: Array<{ id: string }> }).claims ?? [];
        if (mine.some((x) => x.id === `burst-${c}`)) done.add(c); else pending.push(c);
      }
      const results = await Promise.all(pending.map(async (c) => {
        const r = await fetch(`${BASE}/claims`, {
          method: 'POST', headers: { ...dev('volunteer', `bvol-${c}`), 'content-type': 'application/json' },
          body: JSON.stringify({ claimId: `burst-${c}`, pointId: 'P1', needId: 'burst-need', item: 'blanket', qty: 1 }),
        });
        return r.status;
      }));
      retried += pending.length;
      for (const s of results) stage.statuses[`retry-${s}`] = (stage.statuses[`retry-${s}`] ?? 0) + 1;
      if (!results.includes(503)) break;
    }
    stage.notes = [`reasons: ${JSON.stringify(tally)}`, `claims re-sent after a 503 (same claimId): ${retried}`];
    return {
      stages: [stage], initial,
      verdict: (inv) => {
        const v = [...(inv.ok ? [] : inv.violations)];
        if (inv.stats.claims !== 100) v.push(`expected exactly 100 claims to win, got ${inv.stats.claims}`);
        return v;
      },
    };
  });
}

async function storm(): Promise<ScenarioResult> {
  return runScenario('storm', async (repo) => {
    const initial: Initial = { P1: { blanket: 1000 } };
    await repo.putStock('P1', { blanket: 1000 });
    await repo.upsertNeed({ id: 'storm-need', shelterId: 'S001', remaining: { blanket: 1000 }, requested: { blanket: 1000 }, flags, peopleTonight: 200, source: 'app', priority: 80 });
    let i = 0;
    const claims = await shoot('600 claim requests = 60 claimIds x 10 retries', {
      connections: 100, amount: 600, timeout: 30,
      requests: [{
        method: 'POST',
        setupRequest: (req: any, ctx: any) => {
          ctx.i ??= i++;
          const k = ctx.i % 60;
          req.path = '/claims';
          req.headers = { ...dev('volunteer', `svol-${k}`), 'content-type': 'application/json' };
          req.body = JSON.stringify({ claimId: `storm-${k}`, pointId: 'P1', needId: 'storm-need', item: 'blanket', qty: 2 });
          return req;
        },
      }],
    });
    let j = 0;
    const needs = await shoot('300 need POSTs = 30 idempotency keys x 10 retries', {
      connections: 60, amount: 300, timeout: 30,
      requests: [{
        method: 'POST',
        setupRequest: (req: any, ctx: any) => {
          ctx.i ??= j++;
          const k = ctx.i % 30;
          req.path = '/needs';
          req.headers = { ...dev('coordinator', 'coord-1'), 'content-type': 'application/json', 'idempotency-key': `storm-n-${k}` };
          req.body = JSON.stringify({ shelterId: 'S002', counts: { blanket: 5 }, flags, peopleTonight: 5, source: 'app' });
          return req;
        },
      }],
    });
    const confirms = await shoot('10 confirms with one idempotency key', {
      connections: 10, amount: 10, timeout: 30,
      requests: [{ method: 'POST', path: '/needs/storm-need/confirm', headers: { ...dev('shelter', 'care-1', { 'x-dev-shelter': 'S001' }), 'content-type': 'application/json', 'idempotency-key': 'storm-confirm-1' }, body: JSON.stringify({ received: { blanket: 7 } }) }],
    });
    const need = await repo.getNeed('storm-need');
    const created = (await Promise.all(Array.from({ length: 30 }, (_, k) => repo.getNeed(`storm-n-${k}`)))).filter(Boolean).length;
    const evs = (await repo.events(new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)));
    const needEvents = evs.filter((e) => e.type === 'need_created' && String(e.needId).startsWith('storm-n-')).length;
    const receivedNow = need?.received.blanket ?? 0;
    claims.notes = [`distinct claims expected 60 (checked by the invariants)`];
    needs.notes = [`needs stored: ${created} (expected 30); need_created events: ${needEvents} (expected 30)`];
    confirms.notes = [`received.blanket = ${receivedNow} (expected 7, applied once)`];
    return {
      stages: [claims, needs, confirms], initial,
      verdict: (inv) => {
        const v = [...(inv.ok ? [] : inv.violations)];
        if (inv.stats.claims !== 60) v.push(`expected 60 claims, got ${inv.stats.claims}`);
        if (created !== 30) v.push(`expected 30 needs, got ${created}`);
        if (needEvents !== 30) v.push(`expected 30 need_created events, got ${needEvents}`);
        if (receivedNow !== 7) v.push(`confirm applied ${receivedNow} (expected 7)`);
        const bad = Object.keys(claims.statuses).filter((s) => s !== '201');
        if (bad.length) v.push(`claim retries answered ${JSON.stringify(claims.statuses)} (expected only 201)`);
        return v;
      },
    };
  });
}

// ---------------------------------------------------------------- main

const SCENARIOS: Record<string, () => Promise<ScenarioResult>> = { steady, burst, storm };

async function main() {
  const wanted = arg('scenarios', 'steady,burst,storm').split(',');
  await ensureDdb();
  const results: ScenarioResult[] = [];
  for (const name of wanted) {
    const fn = SCENARIOS[name];
    if (!fn) throw new Error(`unknown scenario ${name}`);
    console.log(`\n=== ${name} ===`);
    const r = await fn();
    results.push(r);
    for (const s of r.stages) {
      console.log(`${s.name}\n  ${s.requests} requests in ${s.seconds}s = ${s.rps}/s   p50 ${s.lat.p50} ms  p95 ${s.lat.p95} ms  p99 ${s.lat.p99} ms  max ${s.lat.max} ms\n  statuses ${JSON.stringify(s.statuses)}${s.notes ? '\n  ' + s.notes.join('\n  ') : ''}`);
    }
    console.log(`  invariants: ${r.invariants.ok ? 'OK' : 'VIOLATED'} ${JSON.stringify(r.invariants.stats)}`);
    for (const v of [...r.invariants.violations, ...r.verdict.filter((x) => !r.invariants.violations.includes(x))]) console.log(`  FAIL: ${v}`);
  }
  const out = arg('out', '');
  if (out) writeFileSync(out, JSON.stringify(results, null, 2));
  ddb?.kill();
  const failed = results.some((r) => !r.invariants.ok || r.verdict.length > 0);
  console.log(failed ? '\nRESULT: FAILED' : '\nRESULT: all invariants hold');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); ddb?.kill(); process.exit(1); });
