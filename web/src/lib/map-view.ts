// Pure logic for the Map page: one list of places (shelters, collection points, street spots), the filters, the
// "how many have a known location" count and the navigation targets. No React, no I/O, no network.
// Landmarks and areas only. A sensitive street spot (women and children) is rounded to 2 decimals (about 1 km),
// loses its name and its Navigate link, and is drawn as a wide blurred area.
import type { Shelter } from '@br/core';
import { type BoardNeed, type Cluster, type ClusterKind, type CollectionPoint } from '../types';
import { unitsOf } from './board';
import { navLinks } from './nav';

export type Layer = 'shelter' | 'point' | 'spot';
export const LAYERS: Layer[] = ['shelter', 'point', 'spot'];
export type ShelterKindFilter = 'all' | 'permanent' | 'porta-cabin' | 'tent' | 'other';
export const SHELTER_KINDS: ShelterKindFilter[] = ['all', 'permanent', 'porta-cabin', 'tent', 'other'];

export interface Place {
  id: string;
  layer: Layer;
  /** English name (a place name keeps its own script). Empty for a blurred spot: show `areaOnly` text instead. */
  name: string;
  nameHi?: string;
  district: string;
  /** Drawn position. For a blurred spot this is already rounded. Null when the location is not published. */
  lat: number | null;
  lon: number | null;
  located: boolean;
  /** True for a sensitive spot: area only, no name, no Navigate. */
  areaOnly: boolean;
  /** Open units still missing here tonight (0 when none or unknown). */
  unmet: number;
  /** First open need at this place, for the link to the Needs page. */
  needId?: string;
  shelterKind?: Shelter['kind'];
  purpose?: Shelter['purpose'];
  capacity?: number;
  agency?: string;
  lastReported?: string;
  spotKind?: ClusterKind;
  approxPeople?: number;
  /** Demo or simulated (collection points and street spots are demo data until real ones are entered). */
  simulated: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Unmet units and the first open need id per spot. */
export function unmetBySpot(needs: BoardNeed[]): Map<string, { unmet: number; needId: string }> {
  const m = new Map<string, { unmet: number; needId: string }>();
  for (const n of needs) {
    if (n.status !== 'open') continue;
    const u = unitsOf(n.remaining);
    if (u <= 0) continue;
    const cur = m.get(n.shelterId);
    m.set(n.shelterId, { unmet: (cur?.unmet ?? 0) + u, needId: cur?.needId ?? n.id });
  }
  return m;
}

export function buildPlaces(a: {
  shelters: Shelter[]; points: CollectionPoint[]; clusters: Cluster[]; needs: BoardNeed[];
  districtOfPoint: (id: string) => string; districtOfSpot: (id: string) => string;
}): Place[] {
  const need = unmetBySpot(a.needs);
  const out: Place[] = [];
  for (const s of a.shelters) {
    const located = s.locationKnown && s.lat !== null && s.lon !== null;
    out.push({
      id: s.id, layer: 'shelter', name: s.name, district: s.district || 'Unknown', lat: located ? s.lat : null, lon: located ? s.lon : null, located,
      areaOnly: false, unmet: need.get(s.id)?.unmet ?? 0, needId: need.get(s.id)?.needId, shelterKind: s.kind, purpose: s.purpose, capacity: s.capacity,
      agency: s.agency, lastReported: s.lastReported, simulated: false,
    });
  }
  for (const p of a.points) {
    out.push({
      id: p.id, layer: 'point', name: p.name.replace(/^Demo collection point:\s*/, ''), district: a.districtOfPoint(p.id) || 'Unknown',
      lat: p.lat, lon: p.lon, located: true, areaOnly: false, unmet: 0, simulated: true,
    });
  }
  for (const c of a.clusters) {
    const sens = !!c.sensitive;
    out.push({
      id: c.id, layer: 'spot', name: sens ? '' : c.name, nameHi: sens ? undefined : c.nameHi, district: a.districtOfSpot(c.id) || 'Unknown',
      lat: sens ? r2(c.lat) : c.lat, lon: sens ? r2(c.lon) : c.lon, located: true, areaOnly: sens, unmet: need.get(c.id)?.unmet ?? 0, needId: need.get(c.id)?.needId,
      spotKind: c.kind ?? 'street', approxPeople: c.approxPeople, simulated: true,
    });
  }
  return out;
}

export interface PlaceFilter { layers: ReadonlySet<Layer>; kind: ShelterKindFilter; district: string; q: string }
export const ALL_LAYERS: ReadonlySet<Layer> = new Set(LAYERS);

export function filterPlaces(places: Place[], f: PlaceFilter): Place[] {
  const q = f.q.trim().toLowerCase();
  return places.filter((p) => {
    if (!f.layers.has(p.layer)) return false;
    if (f.kind !== 'all' && p.layer === 'shelter' && (p.shelterKind ?? 'other') !== f.kind) return false;
    if (f.district && p.district !== f.district) return false;
    if (q && !(`${p.name} ${p.nameHi ?? ''} ${p.agency ?? ''}`.toLowerCase().includes(q))) return false;
    return true;
  });
}

/** Places with open needs first (most missing first), then located before not, then by name. Stable and total. */
export function sortPlaces(places: Place[]): Place[] {
  const layerRank: Record<Layer, number> = { shelter: 0, spot: 1, point: 2 };
  return [...places].sort((a, b) =>
    b.unmet - a.unmet || Number(b.located) - Number(a.located) || layerRank[a.layer] - layerRank[b.layer] || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/** The honest count: shelters with a published position against all shelters. */
export function locationSummary(shelters: { locationKnown: boolean; lat: number | null; lon: number | null }[]): { known: number; total: number; unknown: number } {
  const known = shelters.filter((s) => s.locationKnown && s.lat !== null && s.lon !== null).length;
  return { known, total: shelters.length, unknown: shelters.length - known };
}

/** The latest occupancy report date in the data, or null. Never guessed. */
export function latestReport(shelters: { lastReported?: string }[]): string | null {
  const ds = shelters.map((s) => s.lastReported).filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return ds.length ? ds[ds.length - 1]! : null;
}

/** Navigate links for a place, or null when it must not have any (not located, or a blurred spot). */
export function placeNav(p: Place): { google: string; apple: string; geo: string } | null {
  if (!p.located || p.areaOnly || p.lat === null || p.lon === null) return null;
  return navLinks({ lat: p.lat, lng: p.lon }, p.name);
}

/** Marker radius in px: bigger for more missing, never below 5. */
export function markerRadius(unmet: number): number {
  return unmet <= 0 ? 5 : Math.min(16, 8 + unmet / 8);
}

export type NeedBand = 'high' | 'some' | 'none';
export const needBand = (unmet: number): NeedBand => (unmet >= 30 ? 'high' : unmet > 0 ? 'some' : 'none');

