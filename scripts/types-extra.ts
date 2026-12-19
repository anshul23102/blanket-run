/**
 * Types used by the demo seed and the recorded-night replay. Kept out of core/ on purpose:
 * core owns the shared domain types; these are demo/replay additions (DESIGN.md section 9b).
 */
import type { ColdNight, Counts, ItemType } from '../core/src/types.js';

/**
 * A street cluster: a landmark plus an approximate head count. Never individuals:
 * no names, photos or exact sleeping spots of people, only "AIIMS subway ~ 40".
 */
export interface Cluster {
  id: string;
  name: string;
  lat: number;
  lon: number;
  approxPeople: number;
  /** Always "Demo cluster" for the hand-picked demo set. */
  label: 'Demo cluster';
  /** Hospital, station or market spots are not ordinary streets. Default street. */
  kind?: 'street' | 'hospital' | 'station' | 'market';
  /** Women/children cluster: coordinates are blurred for everyone but coordinators. */
  sensitive?: boolean;
}

/** Seconds since 21:00 IST on the replayed night. */
export type ReplaySeconds = number;

export type ReplayTarget =
  | { kind: 'need'; needId: string; shelterId: string }
  | { kind: 'cluster'; clusterId: string };

export type ReplayEvent =
  | { t: ReplaySeconds; type: 'stock'; payload: { pointId: string; available: Counts; reason: 'opening' | 'donor_drop' | 'returned' } }
  | { t: ReplaySeconds; type: 'need'; payload: { needId: string; shelterId: string; requested: Counts; flags: { womenChildren: boolean; elderly: boolean; wetNight: boolean }; peopleTonight: number; source: 'app' | 'telegram' | 'voice' | 'token'; priority: number } }
  | { t: ReplaySeconds; type: 'claim'; payload: { claimId: string; volunteerId: string; group: string; pointId: string; item: ItemType; qty: number; needId?: string; clusterId?: string } }
  | { t: ReplaySeconds; type: 'picked'; payload: { claimId: string; volunteerId: string } }
  | { t: ReplaySeconds; type: 'delivered'; payload: { claimId: string; volunteerId: string; item: ItemType; qty: number; to: ReplayTarget } }
  | { t: ReplaySeconds; type: 'reduce'; payload: { needId: string; item: ItemType; newTotal: number; reason: string } }
  | { t: ReplaySeconds; type: 'redirect'; payload: { claimId: string; volunteerId: string; fromNeedId: string; item: ItemType; qty: number; to: ReplayTarget; returnedQty: number } }
  | { t: ReplaySeconds; type: 'cover'; payload: { clusterId: string; items: Counts; approxPeople: number; group: string; mode: 'awake' | 'asleep'; woke: boolean } }
  | { t: ReplaySeconds; type: 'warning'; payload: { kind: 'already_covered'; volunteerId: string; headingTo: string; coveredClusterId: string; coveredAtT: ReplaySeconds; byGroup: string; distanceM: number; divertedTo: string } };

export interface ReplayFile {
  night: ColdNight;
  label: string;
  seed: number;
  window: { start: string; end: string; timeZone: 'Asia/Kolkata'; startUtc: string };
  counts: Record<ReplayEvent['type'], number>;
  events: ReplayEvent[];
}
