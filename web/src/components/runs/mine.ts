import { spot } from '../../data';
import { metres } from '../../mock';
import type { Claim, Coverage, ItemType } from '../../types';

/** A claim as this phone remembers it. */
export type Mine = Claim & { spotId: string; km?: number; local?: 'queued'; before?: Claim['status'] };
/** What was just delivered, kept for the thank-you block and its short undo window. */
export type Done = { id: string; item: ItemType; qty: number; counted?: number; undoUntil: number };

export const MINE_KEY = 'br-my-claims';
export const SINCE_KEY = 'br-vol-since';
export const SEEN_KEY = 'br-redirects-seen';
export const COVER_RADIUS_M = 200;
export const TONIGHT_MS = 12 * 3600_000;

export const vibrate = (p: number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(p);
};

export function loadMine(): Mine[] {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as Mine[];
  } catch {
    return [];
  }
}

export function nearbyCoverage(spotId: string, coverage: Coverage[] = [], now = Date.now()): (Coverage & { dist: number }) | null {
  const s = spot(spotId);
  if (s.lat === null || s.lon === null) return null;
  const hits = coverage
    .filter((c) => now - new Date(c.at).getTime() < TONIGHT_MS)
    .map((c) => ({ ...c, dist: metres({ lat: s.lat!, lon: s.lon! }, c) }))
    .filter((c) => c.dist <= COVER_RADIUS_M)
    .sort((a, b) => a.dist - b.dist);
  return hits[0] ?? null;
}

/** Coordinator order for runs on the way: holds that end soonest first, then picked-up runs, oldest first. Pure, so it can be tested. */
export function onTheWayOrder(claims: Claim[], now: number): Claim[] {
  const live = claims.filter((c) => c.status === 'held' || c.status === 'picked');
  const left = (c: Claim) => (Date.parse(c.expiresAt) - now) / 60_000;
  return [...live].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'held' ? -1 : 1;
    if (a.status === 'held') return left(a) - left(b);
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/** The runs.*.json key that says, honestly, why a claim was refused (API 409 reasons in api/src/repo.ts). */
export function claimReasonKey(reason: string | undefined): string {
  switch (reason) {
    case 'stock': case 'need_filled': case 'need_closed': case 'duplicate': case 'too_many_active': return `rn.claim_${reason}`;
    default: return 'rn.claim_unknown';
  }
}
