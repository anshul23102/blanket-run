import type { Cluster } from './types.js';

/** Two decimals of a degree is about 1.1 km: a neighbourhood, not a doorway. */
export const blurCoord = (deg: number): number => Math.round(deg * 100) / 100;

/**
 * Women/children clusters (`sensitive`) show only a neighbourhood to anyone but a coordinator.
 * The landmark name and the head count are unchanged.
 */
export function blurCluster<T extends Pick<Cluster, 'lat' | 'lon' | 'sensitive'>>(c: T, isCoordinator: boolean): T {
  if (isCoordinator || !c.sensitive) return c;
  return { ...c, lat: blurCoord(c.lat), lon: blurCoord(c.lon) };
}

export const redactClusters = <T extends Pick<Cluster, 'lat' | 'lon' | 'sensitive'>>(list: T[], isCoordinator: boolean): T[] =>
  list.map((c) => blurCluster(c, isCoordinator));
