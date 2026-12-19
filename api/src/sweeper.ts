// Safety net for held stock: every five minutes, expire any hold whose time is up.
//
// Normally a per-claim EventBridge schedule fires the expiry Lambda at the right minute. If that
// schedule or Lambda fails (the DLQ catches it), the units would stay locked for good. This sweeper
// asks the sparse GSI2 index (sorted by expiresAt) for overdue held claims and calls repo.expire,
// which is idempotent (it only acts on a held claim past its expiresAt), so racing the schedule is safe.
import type { Repo } from './repo.js';

export interface SweepRepo extends Repo { listExpiredHolds(now: Date): Promise<Array<{ id: string }>> }

export async function sweepExpired(repo: SweepRepo, now: Date = new Date(), limit = 200): Promise<{ expired: number; seen: number; failed: number }> {
  const due = (await repo.listExpiredHolds(now)).slice(0, limit);
  let expired = 0;
  let failed = 0;
  for (const c of due) {
    try {
      if (await repo.expire(c.id, now)) expired++;
    } catch {
      // one stuck claim must not stop the rest; it is retried on the next sweep, and counted so the handler can raise it
      failed++;
    }
  }
  return { expired, seen: due.length, failed };
}

/** Lambda entry (EventBridge Scheduler, rate(5 minutes)). */
export async function handler(): Promise<{ expired: number; seen: number; failed: number }> {
  const [{ createRepo }, { makeDocClient, TABLE_NAME }] = await Promise.all([import('./repo.js'), import('./table.js')]);
  const out = await sweepExpired(createRepo(makeDocClient(), TABLE_NAME));
  console.log(JSON.stringify({ level: 'INFO', message: 'sweep', service: 'blanket-run-sweeper', ...out }));
  // A hold that cannot be released keeps stock locked: fail the run so the Errors alarm reaches the operator.
  if (out.failed > 0) throw new Error(`sweep_failed_${out.failed}_of_${out.seen}`);
  return out;
}
