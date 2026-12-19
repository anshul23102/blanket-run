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
  flags: { womenChildren: boolean; elderly: boolean; wetNight: boolean };
  peopleTonight: number;
  status: 'open' | 'closed';
  version: number;
  createdAt: string;
  source: 'app' | 'telegram' | 'voice' | 'token';
  /** Counts far above the shelter's capacity: shown on the board, not ranked for volunteers until a coordinator approves. */
  needsReview?: boolean;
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
