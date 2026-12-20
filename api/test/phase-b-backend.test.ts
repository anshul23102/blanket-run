// Phase B backend hardening: TTL on needs, lazy init that forgets a failure, zod locales out of the bundle.
import { describe, it, expect } from 'vitest';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { client, repo, id, baseNeed } from './helpers.js';
import { TABLE_NAME } from '../src/table.js';
import { lazy } from '../src/lazy.js';

const raw = async (needId: string) => (await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `NEED#${needId}`, SK: 'META' }, ConsistentRead: true }))).Item!;
const nowS = () => Math.floor(Date.now() / 1000);

describe('need items expire (TTL)', () => {
  it('a new need carries a ttl about 45 days out, refreshed by an edit, shortened to 14 days when closed', async () => {
    const n = await repo.upsertNeed(baseNeed(id('S'), 10));
    const t1 = (await raw(n.id)).ttl as number;
    expect(t1 - nowS()).toBeGreaterThan(44 * 86_400);
    expect(t1 - nowS()).toBeLessThanOrEqual(45 * 86_400 + 5);
    await repo.upsertNeed({ ...baseNeed(n.shelterId, 12), id: n.id });
    expect(((await raw(n.id)).ttl as number)).toBeGreaterThanOrEqual(t1);
    await repo.closeNeed(n.id, 'done');
    const t3 = (await raw(n.id)).ttl as number;
    expect(t3 - nowS()).toBeLessThanOrEqual(14 * 86_400 + 5);
    expect(t3 - nowS()).toBeGreaterThan(13 * 86_400);
  });
  it('the ttl never leaks into the API shape', async () => {
    const n = await repo.upsertNeed(baseNeed(id('S'), 5));
    expect('ttl' in n).toBe(false);
    expect('ttl' in (await repo.getNeed(n.id))!).toBe(false);
  });
});

describe('lazy()', () => {
  it('shares one in-flight init and caches a success', async () => {
    let calls = 0;
    const get = lazy(async () => { calls++; return 7; });
    expect(await Promise.all([get(), get(), get()])).toEqual([7, 7, 7]);
    await get();
    expect(calls).toBe(1);
  });
  it('forgets a failure so the next call retries (a cold-start blip does not poison the container)', async () => {
    let calls = 0;
    const get = lazy(async () => { calls++; if (calls === 1) throw new Error('ssm blip'); return 'ok'; });
    await expect(get()).rejects.toThrow('ssm blip');
    expect(await get()).toBe('ok');
    expect(calls).toBe(2);
  });
});

// DynamoDB pushing back is a retryable 503, not a 500.
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { createHandler, createMemoryClusterStore } from '../src/http.js';
import { createFakeRepo } from './fakes/fake-repo.js';

describe('transient AWS errors map to 503 busy', () => {
  const quiet = { info() {}, warn() {}, error() {} };
  const run = async (err: unknown) => {
    process.env.DEV_AUTH = '1';
    const repo = createFakeRepo(() => new Date());
    repo.putStock = async () => { throw err; };
    const h = createHandler({
      repo, shelters: [], points: [{ id: 'P1', name: 'P', lat: 28.6, lon: 77.2 }], clusters: createMemoryClusterStore([]),
      getNight: async () => ({ date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold' }), logger: quiet,
    });
    const res = await h({
      version: '2.0', routeKey: '$default', rawPath: '/stock/P1', rawQueryString: '', headers: { 'x-dev-role': 'coordinator', 'x-dev-sub': 'c', 'content-type': 'application/json' },
      body: JSON.stringify({ counts: { blanket: 3 } }), isBase64Encoded: false,
      requestContext: { http: { method: 'POST', path: '/stock/P1' }, requestId: 'r' },
    } as unknown as APIGatewayProxyEventV2);
    delete process.env.DEV_AUTH;
    return res;
  };
  it.each([
    ['TransactionConflictException', Object.assign(new Error('x'), { name: 'TransactionConflictException' })],
    ['ThrottlingException', Object.assign(new Error('x'), { name: 'ThrottlingException' })],
    ['socket timeout', Object.assign(new Error('x'), { name: 'TimeoutError' })],
    ['cancelled by conflict', Object.assign(new Error('x'), { name: 'TransactionCanceledException', CancellationReasons: [{ Code: 'TransactionConflict' }, { Code: 'None' }] })],
  ])('%s -> 503 with Retry-After', async (_n, err) => {
    const res = await run(err);
    expect(res.statusCode).toBe(503);
    expect(res.headers?.['retry-after']).toBe('1');
  });
  it('a failed condition or an unknown error stays a 500', async () => {
    expect((await run(Object.assign(new Error('x'), { name: 'TransactionCanceledException', CancellationReasons: [{ Code: 'ConditionalCheckFailed' }] }))).statusCode).toBe(500);
    expect((await run(new Error('boom'))).statusCode).toBe(500);
  });
});
