// Local dev server: turns plain HTTP requests into API Gateway HTTP API v2 events and runs
// them through the same handler the Lambda uses. Talks to DynamoDB Local (DDB_ENDPOINT,
// default http://localhost:8000) and creates the table if needed.
//
//   npx tsx api/src/local-server.ts
//   curl -H 'x-dev-role: coordinator' localhost:3001/board
//
// Dev auth: x-dev-role / x-dev-sub (or x-dev-user) / x-dev-shelter / x-dev-point headers,
// honoured only because this server sets DEV_AUTH=1. Binds to 127.0.0.1 only.
//
// What AWS does with DynamoDB Streams + Scheduler + AppSync, done in-process here:
//  - claim expiry: configureDevExpiry(repo) and a dev timer per new claim (expiry.ts);
//  - redirects: after a need is reduced or closed, the same redirectClaims() the fanout Lambda
//    runs, published to an in-memory publisher (createMemoryPublisher);
//  - live updates without websockets: GET /vol/<volunteerId>/events?since=<iso> returns this
//    volunteer's redirect messages (local server only); the board polls GET /board.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createHandler, defaultDeps, type Deps } from './http.js';
import { makeDocClient, ensureTable, TABLE_NAME } from './table.js';
import { createRepo, type Repo } from './repo.js';
import { configureDevExpiry, scheduleExpiry } from './expiry.js';
import { createMemoryPublisher, type MemoryPublisher } from './publish-appsync.js';
import { createMarkRedirected, loadDefaultContext, redirectClaims, type FanoutDeps, type RedirectMessage } from './fanout.js';
import { principalFrom } from './auth.js';
import { createDynamoClusterStore } from './cluster-store.js';
import { createNightStore } from './cold-check.js';
import { createGetNight } from './night.js';
import type { Claim, Counts, ItemType } from '../../core/src/types.js';

// Extra dev origins (e.g. a Vite server on another port) via DEV_ALLOWED_ORIGINS=http://localhost:5199,...
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173', 'http://127.0.0.1:5173',
  ...(process.env.DEV_ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean),
]);
const CORS_HEADERS = {
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS', // DELETE /me
  'access-control-allow-headers': 'content-type,authorization,idempotency-key,if-none-match,x-client-at,x-dev-role,x-dev-sub,x-dev-user,x-dev-shelter,x-dev-point',
  'access-control-expose-headers': 'etag,retry-after',
  'access-control-max-age': '600',
};
const MAX_BODY = 64 * 1024;

export function toEvent(req: IncomingMessage, body: string): APIGatewayProxyEventV2 {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : v;
  const query: Record<string, string> = {};
  for (const [k, v] of url.searchParams) query[k] = query[k] === undefined ? v : `${query[k]},${v}`;
  const now = new Date();
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: url.pathname,
    rawQueryString: url.search.slice(1),
    headers,
    queryStringParameters: Object.keys(query).length ? query : undefined,
    body: body || undefined,
    isBase64Encoded: false,
    requestContext: {
      accountId: 'local', apiId: 'local', domainName: 'localhost', domainPrefix: 'localhost',
      http: {
        method: (req.method ?? 'GET').toUpperCase(),
        path: url.pathname,
        protocol: `HTTP/${req.httpVersion}`,
        sourceIp: req.socket.remoteAddress ?? '127.0.0.1',
        userAgent: headers['user-agent'] ?? '',
      },
      requestId: randomUUID(),
      routeKey: '$default',
      stage: '$default',
      time: now.toUTCString(),
      timeEpoch: now.getTime(),
    },
  };
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) { resolve(null); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const VOL_EVENTS_RE = /^\/vol\/([A-Za-z0-9_-]{1,64})\/events\/?$/;
const KEEP_PER_CHANNEL = 50;

/** Keeps the last few messages per channel so the web app can poll them. */
function channelBuffer(pub: MemoryPublisher) {
  const byChannel = new Map<string, Array<{ at: string; payload: unknown }>>();
  pub.subscribe((channel, payload) => {
    const list = byChannel.get(channel) ?? [];
    list.push({ at: new Date().toISOString(), payload });
    if (list.length > KEEP_PER_CHANNEL) list.splice(0, list.length - KEEP_PER_CHANNEL);
    byChannel.set(channel, list);
  });
  return (channel: string, since: string) =>
    (byChannel.get(channel) ?? []).filter((e) => e.at > since).map((e) => e.payload);
}

/**
 * Wraps the repo with what the stream/scheduler pipeline does in AWS:
 * new claims get a dev expiry timer; reduced or closed needs redirect their over-committed claims.
 */
export function withDevPipeline(repo: Repo, deps: Pick<FanoutDeps, 'publish' | 'markRedirected' | 'context'>): Repo {
  const redirect = async (needId: string, targets: Counts, reason: RedirectMessage['reason']) => {
    const over = await repo.reduceNeed(needId, targets); // idempotent: same targets, same split
    if (over.length) await redirectClaims(over.map((claim: Claim) => ({ claim, reason })), { repo, ...deps }, new Date());
  };
  const swallow = (e: unknown) => console.error(`dev pipeline: ${(e as Error)?.name ?? 'error'}`);
  return {
    ...repo,
    async claim(input) {
      const r = await repo.claim(input);
      if (r.ok && r.claim.status === 'held') await scheduleExpiry(r.claim).catch(swallow);
      return r;
    },
    async upsertNeed(input) {
      const existed = input.id ? await repo.getNeed(input.id) : null;
      const need = await repo.upsertNeed(input);
      if (existed) await redirect(need.id, input.remaining, 'need_reduced').catch(swallow);
      return need;
    },
    async closeNeed(needId, reason) {
      const before = await repo.getNeed(needId);
      const need = await repo.closeNeed(needId, reason);
      if (before?.status === 'open') {
        const items = new Set<ItemType>([...Object.keys(before.requested), ...Object.keys(before.remaining)] as ItemType[]);
        await redirect(needId, Object.fromEntries([...items].map((it) => [it, 0])), 'need_closed').catch(swallow);
      }
      return need;
    },
  };
}

export async function startLocalServer(port = 3001, overrides: Partial<Deps> = {}): Promise<Server> {
  process.env.DEV_AUTH ??= '1';
  const endpoint = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
  const client = makeDocClient({ endpoint, region: 'ap-south-1' });
  let baseRepo: Repo;
  let markRedirected: FanoutDeps['markRedirected'];
  await ensureTable(client, TABLE_NAME);
  if (overrides.repo) {
    baseRepo = overrides.repo;
  } else {
    baseRepo = createRepo(client, TABLE_NAME);
    markRedirected = createMarkRedirected(client, TABLE_NAME);
  }
  // Cluster store and night store on the same local endpoint (not the env default).
  const deps0 = await defaultDeps({
    clusters: createDynamoClusterStore(client, TABLE_NAME),
    getNight: createGetNight(createNightStore(client, TABLE_NAME)),
    ...overrides,
    repo: baseRepo,
  });
  configureDevExpiry(baseRepo);
  const pub = createMemoryPublisher();
  const eventsFor = channelBuffer(pub);
  const repo = withDevPipeline(baseRepo, {
    publish: pub.publish,
    ...(markRedirected ? { markRedirected } : {}),
    context: async () => loadDefaultContext(await deps0.getNight(new Date())),
  });
  const deps: Deps = { ...deps0, repo };
  const handle = createHandler(deps);

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    const cors: Record<string, string> = origin && ALLOWED_ORIGINS.has(origin)
      ? { 'access-control-allow-origin': origin, vary: 'origin', ...CORS_HEADERS }
      : {};
    if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
    try {
      const body = await readBody(req);
      if (body === null) {
        res.writeHead(413, { 'content-type': 'application/json', ...cors }).end(JSON.stringify({ error: 'body_too_large' }));
        return;
      }
      const event = toEvent(req, body);
      const vol = event.requestContext.http.method === 'GET' ? VOL_EVENTS_RE.exec(event.rawPath) : null;
      if (vol) {
        const who = principalFrom(event);
        const status = !who ? 401 : who.roles.includes('volunteer') && who.sub === vol[1] ? 200 : 403;
        const since = event.queryStringParameters?.since ?? '';
        const payload = status === 200 ? { events: eventsFor(`/vol/${vol[1]}`, since) } : { error: status === 401 ? 'unauthorized' : 'forbidden' };
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors }).end(JSON.stringify(payload));
        return;
      }
      const out: APIGatewayProxyStructuredResultV2 = await handle(event);
      const headers: Record<string, string> = { ...cors };
      for (const [k, v] of Object.entries(out.headers ?? {})) headers[k] = String(v);
      res.writeHead(out.statusCode ?? 200, headers).end(out.isBase64Encoded ? Buffer.from(out.body ?? '', 'base64') : (out.body ?? ''));
    } catch {
      res.writeHead(500, { 'content-type': 'application/json', ...cors }).end(JSON.stringify({ error: 'internal' }));
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 3001);
  startLocalServer(port).then(
    () => console.log(`blanket-run api on http://localhost:${port} (DEV_AUTH=${process.env.DEV_AUTH}, DynamoDB ${process.env.DDB_ENDPOINT ?? 'http://localhost:8000'})`),
    (e) => { console.error(`could not start: ${(e as Error).message}`); process.exit(1); },
  );
}
