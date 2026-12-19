// Cluster helpers: kind, the blurred pin for sensitive clusters, and the sighting rules.
// Sightings are a time and a kind, nothing else: no names, no photos, no description.
import type { ClusterKind, Role, Sighting } from '../types';

const KINDS: ClusterKind[] = ['street', 'hospital', 'station', 'market'];
export const clusterKind = (c: { kind?: ClusterKind }): ClusterKind => (c.kind && KINDS.includes(c.kind) ? c.kind : 'street');

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The pin to draw. A sensitive (women/children) cluster is rounded to 2 decimals (about 1 km) for everyone but a
 * coordinator. The server already sends rounded coordinates to non-coordinators; this keeps the client honest even
 * if an exact one slips through (for example the bundled demo data).
 */
export function displayPoint(p: { lat: number; lon: number }, sensitive: boolean | undefined, role: Role | 'public'): { lat: number; lon: number; blurred: boolean } {
  if (sensitive && role !== 'coordinator') return { lat: r2(p.lat), lon: r2(p.lon), blurred: true };
  return { lat: p.lat, lon: p.lon, blurred: false };
}

/** Hospital clusters first, the rest keep their order. */
export function hospitalFirst<T extends { kind?: ClusterKind }>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(clusterKind(b) === 'hospital') - Number(clusterKind(a) === 'hospital'));
}

export const SIGHTING_FADE_MS = 24 * 3600_000;

export function recentSightings(list: Sighting[] | undefined, now = Date.now()): Sighting[] {
  return (list ?? []).filter((s) => now - Date.parse(s.at) < SIGHTING_FADE_MS && Date.parse(s.at) <= now + 60_000);
}

/** What a volunteer may see: only "reported moved/cleared at HH:MM". An eviction report is flattened to "moved". */
export function volunteerSighting(list: Sighting[] | undefined, clusterId: string, now = Date.now()): { kind: 'moved' | 'cleared'; at: string } | null {
  const s = recentSightings(list, now).filter((x) => x.clusterId === clusterId).sort((a, b) => b.at.localeCompare(a.at))[0];
  return s ? { kind: s.kind === 'cleared' ? 'cleared' : 'moved', at: s.at } : null;
}

/** Coordinators see each report with its real kind and time, newest first. */
export function coordinatorSightings(list: Sighting[] | undefined, clusterId: string, now = Date.now()): Sighting[] {
  return recentSightings(list, now).filter((x) => x.clusterId === clusterId).sort((a, b) => b.at.localeCompare(a.at));
}
