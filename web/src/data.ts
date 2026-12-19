import sheltersJson from '../../data/shelters.json';
import pointsJson from '../../data/collection-points.json';
import clustersJson from '../../data/clusters.json';
import type { Cluster, ClusterKind, CollectionPoint, Shelter, SpotKind } from './types';

export const SHELTERS = sheltersJson as Shelter[];
export const POINTS = pointsJson as CollectionPoint[];

/**
 * Demo street clusters (design 9b), shared with the replay in data/clusters.json.
 * Landmark + approximate head count only; labelled "Demo cluster" in the UI.
 */
const CLUSTER_HI: Record<string, string> = {
  K01: 'एम्स सबवे (अरबिंदो मार्ग)',
  K02: 'सफ़दरजंग अस्पताल गेट (रिंग रोड)',
  K03: 'जामा मस्जिद की सीढ़ियाँ',
  K04: 'कश्मीरी गेट ISBT',
  K05: 'निज़ामुद्दीन दरगाह की गली',
  K06: 'सराय काले खाँ फ़्लाईओवर',
  K07: 'नई दिल्ली स्टेशन, पहाड़गंज साइड',
  K08: 'यमुना पुश्ता',
  K09: 'हनुमान मंदिर, कनॉट प्लेस',
  K10: 'पुरानी दिल्ली रेलवे स्टेशन',
};
/**
 * Kind and sensitivity for the demo clusters until data/clusters.json carries them (the server's Cluster has
 * `kind` and `sensitive`; a value in the JSON wins over this table). AIIMS and Safdarjung are hospital subways.
 * Jama Masjid (women's and family shelters) and Safdarjung (families of patients) are the women/children clusters.
 */
const CLUSTER_META: Record<string, { kind?: ClusterKind; sensitive?: boolean }> = {
  K01: { kind: 'hospital' },
  K02: { kind: 'hospital', sensitive: true },
  K03: { sensitive: true },
  K04: { kind: 'station' },
  K07: { kind: 'station' },
  K10: { kind: 'station' },
};
export const CLUSTERS: Cluster[] = (clustersJson as (Omit<Cluster, 'nameHi'>)[]).map((c) => ({
  id: c.id, name: c.name, nameHi: CLUSTER_HI[c.id] ?? c.name, lat: c.lat, lon: c.lon, approxPeople: c.approxPeople,
  kind: c.kind ?? CLUSTER_META[c.id]?.kind ?? 'street',
  sensitive: c.sensitive ?? CLUSTER_META[c.id]?.sensitive ?? false,
}));

const shelterById = new Map(SHELTERS.map((s) => [s.id, s]));
const clusterById = new Map(CLUSTERS.map((c) => [c.id, c]));
const pointById = new Map(POINTS.map((p) => [p.id, p]));

/** Clusters as shelter-shaped records so core's rankRuns can route to them unchanged. */
export function clusterAsShelter(c: Cluster): Shelter {
  return { id: c.id, name: c.name, district: 'Street cluster', purpose: 'other', capacity: c.approxPeople, lat: c.lat, lon: c.lon, locationKnown: true };
}

export const SPOTS = new Map<string, Shelter>([...SHELTERS.map((s) => [s.id, s] as const), ...CLUSTERS.map((c) => [c.id, clusterAsShelter(c)] as const)]);

export interface SpotInfo {
  id: string;
  kind: SpotKind;
  name: string;
  nameHi?: string;
  district: string;
  lat: number | null;
  lon: number | null;
  locationKnown: boolean;
  approxPeople?: number;
  capacity?: number;
  purpose?: Shelter['purpose'];
  clusterKind?: ClusterKind;
  sensitive?: boolean;
}

export function spot(id: string): SpotInfo {
  const c = clusterById.get(id);
  if (c) return { id, kind: 'cluster', name: c.name, nameHi: c.nameHi, district: 'Street cluster', lat: c.lat, lon: c.lon, locationKnown: true, approxPeople: c.approxPeople, clusterKind: c.kind ?? 'street', sensitive: !!c.sensitive };
  const s = shelterById.get(id);
  if (s) return { id, kind: 'shelter', name: s.name, district: s.district, lat: s.lat, lon: s.lon, locationKnown: s.locationKnown, capacity: s.capacity, purpose: s.purpose };
  return { id, kind: 'shelter', name: id, district: '', lat: null, lon: null, locationKnown: false };
}

/** "Demo collection point: Gurudwara Bangla Sahib" → "Gurudwara Bangla Sahib" (the demo label is shown separately). */
export function pointName(id: string): string {
  const p = pointById.get(id);
  return p ? p.name.replace(/^Demo collection point:\s*/, '') : id;
}

export function pointOf(id: string): CollectionPoint | undefined {
  return pointById.get(id);
}

/**
 * Short anonymous code for a shelter's token card, e.g. S002 → "BR-4K7".
 * Deterministic, no personal data; 3 chars of an unambiguous alphabet.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function tokenCode(shelterId: string): string {
  let h = 2166136261;
  for (const ch of shelterId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  let s = '';
  for (let i = 0; i < 3; i++) {
    s += ALPHABET[h % ALPHABET.length];
    h = Math.floor(h / ALPHABET.length);
  }
  return `BR-${s}`;
}

export function shelterByToken(code: string): Shelter | undefined {
  const norm = code.trim().toUpperCase();
  return SHELTERS.find((s) => tokenCode(s.id) === norm);
}

/**
 * DUSIB's last reported occupancy. There is no live feed yet, so these are
 * demo values derived from capacity and labelled "Demo" wherever shown.
 */
export function officialOccupancy(shelterId: string): { count: number; reported: string } | null {
  const s = shelterById.get(shelterId);
  if (!s) return null;
  let h = 7;
  for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return { count: Math.max(10, Math.round(s.capacity * (0.8 + (h % 40) / 100))), reported: '2026-12-18' };
}

/**
 * The district a collection point sits in: the district of the nearest shelter with a known location.
 * Points carry no district of their own, so the board labels this "(nearest shelter)".
 */
const districtOfPointCache = new Map<string, string>();
export function districtOfPoint(pointId: string): string {
  const hit = districtOfPointCache.get(pointId);
  if (hit !== undefined) return hit;
  const p = pointById.get(pointId);
  const d = p ? nearestShelterDistrict(p.lat, p.lon) : '';
  districtOfPointCache.set(pointId, d);
  return d;
}

/** District of the nearest shelter with a known location, to a point. Used for points and street clusters, which have none of their own. */
function nearestShelterDistrict(lat: number, lon: number): string {
  let best = '';
  let bestD = Infinity;
  for (const s of SHELTERS) {
    if (!s.locationKnown || s.lat === null || s.lon === null || !s.district) continue;
    const d = (s.lat - lat) ** 2 + (s.lon - lon) ** 2;
    if (d < bestD) { bestD = d; best = s.district; }
  }
  return best;
}

/** District of a need's spot: a shelter's DUSIB district; a street cluster takes the district of the nearest shelter. */
export function districtOfSpot(spotId: string): string {
  const c = clusterById.get(spotId);
  if (c) return nearestShelterDistrict(c.lat, c.lon);
  return spot(spotId).district;
}
