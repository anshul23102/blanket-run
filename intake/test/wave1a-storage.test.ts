import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { makeDocClient, ensureTable, TABLE_NAME } from '../../api/src/table.js';
import { createDynamoChatStore } from '../src/chat-store.js';
import { createDynamoTokenStore, createTokenResolver, tokenForShelter } from '../../api/src/tokens.js';

const ENDPOINT = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
const ddbUp = await fetch(ENDPOINT).then(() => true, () => false);

describe.skipIf(!ddbUp)('DynamoDB counters and token revocation', () => {
  const client = makeDocClient({ endpoint: ENDPOINT, region: 'ap-south-1' });
  beforeAll(async () => { await ensureTable(client, TABLE_NAME); });

  it('addCount is atomic and getCount reads it; counters expire by ttl', async () => {
    let t = new Date('2026-12-18T22:00:00Z');
    const store = createDynamoChatStore(client, TABLE_NAME, () => t);
    const k = randomUUID();
    expect(await store.getCount(k, 'msg:1')).toBe(0);
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => store.addCount(k, 'msg:1', 7200)));
    expect(results.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(await store.getCount(k, 'msg:1')).toBe(5);
    t = new Date(t.getTime() + 3 * 3600_000);
    expect(await store.getCount(k, 'msg:1')).toBe(0);
  });

  it('a revoked token card stops resolving; unrevoke brings it back', async () => {
    process.env.TOKEN_KEY = 'storage-test-key';
    const store = createDynamoTokenStore(client, TABLE_NAME);
    const resolve = createTokenResolver([{ id: 'S900' }], store);
    const code = tokenForShelter('S900');
    expect(await resolve(code)).toBe('S900');
    await store.revoke(code);
    expect(await resolve(code)).toBeNull();
    await store.unrevoke(code);
    expect(await resolve(code)).toBe('S900');
    delete process.env.TOKEN_KEY;
  });
});
