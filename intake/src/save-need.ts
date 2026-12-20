// saveNeed for the Telegram bot: the confirmed card becomes an open need through the same
// repo.upsertNeed the HTTP API uses, with the same priority rule (core/src/rank.ts).
// Idempotent: the need id is derived from the idempotency key (Telegram update_id), so a
// retried ✅ tap or a redelivered update never creates a second need.
import { createHash } from 'node:crypto';
import type { ColdNight, Shelter } from '../../core/src/types.js';
import { overCapacity } from '../../core/src/capacity.js';
import { priority } from '../../core/src/rank.js';
import type { Repo } from '../../api/src/repo.js';
import type { SaveNeedInput } from './telegram.js';

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Need id for an idempotency key: the key itself when it is a valid id, else a hash of it. */
export function needIdFor(idempotencyKey: string): string {
  return ID_RE.test(idempotencyKey) ? idempotencyKey : `tg-${createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 32)}`;
}

export interface SaveNeedDeps {
  repo: Pick<Repo, 'getNeed' | 'upsertNeed'>;
  shelters: Shelter[];
  getNight(now: Date): Promise<ColdNight>;
  now?: () => Date;
}

export function createSaveNeed(deps: SaveNeedDeps) {
  const byId = new Map(deps.shelters.map((s) => [s.id, s]));
  return async (input: SaveNeedInput): Promise<{ id: string }> => {
    const shelter = byId.get(input.shelterId);
    if (!shelter) throw new Error('unknown_shelter');
    const id = needIdFor(input.idempotencyKey);
    const existing = await deps.repo.getNeed(id);
    if (existing) return { id: existing.id };

    const now = deps.now?.() ?? new Date();
    const night = await deps.getNight(now);
    const draft = {
      shelterId: input.shelterId, remaining: input.requested, requested: input.requested,
      flags: input.flags, peopleTonight: input.peopleTonight, source: input.source,
      ...(overCapacity(shelter, input.requested, input.peopleTonight) ? { needsReview: true } : {}),
    };
    const score = priority({ ...draft, id, status: 'open', version: 0, createdAt: now.toISOString() }, shelter, night);
    const need = await deps.repo.upsertNeed({ ...draft, id, priority: score });
    return { id: need.id };
  };
}
