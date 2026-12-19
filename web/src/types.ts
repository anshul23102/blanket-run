import type { Claim, ColdNight, Counts, ItemType, Need, Run as CoreRun, Stock } from '@br/core';

export type { Claim, ColdNight, Counts, ItemType, Need, Stock, Shelter, CollectionPoint } from '@br/core';
export { ITEM_TYPES, HELPLINES, CLAIM_HOLD_MINUTES } from '@br/core';
import { ITEM_TYPES } from '@br/core';

/**
 * A street cluster: a landmark plus an approximate head count, never individuals.
 * Web-local for now; the coordinator will move it into core.
 */
export type ClusterKind = 'street' | 'hospital' | 'station' | 'market';

export interface Cluster {
  id: string;
  name: string;
  nameHi: string;
  lat: number;
  lon: number;
  approxPeople: number;
  /** Wave 2 contract. Absent means a plain street cluster. */
  kind?: ClusterKind;
  /** Women/children cluster: anyone but a coordinator gets coordinates rounded to 2 decimals. */
  sensitive?: boolean;
}

/** A proposed run. The two Wave 2 need flags ride along so the run card can show them (absent on an older API). */
export type Run = CoreRun & { flags?: { womanVolunteer?: boolean; washShelterBlankets?: boolean } };

/** Need flags: the core three plus the Wave 2 ones (core is extended on the server side). */
export type NeedFlags = Need['flags'] & { womanVolunteer?: boolean; washShelterBlankets?: boolean };

/** "Eviction seen here / moved / cleared": a sighting is a time and a kind, never a person. */
export type SightingKind = 'eviction' | 'moved' | 'cleared';
export interface Sighting {
  clusterId: string;
  kind: SightingKind;
  at: string;
}

/** One drop logged at a spot tonight. Counts only: no names, no photos. */
export interface Coverage {
  id: string;
  spotId: string;
  lat: number;
  lon: number;
  at: string;
  by: string;
  items: number;
  asleep: number;
  woke: number;
}

export type SpotKind = 'shelter' | 'cluster';

/** A need as the board sees it: the core need plus when it was met (for the 24 h metric). */
export type BoardNeed = Omit<Need, 'flags'> & { flags: NeedFlags; metAt?: string; updatedAt?: string };

/** The API's `outcomes` block. A number the server could not work out is null, shown as "unknown", never 0. */
export interface Outcomes {
  clustersCoveredBefore11: number | null;
  clustersTotal: number | null;
  needsMetWithin24h: { met: number | null; total: number | null };
  coldWaveNight: boolean;
}

export interface DataQuality {
  /** When the official (DUSIB) report was stamped; null = unknown. */
  officialAsOf: string | null;
  /** How many shelters reported on the official sheet; null = unknown. */
  shelterReporting: { reporting: number; total: number } | null;
}

/** Unmet units counted by the server at 9 PM and 11 PM (hourly snapshots). Optional: absent on an older API. */
export interface NightSnapshots {
  nine: number | null;
  eleven: number | null;
}

export interface RescueVan {
  id: string;
  /** e.g. "Cluster 3". */
  label: string;
  ngo: string | null;
  /** Null until someone has checked it by phone: we never invent a number. */
  phone: string | null;
  verified: boolean;
}

export interface BoardView {
  night: ColdNight;
  needs: BoardNeed[];
  stock: Stock[];
  runs: Run[];
  activeClaims: Claim[];
  /** Additions proposed for Task 4 (design 9b); absent on an older API. */
  coverage?: Coverage[];
  outcomes?: Outcomes;
  dataQuality?: DataQuality;
  snapshots?: NightSnapshots;
  /** Coordinators see every sighting with its time. */
  sightings?: Sighting[];
  /** "A shelter asked for ID" taps tonight: a count, nothing else. */
  idRefusals?: number;
}

export interface RunsView {
  runs: Run[];
  coverage?: Coverage[];
  /** Volunteers get only "reported moved/cleared at HH:MM": the kind is flattened, nothing else. */
  sightings?: Sighting[];
}

export type ClaimReason = 'stock' | 'need_closed' | 'need_filled' | 'duplicate' | 'too_many_active';

export type RedirectEvent = { type: 'redirect'; claimId: string; newRun: Run | null; at: string };

export interface ShelterView {
  need: BoardNeed | null;
  incoming: Claim[];
}

export interface TokenView {
  code: string;
  shelterId: string;
}

export type Role = 'coordinator' | 'volunteer' | 'shelter' | 'point';

export type NeedInput = {
  id?: string;
  shelterId: string;
  requested: Counts;
  remaining: Counts;
  flags: NeedFlags;
  peopleTonight: number;
  source: Need['source'];
};

/** Every item, in catalogue order (the original six first). Read item metadata from ./items. */
export const ITEM_ORDER: ItemType[] = [...ITEM_TYPES];
