// Publishes live updates to AWS AppSync Events over its HTTP endpoint.
//
//   POST https://<id>.appsync-api.<region>.amazonaws.com/event
//   { "channel": "/board/live", "events": ["<json string>", ...] }   (max 5 events per request)
//
// Env:
//   APPSYNC_EVENTS_URL   the API's HTTP domain or full .../event URL (required for AppSync)
//   APPSYNC_API_KEY      if set, sent as x-api-key; otherwise the request is SigV4-signed
//                        (service "appsync") with the Lambda role's credentials.
//
// Channels: the app talks in logical channels ('/board', '/vol/<volunteerId>'). An AppSync
// Events channel is a namespace plus at least one segment, so a namespace-only channel is
// published as '<ns>/live' ('/board' -> '/board/live'). Clients subscribe to '/board/*' and
// '/vol/<id>' (or '/vol/*' with per-user auth). Without APPSYNC_EVENTS_URL (local dev, tests)
// createPublisher() returns an in-memory publisher with the same shape.
import { createHash, createHmac } from 'node:crypto';

export type Publish = (channel: string, payload: unknown) => Promise<void>;
type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) =>
  Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export function toAppSyncChannel(channel: string): string {
  const segs = channel.split('/').filter(Boolean);
  if (segs.length === 0) throw new RangeError('empty channel');
  if (segs.length === 1) segs.push('live');
  if (segs.length > 5) throw new RangeError(`channel too deep: ${channel}`);
  for (const s of segs) if (!/^[A-Za-z0-9-]{1,50}$/.test(s)) throw new RangeError(`bad channel segment: ${s}`);
  return `/${segs.join('/')}`;
}

export function eventUrl(raw: string): string {
  const withScheme = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
  const u = new URL(withScheme);
  if (!u.pathname.endsWith('/event')) u.pathname = `${u.pathname.replace(/\/$/, '')}/event`;
  return u.toString();
}

/** Minimal SHA-256 / HMAC-SHA-256 for @smithy/signature-v4 (avoids an extra crypto dependency). */
class NodeSha256 {
  private readonly h: ReturnType<typeof createHash> | ReturnType<typeof createHmac>;
  constructor(secret?: string | Uint8Array) {
    this.h = secret ? createHmac('sha256', typeof secret === 'string' ? secret : Buffer.from(secret)) : createHash('sha256');
  }
  update(data: string | Uint8Array) { this.h.update(typeof data === 'string' ? data : Buffer.from(data)); }
  async digest(): Promise<Uint8Array> { return new Uint8Array(this.h.digest()); }
}

export interface AppSyncPublisherOptions {
  url?: string;
  apiKey?: string;
  region?: string;
  fetchFn?: FetchFn;
}

/** Live updates are best effort: a slow AppSync must not hold the stream batch. */
const PUBLISH_TIMEOUT_MS = 5_000;

export function createAppSyncPublisher(opts: AppSyncPublisherOptions = {}): Publish {
  const rawUrl = opts.url ?? process.env.APPSYNC_EVENTS_URL;
  if (!rawUrl) throw new Error('APPSYNC_EVENTS_URL is not set');
  const url = new URL(eventUrl(rawUrl));
  const apiKey = opts.apiKey ?? process.env.APPSYNC_API_KEY;
  const region = opts.region ?? process.env.AWS_REGION ?? url.hostname.split('.').at(-3) ?? 'ap-south-1';
  const doFetch: FetchFn = opts.fetchFn ?? (globalThis.fetch as unknown as FetchFn);
  let signer: Promise<(req: { headers: Record<string, string>; body: string }) => Promise<Record<string, string>>> | undefined;

  const getSigner = () => (signer ??= (async () => {
    const [{ SignatureV4 }, { defaultProvider }] = await Promise.all([
      import('@smithy/signature-v4'),
      import('@aws-sdk/credential-provider-node'),
    ]);
    const sv4 = new SignatureV4({ service: 'appsync', region, credentials: defaultProvider(), sha256: NodeSha256 as any });
    return async ({ headers, body }: { headers: Record<string, string>; body: string }) => {
      const signed = await sv4.sign({
        method: 'POST', protocol: url.protocol, hostname: url.hostname, path: url.pathname,
        headers: { ...headers, host: url.hostname }, body,
      });
      return signed.headers as Record<string, string>;
    };
  })());

  return async (channel, payload) => {
    const body = JSON.stringify({ channel: toAppSyncChannel(channel), events: [JSON.stringify(payload)] });
    let headers: Record<string, string> = { 'content-type': 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;
    else headers = await (await getSigner())({ headers, body });
    const res = await doFetch(url.toString(), { method: 'POST', headers, body, signal: AbortSignal.timeout(PUBLISH_TIMEOUT_MS) });
    const text = await res.text();
    if (!res.ok) throw new Error(`AppSync publish ${res.status}: ${text.slice(0, 200)}`);
    try {
      const parsed = JSON.parse(text) as { failed?: unknown[] };
      if (parsed.failed && parsed.failed.length) throw new Error(`AppSync publish failed: ${text.slice(0, 200)}`);
    } catch (e) {
      if (e instanceof SyntaxError) return; // non-JSON 200: treat as accepted
      throw e;
    }
  };
}

export interface MemoryPublisher {
  publish: Publish;
  sent: Array<{ channel: string; payload: unknown }>;
  subscribe(listener: (channel: string, payload: unknown) => void): () => void;
}

/** Local dev / tests: records every publish and lets the local server relay them. */
export function createMemoryPublisher(): MemoryPublisher {
  const sent: Array<{ channel: string; payload: unknown }> = [];
  const listeners = new Set<(channel: string, payload: unknown) => void>();
  return {
    sent,
    publish: async (channel, payload) => {
      sent.push({ channel, payload });
      for (const l of listeners) l(channel, payload);
    },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
  };
}

/** AppSync when APPSYNC_EVENTS_URL is set, otherwise in-memory. */
export function createPublisher(): Publish {
  return process.env.APPSYNC_EVENTS_URL ? createAppSyncPublisher() : createMemoryPublisher().publish;
}
