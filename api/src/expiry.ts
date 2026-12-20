// Claim expiry on time.
//
// Correctness never depends on this timer: `expiresAt` on the claim is the source of truth and
// repo.expire() is idempotent (it only acts on a `held` claim whose expiresAt has passed). The
// schedule just makes stock come back at the right minute so the board updates.
//
// AWS: one EventBridge Scheduler one-time schedule per claim, named `claim-<claimId>`, in group
//   SCHEDULE_GROUP (default `claims`), `ActionAfterCompletion: DELETE` so completed schedules do
//   not count against the 10M-per-Region quota. Target = the expiry Lambda (SCHEDULER_TARGET_ARN),
//   invoked by SCHEDULER_ROLE_ARN with input {"claimId": "..."}; optional SCHEDULER_DLQ_ARN.
// Dev: a setTimeout adapter calling repo.expire directly (configureDevExpiry(repo)).
import {
  SchedulerClient, CreateScheduleCommand, ConflictException,
} from '@aws-sdk/client-scheduler';
import type { Claim } from '../../core/src/types.js';
import type { Repo } from './repo.js';
import { lazy } from './lazy.js';

export type ScheduleExpiry = (claim: Pick<Claim, 'id' | 'expiresAt'>) => Promise<void>;

/** Scheduler `at()` fires at minute granularity, so round up to the next whole minute: firing
 * before expiresAt would make repo.expire a no-op and the claim would wait for a lazy expiry. */
export function scheduleTime(expiresAt: string): string {
  const t = new Date(expiresAt).getTime();
  if (Number.isNaN(t)) throw new RangeError(`bad expiresAt ${expiresAt}`);
  const up = Math.ceil(t / 60_000) * 60_000;
  return new Date(up).toISOString().slice(0, 19); // yyyy-mm-ddThh:mm:ss, UTC
}

/** Schedule names: 1–64 chars of [0-9a-zA-Z-_.]. */
export function scheduleName(claimId: string): string {
  return `claim-${claimId.replace(/[^0-9A-Za-z_.-]/g, '_')}`.slice(0, 64);
}

export interface AwsSchedulerOptions {
  client?: Pick<SchedulerClient, 'send'>;
  targetArn?: string;
  roleArn?: string;
  groupName?: string;
  dlqArn?: string;
}

export function createAwsScheduleExpiry(opts: AwsSchedulerOptions = {}): ScheduleExpiry {
  const targetArn = opts.targetArn ?? process.env.SCHEDULER_TARGET_ARN;
  const roleArn = opts.roleArn ?? process.env.SCHEDULER_ROLE_ARN;
  if (!targetArn || !roleArn) throw new Error('SCHEDULER_TARGET_ARN and SCHEDULER_ROLE_ARN are required');
  const groupName = opts.groupName ?? process.env.SCHEDULE_GROUP ?? 'claims';
  const dlqArn = opts.dlqArn ?? process.env.SCHEDULER_DLQ_ARN;
  const client = opts.client ?? new SchedulerClient({ region: process.env.AWS_REGION ?? 'ap-south-1', requestHandler: { connectionTimeout: 2_000, requestTimeout: 8_000 } });

  return async (claim) => {
    try {
      await client.send(new CreateScheduleCommand({
        Name: scheduleName(claim.id),
        GroupName: groupName,
        ScheduleExpression: `at(${scheduleTime(claim.expiresAt)})`,
        ScheduleExpressionTimezone: 'UTC',
        FlexibleTimeWindow: { Mode: 'OFF' },
        ActionAfterCompletion: 'DELETE',
        Target: {
          Arn: targetArn,
          RoleArn: roleArn,
          Input: JSON.stringify({ claimId: claim.id }),
          RetryPolicy: { MaximumRetryAttempts: 3, MaximumEventAgeInSeconds: 3600 },
          ...(dlqArn ? { DeadLetterConfig: { Arn: dlqArn } } : {}),
        },
      }));
    } catch (e) {
      // Already scheduled (retried claim, or both the HTTP handler and fanout scheduled it).
      if (e instanceof ConflictException || (e as Error).name === 'ConflictException') return;
      throw e;
    }
  };
}

export interface DevSchedulerOptions {
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  onError?: (e: unknown) => void;
}

/** Local dev: a timer per claim (deduplicated by id) that calls repo.expire at expiresAt. */
export function createDevScheduleExpiry(repo: Pick<Repo, 'expire'>, opts: DevSchedulerOptions = {}): ScheduleExpiry {
  const now = opts.now ?? Date.now;
  const setTimer = opts.setTimer ?? ((fn, ms) => {
    const t = setTimeout(fn, ms);
    (t as { unref?: () => void }).unref?.();
    return t;
  });
  const onError = opts.onError ?? ((e) => console.error(`dev expiry failed: ${(e as Error)?.name ?? 'error'}`));
  const pending = new Set<string>();
  return async (claim) => {
    if (pending.has(claim.id)) return;
    pending.add(claim.id);
    const due = new Date(claim.expiresAt).getTime();
    // +5 ms so `expiresAt <= now` holds when the timer fires.
    setTimer(() => {
      pending.delete(claim.id);
      repo.expire(claim.id, new Date(Math.max(now(), due))).catch(onError);
    }, Math.max(0, due - now()) + 5);
  };
}

let devRepo: Pick<Repo, 'expire'> | undefined;
let configured: ScheduleExpiry | undefined;

/** Local server calls this once so scheduleExpiry() works without AWS. */
export function configureDevExpiry(repo: Pick<Repo, 'expire'>, opts?: DevSchedulerOptions): void {
  devRepo = repo;
  configured = createDevScheduleExpiry(repo, opts);
}

/** Schedules expiry for a claim: EventBridge Scheduler when SCHEDULER_TARGET_ARN is set, else dev timer. */
export const scheduleExpiry: ScheduleExpiry = async (claim) => {
  if (!configured) {
    if (process.env.SCHEDULER_TARGET_ARN) configured = createAwsScheduleExpiry();
    else if (devRepo) configured = createDevScheduleExpiry(devRepo);
    else throw new Error('scheduleExpiry: set SCHEDULER_TARGET_ARN or call configureDevExpiry(repo)');
  }
  return configured(claim);
};

/** Scheduler target. Input: {"claimId": "..."}. Idempotent: a picked/delivered claim is a no-op. */
export async function onExpiry(
  event: { claimId?: unknown },
  deps: { repo: Pick<Repo, 'expire'>; now?: () => Date },
): Promise<{ claimId: string; expired: boolean }> {
  const claimId = event?.claimId;
  if (typeof claimId !== 'string' || !claimId || claimId.length > 64) throw new RangeError('expiry: missing claimId');
  const expired = await deps.repo.expire(claimId, (deps.now ?? (() => new Date()))());
  return { claimId, expired };
}

const lambdaRepo = lazy(async (): Promise<Repo> => {
  const [{ createRepo }, { makeDocClient, TABLE_NAME }] = await Promise.all([import('./repo.js'), import('./table.js')]);
  return createRepo(makeDocClient(), TABLE_NAME);
});
/** Lambda entry for the Scheduler target. */
export async function handler(event: { claimId?: unknown }) {
  return onExpiry(event, { repo: await lambdaRepo() });
}
