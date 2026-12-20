import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { attachOutbox, backoffDelay, createOutbox, CLAIM_MAX_QUEUE_MS, MAX_QUEUE_MS, type OutboxRequest, type SendResult } from '../src/outbox';
import { jitter, nextPollDelay, onlineDelay } from '../src/live';

function fakeTimers() {
  const pending: { fn: () => void; ms: number; id: number }[] = [];
  let id = 0;
  return {
    pending,
    schedule: (fn: () => void, ms: number) => { const t = { fn, ms, id: ++id }; pending.push(t); return () => { const i = pending.indexOf(t); if (i >= 0) pending.splice(i, 1); }; },
    fire: async () => { const t = pending.shift(); t?.fn(); await new Promise((r) => setTimeout(r, 20)); },
  };
}
const claim = (id: string) => ({ id, kind: 'claim', path: '/claims', body: { claimId: id } });

describe('outbox timer retry', () => {
  it('a retried request is tried again by a timer, no reload or online event needed', async () => {
    const timers = fakeTimers();
    let up = false;
    const sent: string[] = [];
    const outbox = createOutbox({
      dbName: 'w1', idb: new IDBFactory(), schedule: timers.schedule, random: () => 0.5,
      send: async (r: OutboxRequest): Promise<SendResult> => { sent.push(r.id); return up ? { status: 'sent', httpStatus: 201, response: {} } : { status: 'retry' }; },
    });
    expect((await outbox.enqueue(claim('c1'))).status).toBe('queued');
    expect(timers.pending).toHaveLength(1);
    up = true;
    await timers.fire();
    await outbox.idle();
    expect(await outbox.pending()).toHaveLength(0);
    expect(sent).toEqual(['c1', 'c1']);
  });

  it('backs off exponentially with full jitter, capped at 60 s', () => {
    expect(backoffDelay(1, () => 1)).toBe(2000);
    expect(backoffDelay(3, () => 1)).toBe(8000);
    expect(backoffDelay(20, () => 1)).toBe(60_000);
    expect(backoffDelay(5, () => 0)).toBeGreaterThanOrEqual(250);
    expect(backoffDelay(5, () => 0.5)).toBe(16_000);
  });

  it('honours Retry-After when it is longer than the backoff', async () => {
    const timers = fakeTimers();
    const outbox = createOutbox({
      dbName: 'w2', idb: new IDBFactory(), schedule: timers.schedule, random: () => 0,
      send: async () => ({ status: 'retry', retryAfterMs: 7000 }),
    });
    await outbox.enqueue(claim('c2'));
    expect(timers.pending[0]!.ms).toBe(7000);
  });

  it('does not stack timers: one pending timer however many retries', async () => {
    const timers = fakeTimers();
    const outbox = createOutbox({ dbName: 'w3', idb: new IDBFactory(), schedule: timers.schedule, random: () => 0.3, send: async () => ({ status: 'retry' }) });
    await outbox.enqueue(claim('a'));
    await outbox.enqueue(claim('b'));
    await outbox.flush();
    expect(timers.pending).toHaveLength(1);
  });

  it('expires a claim that has been queued longer than 10 minutes instead of sending it', async () => {
    let t = 1_000_000;
    const settled: { id: string; httpStatus: number }[] = [];
    const sent: string[] = [];
    const timers = fakeTimers();
    const outbox = createOutbox({
      dbName: 'w4', idb: new IDBFactory(), now: () => t, schedule: timers.schedule,
      send: async (r) => { sent.push(r.id); return { status: 'retry' }; },
      onSettled: (r, res) => { if (res.status === 'rejected') settled.push({ id: r.id, httpStatus: res.httpStatus }); },
    });
    await outbox.enqueue(claim('old'));
    t += CLAIM_MAX_QUEUE_MS + 1;
    await outbox.flush();
    expect(sent).toEqual(['old']); // only the first try
    expect(settled).toEqual([{ id: 'old', httpStatus: 410 }]);
    expect(await outbox.pending()).toHaveLength(0);
  });

  it('only claims expire; a queued stock update is kept', async () => {
    let t = 1_000_000;
    const outbox = createOutbox({ dbName: 'w5', idb: new IDBFactory(), now: () => t, schedule: () => () => {}, send: async () => ({ status: 'retry' }) });
    await outbox.enqueue({ id: 's1', kind: 'stock', path: '/stock/P1', body: { counts: {} } });
    t += CLAIM_MAX_QUEUE_MS * 5;
    await outbox.flush();
    expect(await outbox.pending()).toHaveLength(1);
  });

  it('dead-letters any request that has failed for 48 hours (410 queued_too_long), sending nothing more', async () => {
    let t = 1_000_000;
    const sent: string[] = [];
    const settled: { id: string; httpStatus: number }[] = [];
    const outbox = createOutbox({
      dbName: 'w5b', idb: new IDBFactory(), now: () => t, schedule: () => () => {},
      send: async (r) => { sent.push(r.id); return { status: 'retry' }; },
      onSettled: (r, res) => { if (res.status === 'rejected') settled.push({ id: r.id, httpStatus: res.httpStatus }); },
    });
    await outbox.enqueue({ id: 'd1', kind: 'delivered', path: '/claims/C1/delivered', body: {} });
    t += MAX_QUEUE_MS - 1_000;
    await outbox.flush();
    expect(await outbox.pending()).toHaveLength(1); // still inside the window
    t += 2_000;
    await outbox.flush();
    expect(settled).toEqual([{ id: 'd1', httpStatus: 410 }]);
    expect(await outbox.pending()).toHaveLength(0);
    expect(sent.length).toBe(2); // not sent again once expired
  });

  it('one stuck request does not block unrelated ones, but a claim and its picked stay in order', async () => {
    const sent: string[] = [];
    const outbox = createOutbox({
      dbName: 'w6', idb: new IDBFactory(), schedule: () => () => {},
      send: async (r) => { sent.push(r.id); return r.id === 'c1' ? { status: 'retry' } : { status: 'sent', httpStatus: 200, response: {} }; },
    });
    await outbox.enqueue(claim('c1'));
    await outbox.enqueue({ id: 'picked-c1', kind: 'picked', path: '/claims/c1/picked', body: {} });
    await outbox.enqueue({ id: 'stock-1', kind: 'stock', path: '/stock/P1', body: {} });
    await outbox.flush();
    expect(sent.filter((s) => s === 'picked-c1')).toHaveLength(0);
    expect(sent).toContain('stock-1');
    expect((await outbox.pending()).map((p) => p.id).sort()).toEqual(['c1', 'picked-c1']);
  });

  it('flushes again when the tab becomes visible', async () => {
    const outbox = createOutbox({ dbName: 'w7', idb: new IDBFactory(), schedule: () => () => {}, send: vi.fn(async () => ({ status: 'sent', httpStatus: 200, response: {} }) as SendResult) });
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const win = new EventTarget();
    attachOutbox(outbox, win, doc);
    await outbox.enqueue({ id: 'x', kind: 'stock', path: '/stock/P', body: {} }); // sent at once
    const flush = vi.spyOn(outbox, 'flush');
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(flush).toHaveBeenCalled();
  });
});

describe('polling jitter and backoff', () => {
  it('adds +-25% jitter to the interval', () => {
    expect(jitter(20_000, () => 0)).toBe(15_000);
    expect(jitter(20_000, () => 1)).toBe(25_000);
  });
  it('backs off on errors, up to 120 s', () => {
    expect(nextPollDelay(20_000, 0, () => 0.5)).toBe(20_000);
    expect(nextPollDelay(20_000, 1, () => 0.5)).toBe(40_000);
    expect(nextPollDelay(20_000, 2, () => 0.5)).toBe(80_000);
    expect(nextPollDelay(20_000, 6, () => 0.5)).toBe(120_000);
  });
  it('spreads the reconnect storm over 0-5 s', () => {
    expect(onlineDelay(() => 0)).toBe(0);
    expect(onlineDelay(() => 1)).toBe(5000);
  });
});
