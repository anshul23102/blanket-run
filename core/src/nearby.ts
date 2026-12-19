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
