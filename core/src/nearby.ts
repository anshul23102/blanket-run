// "Nearby help": nearest hospitals, police stations and shelters from a point. Pure and offline: the
// caller passes in the static lists (data/*.json) and, for shelters, the DUSIB occupancy snapshot.
// Distances are straight-line (haversine), not road distance: say "about 2 km" in the UI, not "12 min".
import { haversineKm, type LatLon } from './geo.js';

export type WithKm<T> = T & { km: number };

const hasCoords = (p: { lat?: unknown; lon?: unknown }): p is LatLon =>
  typeof p.lat === 'number' && typeof p.lon === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lon);

/** The n nearest items, nearest first. Items without usable coordinates are ignored. Ties keep input order. */
export function nearest<T extends LatLon>(from: LatLon, items: readonly T[], n = 3): WithKm<T>[] {
  if (n <= 0) return [];
  const scored: { item: T; km: number; i: number }[] = [];
  items.forEach((item, i) => {
    if (!hasCoords(item)) return;
    scored.push({ item, km: haversineKm(from, item), i });
  });
  scored.sort((a, b) => a.km - b.km || a.i - b.i);
  return scored.slice(0, n).map(({ item, km }) => ({ ...item, km }));
}

export interface Hospital extends LatLon { emergency?: boolean | null }

/**
 * Nearest hospitals. With emergencyOnly (default) hospitals tagged emergency=false are never returned, and
 * confirmed emergency=true hospitals rank ahead of unknown (null/absent) ones, even if the unknown one is closer.
 */
export function nearestHospitals<T extends Hospital>(
  from: LatLon,
  hospitals: readonly T[],
  opts: { emergencyOnly?: boolean; n?: number } = {},
): WithKm<T>[] {
  const { emergencyOnly = true, n = 3 } = opts;
  if (!emergencyOnly) return nearest(from, hospitals, n);
  const yes = hospitals.filter((h) => h.emergency === true);
  const unknown = hospitals.filter((h) => h.emergency !== true && h.emergency !== false);
  const top = nearest(from, yes, n);
  return top.length >= n ? top : [...top, ...nearest(from, unknown, n - top.length)];
}

export function nearestPolice<T extends LatLon>(from: LatLon, stations: readonly T[], n = 3): WithKm<T>[] {
  return nearest(from, stations, n);
}

/** One shelter's counts as the DUSIB feed reports them. null = unknown, never 0. */
export interface OccupancyEntry {
  capacity: number | null;
  dayCount: number | null;
  nightCount: number | null;
}
/** Keyed by DUSIB NS code ("001"). */
export type OccupancyByShelter = Record<string, OccupancyEntry | null | undefined>;
export interface OccupancyLike { byShelter: OccupancyByShelter; asOf?: string | null }

export interface ShelterLike extends LatLon { id: string; capacity?: number | null }
export type ShelterNearby<T> = WithKm<T> & {
  /** capacity minus last reported night count; null = unknown (never 0 unless truly full). Estimate only. */
  freeBeds: number | null;
  /** When the feed says its data was updated; null if unknown. */
  asOf: string | null;
};

const nsCode = (id: string): string => id.replace(/^S/i, '');

/** Nearest shelters, each with a free-beds estimate from the DUSIB occupancy snapshot. */
export function nearestShelters<T extends ShelterLike>(
  from: LatLon,
  shelters: readonly T[],
  occupancy?: OccupancyLike | OccupancyByShelter | null,
  n = 3,
): ShelterNearby<T>[] {
  const isWrapped = !!occupancy && 'byShelter' in occupancy && typeof (occupancy as OccupancyLike).byShelter === 'object';
  const map: OccupancyByShelter = !occupancy ? {} : isWrapped ? (occupancy as OccupancyLike).byShelter : (occupancy as OccupancyByShelter);
  const asOf = isWrapped ? ((occupancy as OccupancyLike).asOf ?? null) : null;
  return nearest(from, shelters, n).map((s) => {
    const o = map[nsCode(s.id)] ?? map[s.id] ?? null;
    const cap = o?.capacity ?? s.capacity ?? null;
    const night = o?.nightCount ?? null;
    const freeBeds = cap !== null && night !== null ? Math.max(0, cap - night) : null;
    return { ...s, freeBeds, asOf };
  });
}

function check(p: LatLon): void {
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) {
    throw new RangeError('invalid coordinates');
  }
}

/** Same formats as web/src/lib/nav.ts (two-wheeler Google link, Apple Maps, RFC 5870 geo: URI). */
export function mapsLinks(p: LatLon, label?: string): { google: string; apple: string; geo: string } {
  check(p);
  const clean = label?.replace(/[()]/g, '').trim();
  const geoBase = `geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}`;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=two-wheeler&dir_action=navigate`,
    apple: `https://maps.apple.com/?daddr=${p.lat},${p.lon}&dirflg=d`,
    geo: clean ? `${geoBase}(${encodeURIComponent(clean)})` : geoBase,
  };
}

// ---------------------------------------------------------------------------------------------------
// Real-world hand-offs (W3). Everything below is pure: no network, no storage, no device APIs. The
// caller's location is an argument and is never returned inside any link, SMS body or log.
// ---------------------------------------------------------------------------------------------------

/** Numbers shown on every run card and cluster card. Order: ambulance, police, women, child. Checked against data/emergency.json by a test. */
export const EVERY_RUN_HELPLINES = ['112', '102', '1091', '181', '1098'] as const;

/** "011-2337 8789" -> "01123378789"; a leading + is kept. */
export function telDigits(n: string): string {
  return n.replace(/(?!^\+)[^0-9]/g, '');
}

/** A tel: link. null for anything that is not a plausible phone number (3 to 15 digits), so a bad record never becomes a dead button. */
export function telUri(n: string | null | undefined): string | null {
  if (!n) return null;
  const first = n.split(/[;,/]/)[0]!.trim(); // OSM tags often hold "a; b"
  const d = telDigits(first);
  const count = d.replace(/\D/g, '').length;
  return count >= 3 && count <= 15 ? `tel:${d}` : null;
}

/** sms: link with a prefilled body. `to` may be empty: the volunteer picks the recipient. Body is capped so it fits one to three SMS parts. */
export function smsUri(to: string | null | undefined, body: string, maxLen = 450): string {
  const text = body.length > maxLen ? `${body.slice(0, maxLen - 1)}…` : body;
  const num = to ? telDigits(to) : '';
  return `sms:${num}?&body=${encodeURIComponent(text)}`;
}

/** Plain-text place line for an SMS or WhatsApp message: a name and a maps link, never the volunteer's own position. */
export function placeShareText(label: string, p: LatLon): string {
  check(p);
  return `${label.replace(/\s+/g, ' ').trim()}: https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;
}

export type Confidence = 'confirmed' | 'unverified';

/** "24/7" and its common spellings. Anything else (even "00:00-24:00" variants) is not treated as proof of 24x7. */
export function is24x7(openingHours: string | null | undefined): boolean {
  return !!openingHours && /^\s*(24\s*\/\s*7|24x7|24\s*hours?)\s*$/i.test(openingHours);
}

export interface HospitalRec extends Hospital {
  id: string;
  name: string;
  kind?: string;
  phone?: string | null;
  openingHours?: string | null;
}

export interface HospitalCard<T> { place: WithKm<T>; emergency: Confidence; open24x7: boolean }

/**
 * Nearest hospitals that can plausibly take an emergency, nearest first within each group.
 * Clinics, dispensaries and blood banks are never offered (kind must be 'hospital' or absent).
 * Group 1: tagged emergency=yes. Group 2: tagged 24/7 but no emergency tag. Group 3: unknown. emergency=no is never returned.
 * Only group 1 is "confirmed"; the UI must label the others "unverified".
 */
export function nearestEmergencyHospitals<T extends HospitalRec>(from: LatLon, hospitals: readonly T[], n = 3): HospitalCard<T>[] {
  const pool = hospitals.filter((h) => (h.kind === undefined || h.kind === 'hospital') && h.emergency !== false);
  const g1 = pool.filter((h) => h.emergency === true);
  const g2 = pool.filter((h) => h.emergency !== true && is24x7(h.openingHours));
  const g3 = pool.filter((h) => h.emergency !== true && !is24x7(h.openingHours));
  const out: HospitalCard<T>[] = [];
  for (const g of [g1, g2, g3]) {
    if (out.length >= n) break;
    for (const p of nearest(from, g, n - out.length)) {
      out.push({ place: p, emergency: p.emergency === true ? 'confirmed' : 'unverified', open24x7: is24x7(p.openingHours) });
    }
  }
  return out;
}

export type BedStatus = 'space' | 'full' | 'unknown';
export interface ShelterRec extends ShelterLike { name: string; purpose?: string; locationKnown?: boolean }
export interface ShelterCard<T> { place: ShelterNearby<T>; status: BedStatus }

const bedStatus = (free: number | null): BedStatus => (free === null ? 'unknown' : free > 0 ? 'space' : 'full');

/**
 * Nearest shelters for a person who needs a bed tonight. Only general-purpose shelters (not de-addiction, children-only,
 * etc.) and only ones with a known location. Shelters with free beds come first; if none, unknown ones; full ones last.
 * freeBeds is an estimate from the last night count DUSIB reported, and may be late: always show asOf.
 */
export function nearestShelterWithSpace<T extends ShelterRec>(
  from: LatLon,
  shelters: readonly T[],
  occupancy?: OccupancyLike | OccupancyByShelter | null,
  n = 3,
  opts: { purposes?: readonly string[] } = {},
): ShelterCard<T>[] {
  const purposes = opts.purposes ?? ['general', 'family', 'women'];
  const pool = shelters.filter((s) => s.locationKnown !== false && (s.purpose === undefined || purposes.includes(s.purpose)));
  const all = nearestShelters(from, pool, occupancy, pool.length).map((p) => ({ place: p, status: bedStatus(p.freeBeds) }));
  const rank = { space: 0, unknown: 1, full: 2 } as const;
  const sorted = all
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank[a.c.status] - rank[b.c.status] || a.c.place.km - b.c.place.km || a.i - b.i)
    .map((x) => x.c);
  return sorted.slice(0, Math.max(0, n));
}

/** "about 2 km" style: straight line, rounded up to something honest. Under 1 km shows metres to the nearest 100. */
export function approxKm(km: number): { value: number; unit: 'm' | 'km' } {
  if (!Number.isFinite(km) || km < 0) return { value: 0, unit: 'm' };
  if (km < 1) return { value: Math.max(100, Math.round(km * 10) * 100), unit: 'm' };
  return { value: Math.round(km * 10) / 10, unit: 'km' };
}
