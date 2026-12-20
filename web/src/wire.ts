import type { Counts } from '@br/core';

/**
 * The real API's POST /needs takes `counts` and source app|token (api/src/http.ts); the app and the demo
 * backend carry `requested`/`remaining`. Mapped when sending, so writes queued by an older build still go out.
 * Demo mode and every other kind of write pass through unchanged.
 */
export function wireBody(req: { kind: string; body: unknown }, demo: boolean): unknown {
  if (req.kind !== 'need' || demo) return req.body;
  const b = req.body as { id?: string; shelterId: string; requested?: Counts; counts?: Counts; flags: unknown; peopleTonight: number; source?: string };
  if (b.counts) return b;
  return {
    ...(b.id ? { id: b.id } : {}), shelterId: b.shelterId, counts: b.requested ?? {}, flags: b.flags, peopleTonight: b.peopleTonight,
    source: b.source === 'token' ? 'token' : 'app',
  };
}
