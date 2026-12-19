export type ItemType = 'blanket' | 'ground_sheet' | 'jacket_adult' | 'jacket_child' | 'socks' | 'cap';
export const ITEM_TYPES: readonly ItemType[] = ['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap'];
export type Counts = Partial<Record<ItemType, number>>;

export type ShelterPurpose = 'general' | 'women' | 'family' | 'children' | 'disabled' | 'deaddiction' | 'recovery' | 'other';

export interface Shelter {
  id: string;
  name: string;
  district: string;
  purpose: ShelterPurpose;
  capacity: number;
  lat: number | null;
  lon: number | null;
  locationKnown: boolean;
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
  source: 'app' | 'telegram' | 'voice' | 'token';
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

/** How long a claim holds stock. Env CLAIM_HOLD_MINUTES overrides it (server side; tests of expiry). */
export const CLAIM_HOLD_MINUTES: number = (() => {
  const raw = typeof process !== 'undefined' ? Number(process.env?.CLAIM_HOLD_MINUTES) : NaN;
  return Number.isFinite(raw) && raw > 0 ? raw : 45;
})();
export const HELPLINES = { dusib: '14461', controlRoom: '011-23378789', emergency: '112' } as const;
