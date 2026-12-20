import type { ItemType } from './items.js';
export * from './items.js';
export type Counts = Partial<Record<ItemType, number>>;

export type ShelterPurpose = 'general' | 'women' | 'family' | 'children' | 'disabled' | 'deaddiction' | 'recovery' | 'other';

export type ShelterKind = 'permanent' | 'porta-cabin' | 'tent' | 'other';

export interface Shelter {
  id: string;
  name: string;
  district: string;
  purpose: ShelterPurpose;
  capacity: number;
  lat: number | null;
  lon: number | null;
  locationKnown: boolean;
  /** Building type from DUSIB: tent, porta cabin, RCC building (permanent), or other (temporary, summer, special drive). */
  kind?: ShelterKind;
  /** DUSIB cluster/division code, e.g. 'C07'. */
  division?: string;
  /** Operating agency (SMA organisation name only, no person or phone). */
  agency?: string;
  /** Did the shelter file an occupancy report in the saved DUSIB export. */
  reported?: boolean;
  /** Date (YYYY-MM-DD) of its last occupancy report. */
  lastReported?: string;
}

export interface CollectionPoint { id: string; name: string; lat: number; lon: number; }

export interface Need {
  id: string;
  shelterId: string;
  remaining: Counts;
  requested: Counts;
  flags: {
    womenChildren: boolean; elderly: boolean; wetNight: boolean;
    /** The shelter asks for a woman volunteer for this run. */
    womanVolunteer?: boolean;
    /** The shelter's own blankets need washing or replacing (not a request for new stock only). */
    washShelterBlankets?: boolean;
  };
  peopleTonight: number;
  status: 'open' | 'closed';
  version: number;
  createdAt: string;
  source: 'app' | 'telegram' | 'whatsapp' | 'voice' | 'token';
  /** Counts far above the shelter's capacity: shown on the board, not ranked for volunteers until a coordinator approves. */
  needsReview?: boolean;
}

export type ClusterKind = 'street' | 'hospital' | 'station' | 'market';

/** A street cluster: a landmark and an approximate head count. Never individuals. */
export interface Cluster {
  id: string;
  landmark: string;
  lat: number;
  lon: number;
  approxCount: number;
  simulated: boolean;
  /** What sort of place it is. Default 'street'. */
  kind?: ClusterKind;
  /** Women/children cluster: non-coordinators get coordinates rounded to 2 decimals (about 1 km). */
  sensitive?: boolean;
}

export interface Stock { pointId: string; available: Counts; version: number; }

export interface Claim {
  id: string;
  volunteerId: string;
  pointId: string;
  needId: string;
  item: ItemType;
  qty: number;
  status: 'held' | 'picked' | 'delivered' | 'expired' | 'redirected';
  expiresAt: string;
  createdAt: string;
}

export interface ColdNight {
  date: string;
  minTempC: number;
  departureC: number | null;
  wet: boolean;
  level: 'normal' | 'cold' | 'cold_wave' | 'severe_cold_wave';
}

export const HELPLINES = { dusib: '14461', controlRoom: '011-23378789', emergency: '112' } as const;
