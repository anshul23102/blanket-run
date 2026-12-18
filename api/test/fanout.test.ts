import { describe, it, expect, vi } from 'vitest';
import { marshall } from '@aws-sdk/util-dynamodb';
import type { CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { onStreamRecords, type StreamRecordLike, type RankContext, type RedirectMessage } from '../src/fanout.js';
import { createAwsScheduleExpiry, createDevScheduleExpiry, onExpiry, scheduleTime, scheduleName } from '../src/expiry.js';
import { toAppSyncChannel, eventUrl, createAppSyncPublisher } from '../src/publish-appsync.js';
import { createFanoutFakeRepo, type FanoutFakeRepo } from './fakes/fanout-fake-repo.js';

const NOW = new Date('2026-12-18T15:00:00.000Z'); // 20:30 IST
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };
const shelter = (id: string, lat: number, lon: number): Shelter =>
  ({ id, name: id, district: 'Central', purpose: 'general', capacity: 100, lat, lon, locationKnown: true });
const points: CollectionPoint[] = [
  { id: 'P1', name: 'Demo collection point 1', lat: 28.6263, lon: 77.209 },
  { id: 'P2', name: 'Demo collection point 2', lat: 28.531, lon: 77.29 },
];
const ctx: RankContext = {
  shelters: new Map([['S1', shelter('S1', 28.64, 77.23)], ['S2', shelter('S2', 28.65, 77.2)], ['S3', shelter('S3', 28.6, 77.21)]]),
  points, night,
};
const flags = { womenChildren: false, elderly: false, wetNight: false };

type Sent = { channel: string; payload: any };
function recorder() {
  const sent: Sent[] = [];
  return { sent, publish: async (channel: string, payload: unknown) => { sent.push({ channel, payload }); } };
}

// Stream images are raw table items: domain fields + keys + internal attributes.
const needItem = (repo: FanoutFakeRepo, id: string) => {
  const n = repo.needs.get(id)!;
  return { PK: `NEED#${id}`, SK: 'META', ...structuredClone({ ...n, claimIds: undefined }), ...(n.claimIds.size ? { claimIds: new Set(n.claimIds) } : {}) };
};
const claimItem = (repo: FanoutFakeRepo, id: string) => ({ PK: `CLAIM#${id}`, SK: 'META', ...structuredClone(repo.claims.get(id)!) });
const stockItem = (repo: FanoutFakeRepo, id: string) => ({ PK: `POINT#${id}`, SK: 'STOCK', ...structuredClone(repo.stock.get(id)!) });
const rec = (eventName: 'INSERT' | 'MODIFY' | 'REMOVE', newItem?: Record<string, unknown>, oldItem?: Record<string, unknown>): StreamRecordLike => ({
  eventName,
  dynamodb: {
    Keys: marshall({ PK: (newItem ?? oldItem)!.PK, SK: (newItem ?? oldItem)!.SK }),
    ...(newItem ? { NewImage: marshall(newItem, { removeUndefinedValues: true }) } : {}),
    ...(oldItem ? { OldImage: marshall(oldItem, { removeUndefinedValues: true }) } : {}),
  },
});

/** Mark-once store backed by the fake repo's claims (what createMarkRedirected does in DynamoDB). */
const markRedirected = (repo: FanoutFakeRepo) => async (claim: { id: string; status: string }, at: Date) => {
  const c = repo.claims.get(claim.id)!;
  if (c.redirectedAt || c.status !== claim.status) return false;
  c.redirectedAt = at.toISOString();
  if (c.status === 'picked') c.status = 'redirected';
  return true;
};

/** Need N1 at S1 wants 30 blankets; volunteers A then B each hold 10 from P1; N2 at S2 wants 15. */
async function scenario() {
  const repo = createFanoutFakeRepo();
  await repo.putStock('P1', { blanket: 40 });
  await repo.upsertNeed({ id: 'N1', shelterId: 'S1', remaining: { blanket: 30 }, requested: { blanket: 30 }, flags, peopleTonight: 30, source: 'app' });
  await repo.upsertNeed({ id: 'N2', shelterId: 'S2', remaining: { blanket: 15 }, requested: { blanket: 15 }, flags, peopleTonight: 15, source: 'app' });
  await repo.claim({ claimId: 'CA', volunteerId: 'vol-a', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 10, now: new Date(NOW.getTime() - 60_000) });
  await repo.claim({ claimId: 'CB', volunteerId: 'vol-b', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 10, now: NOW });
  return repo;
}

describe('onStreamRecords: mid-route redirect', () => {
  it('a need reduced below its held claims publishes exactly one redirect, to the right volunteer', async () => {
    const repo = await scenario();
    const oldNeed = needItem(repo, 'N1');
    const oldB = claimItem(repo, 'CB');
    // Shelter: "only 12 now" -> upsertNeed -> repo.reduceNeed(N1, {blanket: 12}) detaches the newest claim (CB).
    const over = await repo.reduceNeed('N1', { blanket: 12 });
    expect(over.map((c) => c.id)).toEqual(['CB']);
    const batch = [
      rec('MODIFY', needItem(repo, 'N1'), oldNeed),
      rec('MODIFY', claimItem(repo, 'CB'), oldB),
      rec('INSERT', { PK: 'EVENT#2026-12-18', SK: `${NOW.toISOString()}#x`, type: 'need_reduced' }),
    ];
    const { sent, publish } = recorder();
    const res = await onStreamRecords(batch, { publish, repo, context: async () => ctx, markRedirected: markRedirected(repo), now: () => NOW });

    const vol = sent.filter((s) => s.channel.startsWith('/vol/'));
    expect(vol).toHaveLength(1);
    expect(vol[0]!.channel).toBe('/vol/vol-b');
    const msg = vol[0]!.payload as RedirectMessage;
    expect(msg).toMatchObject({ type: 'redirect', claimId: 'CB', fromNeedId: 'N1', reason: 'need_reduced' });
    // Best run starting at the same point with the same units: the other open need.
    expect(msg.newRun).toMatchObject({ needId: 'N2', shelterId: 'S2', pointId: 'P1', item: 'blanket', qty: 10 });
    expect(res.redirects).toEqual([{ claimId: 'CB', volunteerId: 'vol-b' }]);
    // Held claim keeps 'held' (expiry can still return stock) but is marked.
    expect(repo.claims.get('CB')!.status).toBe('held');
    expect(repo.claims.get('CB')!.redirectedAt).toBe(NOW.toISOString());
    expect(repo.claims.get('CA')!.redirectedAt).toBeUndefined();

    // Stream redelivers the same batch: no second redirect.
    const again = recorder();
    await onStreamRecords(batch, { publish: again.publish, repo, context: async () => ctx, markRedirected: markRedirected(repo), now: () => NOW });
    expect(again.sent.filter((s) => s.channel.startsWith('/vol/'))).toHaveLength(0);
  });

  it('a need closed with claims en route calls repo.reduceNeed and redirects every volunteer once', async () => {
    const repo = await scenario();
    await repo.markPicked('CA', 'vol-a');
    const oldNeed = needItem(repo, 'N1');
    repo.needs.get('N1')!.status = 'closed';
    const { sent, publish } = recorder();
    await onStreamRecords([rec('MODIFY', needItem(repo, 'N1'), oldNeed)],
      { publish, repo, context: async () => ctx, markRedirected: markRedirected(repo), now: () => NOW });

    expect(repo.calls.reduceNeed).toEqual([{ needId: 'N1', totals: { blanket: 0 } }]);
    const vol = sent.filter((s) => s.channel.startsWith('/vol/')).map((s) => [s.channel, s.payload.claimId, s.payload.reason]);
    expect(vol.sort()).toEqual([['/vol/vol-a', 'CA', 'need_closed'], ['/vol/vol-b', 'CB', 'need_closed']]);
    expect(repo.claims.get('CA')!.status).toBe('redirected'); // picked -> redirected
    expect(repo.claims.get('CB')!.status).toBe('held');
  });

  it('newRun is null when no other open need wants the item', async () => {
    const repo = await scenario();
    repo.needs.get('N2')!.status = 'closed';
    const oldB = claimItem(repo, 'CB');
    await repo.reduceNeed('N1', { blanket: 10 });
    const { sent, publish } = recorder();
    await onStreamRecords([rec('MODIFY', claimItem(repo, 'CB'), oldB)], { publish, repo, context: async () => ctx, now: () => NOW });
    const vol = sent.filter((s) => s.channel === '/vol/vol-b');
    expect(vol).toHaveLength(1);
    expect(vol[0]!.payload.newRun).toBeNull();
  });

  it('a claim taken normally (remaining drops because of the claim) is not redirected', async () => {
    const repo = await scenario();
    const oldNeed = needItem(repo, 'N1');
    await repo.claim({ claimId: 'CC', volunteerId: 'vol-c', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 5, now: NOW });
    const { sent, publish } = recorder();
    await onStreamRecords([rec('MODIFY', needItem(repo, 'N1'), oldNeed), rec('INSERT', claimItem(repo, 'CC'))],
      { publish, repo, context: async () => ctx, now: () => NOW });
    expect(sent.filter((s) => s.channel.startsWith('/vol/'))).toHaveLength(0);
    expect(repo.calls.reduceNeed).toHaveLength(0);
  });
});

describe('onStreamRecords: board', () => {
  it('stock changes publish /board once per batch, latest image per point', async () => {
    const repo = createFanoutFakeRepo();
    await repo.putStock('P1', { blanket: 5 });
    const s1 = stockItem(repo, 'P1');
    await repo.putStock('P1', { blanket: 7 });
    const s2 = stockItem(repo, 'P1');
    await repo.putStock('P2', { socks: 3 });
    const { sent, publish } = recorder();
    const res = await onStreamRecords(
      [rec('MODIFY', s2, s1), rec('INSERT', stockItem(repo, 'P2')), rec('INSERT', { PK: 'EVENT#2026-12-18', SK: 'x' })],
      { publish, repo, now: () => NOW },
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]!.channel).toBe('/board');
    expect(sent[0]!.payload.changes).toEqual([
      { kind: 'stock', id: 'P1', available: { blanket: 7 }, version: 2 },
      { kind: 'stock', id: 'P2', available: { socks: 3 }, version: 1 },
    ]);
    expect(res.boardChanges).toBe(2);
  });

  it('need and claim changes go on the board without volunteer ids; unrelated records publish nothing', async () => {
    const repo = await scenario();
    const { sent, publish } = recorder();
    await onStreamRecords([rec('INSERT', claimItem(repo, 'CA')), rec('REMOVE', undefined, needItem(repo, 'N2'))], { publish, repo, now: () => NOW });
    expect(sent).toHaveLength(1);
    const changes = sent[0]!.payload.changes;
    expect(changes).toContainEqual(expect.objectContaining({ kind: 'claim', id: 'CA', status: 'held', qty: 10 }));
    expect(changes).toContainEqual({ kind: 'need', id: 'N2', removed: true });
    expect(JSON.stringify(sent)).not.toContain('vol-a');

    const quiet = recorder();
    await onStreamRecords([rec('INSERT', { PK: 'EVENT#2026-12-18', SK: 'y' }), rec('INSERT', { PK: 'NIGHT#2026-12-18', SK: 'META' })], { publish: quiet.publish, repo });
    expect(quiet.sent).toHaveLength(0);
  });

  it('schedules expiry for each newly inserted held claim', async () => {
    const repo = await scenario();
    const scheduleExpiry = vi.fn(async () => {});
    const { publish } = recorder();
    await onStreamRecords([rec('INSERT', claimItem(repo, 'CA')), rec('MODIFY', claimItem(repo, 'CB'), claimItem(repo, 'CB'))], { publish, repo, scheduleExpiry, now: () => NOW });
    expect(scheduleExpiry).toHaveBeenCalledTimes(1);
    expect(scheduleExpiry).toHaveBeenCalledWith(expect.objectContaining({ id: 'CA', expiresAt: repo.claims.get('CA')!.expiresAt }));
  });
});

describe('expiry', () => {
  it('creates a one-time Scheduler schedule that deletes itself, rounded up to the minute', async () => {
    const send = vi.fn(async (_cmd: any) => ({}));
    const schedule = createAwsScheduleExpiry({ client: { send } as any, targetArn: 'arn:aws:lambda:ap-south-1:1:function:expiry', roleArn: 'arn:aws:iam::1:role/sched' });
    await schedule({ id: 'abc', expiresAt: '2026-12-18T15:45:00.123Z' });
    const input = send.mock.calls[0]![0].input;
    expect(input).toMatchObject({
      Name: 'claim-abc', GroupName: 'claims', ScheduleExpression: 'at(2026-12-18T15:46:00)', ScheduleExpressionTimezone: 'UTC',
      FlexibleTimeWindow: { Mode: 'OFF' }, ActionAfterCompletion: 'DELETE',
    });
    expect(JSON.parse(input.Target.Input)).toEqual({ claimId: 'abc' });
    expect(scheduleTime('2026-12-18T15:45:00.000Z')).toBe('2026-12-18T15:45:00');
    expect(scheduleName('a b/c')).toBe('claim-a_b_c');
  });

  it('treats an existing schedule (ConflictException) as done', async () => {
    const send = vi.fn(async () => { throw Object.assign(new Error('exists'), { name: 'ConflictException' }); });
    const schedule = createAwsScheduleExpiry({ client: { send } as any, targetArn: 't', roleArn: 'r' });
    await expect(schedule({ id: 'x', expiresAt: NOW.toISOString() })).resolves.toBeUndefined();
  });

  it('dev adapter calls repo.expire at expiresAt, once per claim, and restores stock', async () => {
    const repo = await scenario();
    const timers: Array<{ fn: () => void; ms: number }> = [];
    let clock = NOW.getTime();
    const schedule = createDevScheduleExpiry(repo, { now: () => clock, setTimer: (fn, ms) => timers.push({ fn, ms }) });
    const claim = repo.claims.get('CB')!;
    await schedule(claim);
    await schedule(claim);
    expect(timers).toHaveLength(1);
    expect(timers[0]!.ms).toBe(45 * 60_000 + 5);
    clock += timers[0]!.ms;
    timers[0]!.fn();
    await new Promise((r) => setTimeout(r, 0));
    expect(repo.calls.expire).toEqual(['CB']);
    expect(repo.claims.get('CB')!.status).toBe('expired');
    expect(repo.stock.get('P1')!.available.blanket).toBe(30);
  });

  it('Scheduler target handler expires via the repo and is a no-op before expiresAt', async () => {
    const repo = await scenario();
    expect(await onExpiry({ claimId: 'CA' }, { repo, now: () => NOW })).toEqual({ claimId: 'CA', expired: false });
    expect(await onExpiry({ claimId: 'CA' }, { repo, now: () => new Date(NOW.getTime() + 46 * 60_000) })).toEqual({ claimId: 'CA', expired: true });
    await expect(onExpiry({}, { repo })).rejects.toThrow(RangeError);
  });
});

describe('publish-appsync', () => {
  it('maps logical channels to AppSync Events channels', () => {
    expect(toAppSyncChannel('/board')).toBe('/board/live');
    expect(toAppSyncChannel('/vol/1f2e-ab')).toBe('/vol/1f2e-ab');
    expect(() => toAppSyncChannel('/vol/a b')).toThrow(RangeError);
    expect(eventUrl('abc.appsync-api.ap-south-1.amazonaws.com')).toBe('https://abc.appsync-api.ap-south-1.amazonaws.com/event');
  });

  it('posts stringified events with the API key and surfaces failures', async () => {
    const calls: any[] = [];
    const ok = createAppSyncPublisher({
      url: 'https://abc.appsync-api.ap-south-1.amazonaws.com/event', apiKey: 'da2-test',
      fetchFn: async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, text: async () => '{"successful":[{}],"failed":[]}' }; },
    });
    await ok('/board', { type: 'board', changes: [] });
    expect(calls[0].init.headers['x-api-key']).toBe('da2-test');
    expect(JSON.parse(calls[0].init.body)).toEqual({ channel: '/board/live', events: ['{"type":"board","changes":[]}'] });

    const bad = createAppSyncPublisher({
      url: 'abc.appsync-api.ap-south-1.amazonaws.com', apiKey: 'k',
      fetchFn: async () => ({ ok: true, status: 200, text: async () => '{"successful":[],"failed":[{"code":"x"}]}' }),
    });
    await expect(bad('/board', {})).rejects.toThrow(/failed/);
  });
});
