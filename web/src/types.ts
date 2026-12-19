import type { Claim, ColdNight, Counts, ItemType, Need, Run, Stock } from '@br/core';

export type { Claim, ColdNight, Counts, ItemType, Need, Run, Stock, Shelter, CollectionPoint } from '@br/core';
export { ITEM_TYPES, HELPLINES, CLAIM_HOLD_MINUTES } from '@br/core';

/**
 * A street cluster: a landmark plus an approximate head count, never individuals.
 * Web-local for now; the coordinator will move it into core.
 */
export interface Cluster {
  id: string;
  name: string;
  nameHi: string;
  lat: number;
  lon: number;
  approxPeople: number;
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
export type BoardNeed = Need & { metAt?: string; updatedAt?: string };

export interface Outcomes {
  clustersCoveredBefore11: number;
  clustersTotal: number;
  requestsMet24h: number;
  requestsTotal: number;
  coldWave: boolean;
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
}

export interface RunsView {
  runs: Run[];
  coverage?: Coverage[];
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
  flags: Need['flags'];
  peopleTonight: number;
  source: Need['source'];
};

export const ITEM_ORDER: ItemType[] = ['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap'];
