import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { attachOutbox, createOutbox, type OutboxRequest, type SendResult } from '../src/outbox';

type Body = { claimId: string; pointId: string; needId: string; item: string; qty: number };

function claimBody(claimId: string): Body {
  return { claimId, pointId: 'P1', needId: 'N1', item: 'blanket', qty: 20 };
}

/** A fake network: fails while offline, succeeds once online. Records every attempt. */
function fakeNetwork() {
  const state = { online: false, attempts: [] as { claimId: string; online: boolean }[] };
  const send = async (req: OutboxRequest): Promise<SendResult> => {
    const claimId = (req.body as Body).claimId;
    state.attempts.push({ claimId, online: state.online });
    await new Promise((r) => setTimeout(r, 5)); // a slow 2G round trip
    if (!state.online) return { status: 'retry' };
    return { status: 'sent', httpStatus: 200, response: { ok: true, claim: { id: claimId } } };
  };
  return { state, send };
}

describe('outbox', () => {
  it('a claim queued while offline is sent exactly once when back online, reusing the same claimId', async () => {
    const net = fakeNetwork();
    const outbox = createOutbox({ dbName: 'ob-1', send: net.send, idb: new IDBFactory() });
    const claimId = 'claim-7f3a';

    const first = await outbox.enqueue({ id: claimId, kind: 'claim', path: '/claims', body: claimBody(claimId) });
    expect(first.status).toBe('queued');
    expect(await outbox.pending()).toHaveLength(1);

    net.state.online = true;
    // "on open" and the `online` event can fire together: three overlapping flushes.
    await Promise.all([outbox.flush(), outbox.flush(), outbox.flush()]);
    await outbox.flush();

    const delivered = net.state.attempts.filter((a) => a.online);
    expect(delivered).toHaveLength(1);
    expect(net.state.attempts.every((a) => a.claimId === claimId)).toBe(true);
    expect(await outbox.pending()).toHaveLength(0);
  });

  it('keeps the queued claim across a reload and sends it when the app opens again', async () => {
    const idb = new IDBFactory();
    const net = fakeNetwork();
    const before = createOutbox({ dbName: 'ob-2', send: net.send, idb });
    await before.enqueue({ id: 'c-reload', kind: 'claim', path: '/claims', body: claimBody('c-reload') });

    net.state.online = true;
    const after = createOutbox({ dbName: 'ob-2', send: net.send, idb }); // a fresh page load
    expect(await after.pending()).toHaveLength(1);
    await after.flush();
    expect(net.state.attempts.filter((a) => a.online).map((a) => a.claimId)).toEqual(['c-reload']);
    expect(await after.pending()).toHaveLength(0);
  });

  it('enqueuing the same id twice (a double tap) stores and sends one request', async () => {
    const net = fakeNetwork();
    const outbox = createOutbox({ dbName: 'ob-3', send: net.send, idb: new IDBFactory() });
    await outbox.enqueue({ id: 'c-dup', kind: 'claim', path: '/claims', body: claimBody('c-dup') });
    await outbox.enqueue({ id: 'c-dup', kind: 'claim', path: '/claims', body: claimBody('c-dup') });
    expect(await outbox.pending()).toHaveLength(1);
    net.state.online = true;
    await outbox.flush();
    expect(net.state.attempts.filter((a) => a.online)).toHaveLength(1);
  });

  it('a 409 is settled and reported, never retried', async () => {
    const settled: { id: string; status: string }[] = [];
    let calls = 0;
    const outbox = createOutbox({
      dbName: 'ob-4',
      idb: new IDBFactory(),
      send: async () => {
        calls++;
        return { status: 'rejected', httpStatus: 409, response: { reason: 'stock' } };
      },
      onSettled: (req, res) => settled.push({ id: req.id, status: res.status }),
    });
    const res = await outbox.enqueue({ id: 'c-409', kind: 'claim', path: '/claims', body: claimBody('c-409') });
    expect(res).toMatchObject({ status: 'rejected', httpStatus: 409 });
    await outbox.flush();
    expect(calls).toBe(1);
    expect(settled).toEqual([{ id: 'c-409', status: 'rejected' }]);
    expect(await outbox.pending()).toHaveLength(0);
  });

  it('attachOutbox flushes on open and again on the online event', async () => {
    const net = fakeNetwork();
    const outbox = createOutbox({ dbName: 'ob-5', send: net.send, idb: new IDBFactory() });
    await outbox.enqueue({ id: 'c-online', kind: 'claim', path: '/claims', body: claimBody('c-online') });

    const win = new EventTarget();
    const detach = attachOutbox(outbox, win);
    await outbox.idle();
    expect(await outbox.pending()).toHaveLength(1); // still offline on open

    net.state.online = true;
    win.dispatchEvent(new Event('online'));
    await outbox.idle();
    expect(await outbox.pending()).toHaveLength(0);
    expect(net.state.attempts.filter((a) => a.online)).toHaveLength(1);
    detach();
  });
});
