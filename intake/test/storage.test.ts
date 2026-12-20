// Telegram storage wiring: DynamoDB ChatStore (on DynamoDB Local when it is up), saveNeed, token lookup.
import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { makeDocClient, ensureTable, TABLE_NAME } from '../../api/src/table.js';
import { tokenForShelter, createTokenResolver } from '../../api/src/tokens.js';
import type { NeedInput, NeedRecord } from '../../api/src/repo.js';
import type { Shelter } from '../../core/src/types.js';
import { createDynamoChatStore, SESSION_TTL_S } from '../src/chat-store.js';
import { createSaveNeed, needIdFor } from '../src/save-need.js';
import { chatKey, type Session } from '../src/telegram.js';

const ENDPOINT = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
const ddbUp = await fetch(ENDPOINT).then(() => true, () => false);

const SHELTER: Shelter = { id: 'S900', name: 'Test shelter', district: 'Central', purpose: 'general', capacity: 50, lat: 28.6, lon: 77.2, locationKnown: true };
const flags = { womenChildren: true, elderly: false, wetNight: false };

describe.skipIf(!ddbUp)('DynamoDB ChatStore', () => {
  const client = makeDocClient({ endpoint: ENDPOINT, region: 'ap-south-1' });
  beforeAll(async () => { await ensureTable(client, TABLE_NAME); });

  it('links a hashed chat to a shelter; the raw chat id is never a key', async () => {
    const store = createDynamoChatStore(client, TABLE_NAME);
    const chatId = Math.floor(Math.random() * 1e12);
    const k = chatKey(chatId);
    expect(await store.getShelter(k)).toBeNull();
    await store.setShelter(k, 'S002');
    expect(await store.getShelter(k)).toBe('S002');
    const raw = await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `TGCHAT#${k}`, SK: 'LINK' } }));
    expect(JSON.stringify(raw.Item)).not.toContain(String(chatId));
    expect(raw.Item!.ttl).toBeGreaterThan(Date.now() / 1000);
  });

  it('stores, expires and clears sessions', async () => {
    let now = new Date('2026-12-18T15:00:00Z');
    const store = createDynamoChatStore(client, TABLE_NAME, () => now);
    const k = chatKey(randomUUID());
    const s: Session = { kind: 'confirm', pendingId: '7', counts: { blanket: 30 }, flags, peopleTonight: 20, source: 'telegram', lang: 'hi', at: now.getTime() };
    await store.setSession(k, s);
    expect(await store.getSession(k)).toEqual(s);
    now = new Date(now.getTime() + (SESSION_TTL_S + 1) * 1000);
    expect(await store.getSession(k)).toBeNull(); // TTL passed, even before DynamoDB deletes it
    await store.setSession(k, s);
    await store.setSession(k, null);
    expect(await store.getSession(k)).toBeNull();
  });

  it('seenUpdate is atomic: first call false, every retry true', async () => {
    const store = createDynamoChatStore(client, TABLE_NAME);
    const u = Math.floor(Math.random() * 1e12);
    const results = await Promise.all([store.seenUpdate(u), store.seenUpdate(u), store.seenUpdate(u)]);
    expect(results.filter((x) => !x)).toHaveLength(1);
    expect(await store.seenUpdate(u)).toBe(true);
  });
});

describe('saveNeed (repo.upsertNeed)', () => {
  function fakeRepo() {
    const needs = new Map<string, NeedRecord>();
    const calls: NeedInput[] = [];
    return {
      needs, calls,
      async getNeed(id: string) { return needs.get(id) ?? null; },
      async upsertNeed(input: NeedInput) {
        calls.push(input);
        const n = { ...input, id: input.id!, status: 'open', version: 1, createdAt: 'x', delivered: {}, received: {} } as NeedRecord;
        needs.set(n.id, n);
        return n;
      },
    };
  }
  const night = async () => ({ date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' as const });

  it('creates an open need with source, counts and a priority, once per idempotency key', async () => {
    const repo = fakeRepo();
    const save = createSaveNeed({ repo, shelters: [SHELTER], getNight: night });
    const input = { shelterId: 'S900', requested: { blanket: 30 }, flags, peopleTonight: 25, source: 'voice' as const, idempotencyKey: 'tg-123' };
    expect(await save(input)).toEqual({ id: 'tg-123' });
    expect(await save(input)).toEqual({ id: 'tg-123' });
    expect(repo.calls).toHaveLength(1);
    expect(repo.calls[0]).toMatchObject({ id: 'tg-123', shelterId: 'S900', remaining: { blanket: 30 }, requested: { blanket: 30 }, source: 'voice' });
    expect(repo.calls[0]!.priority).toBeGreaterThan(0);
  });

  it('within capacity saves open (no needsReview)', async () => {
    const repo = fakeRepo();
    const save = createSaveNeed({ repo, shelters: [SHELTER], getNight: night });
    await save({ shelterId: 'S900', requested: { blanket: 100 }, flags, peopleTonight: 75, source: 'telegram', idempotencyKey: 'cap-ok' });
    expect(repo.calls[0]).not.toHaveProperty('needsReview');
  });

  it('over capacity (item > 2x or people > 1.5x) saves flagged needsReview, same rule as POST /needs', async () => {
    const repo = fakeRepo();
    const save = createSaveNeed({ repo, shelters: [SHELTER], getNight: night });
    await save({ shelterId: 'S900', requested: { blanket: 101 }, flags, peopleTonight: 10, source: 'telegram', idempotencyKey: 'cap-items' });
    await save({ shelterId: 'S900', requested: { blanket: 5 }, flags, peopleTonight: 76, source: 'voice', idempotencyKey: 'cap-people' });
    expect(repo.calls[0]).toMatchObject({ id: 'cap-items', needsReview: true });
    expect(repo.calls[1]).toMatchObject({ id: 'cap-people', needsReview: true });
  });

  it('rejects an unknown shelter and hashes keys that are not valid ids', async () => {
    const save = createSaveNeed({ repo: fakeRepo(), shelters: [SHELTER], getNight: night });
    await expect(save({ shelterId: 'NOPE', requested: { blanket: 1 }, flags, peopleTonight: 1, source: 'telegram', idempotencyKey: 'k' })).rejects.toThrow();
    expect(needIdFor('tg 1/2')).toMatch(/^tg-[0-9a-f]{32}$/);
  });
});

describe('token card -> shelter (same mapping as GET /tokens/{code})', () => {
  it('resolves the printed code, case and dash insensitive', () => {
    const resolve = createTokenResolver([SHELTER, { id: 'S901' }]);
    const code = tokenForShelter('S900');
    expect(resolve(code)).toBe('S900');
    expect(resolve(code.toLowerCase())).toBe('S900');
    expect(resolve(code.replace('-', ''))).toBe('S900');
    expect(resolve('BR-ZZZZZ9')).toBeNull();
    expect(resolve('hello')).toBeNull();
  });
});
