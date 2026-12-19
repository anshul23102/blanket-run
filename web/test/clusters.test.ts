import { describe, expect, it } from 'vitest';
import { clusterKind, coordinatorSightings, displayPoint, hospitalFirst, recentSightings, volunteerSighting } from '../src/lib/clusters';
import type { Sighting } from '../src/types';

describe('sensitive clusters are blurred for everyone but coordinators', () => {
  const p = { lat: 28.650749, lon: 77.233398 };
  it('rounds to 2 decimals for a volunteer, a shelter and the public', () => {
    for (const role of ['volunteer', 'shelter', 'point', 'public'] as const) {
      expect(displayPoint(p, true, role)).toEqual({ lat: 28.65, lon: 77.23, blurred: true });
    }
  });
  it('a coordinator sees the exact pin', () => {
    expect(displayPoint(p, true, 'coordinator')).toEqual({ ...p, blurred: false });
  });
  it('a non-sensitive cluster is exact for everyone', () => {
    expect(displayPoint(p, false, 'volunteer')).toEqual({ ...p, blurred: false });
    expect(displayPoint(p, undefined, 'volunteer')).toEqual({ ...p, blurred: false });
  });
});

describe('cluster kind', () => {
  it('defaults to street and keeps the four kinds', () => {
    expect(clusterKind({})).toBe('street');
    expect(clusterKind({ kind: 'hospital' })).toBe('hospital');
    expect(clusterKind({ kind: 'market' })).toBe('market');
    expect(clusterKind({ kind: 'bogus' as never })).toBe('street');
  });
  it('hospital clusters sort ahead of equal-priority others, stable otherwise', () => {
    const list = [{ id: 'a', kind: 'street' as const }, { id: 'b', kind: 'hospital' as const }, { id: 'c', kind: 'station' as const }];
    expect(hospitalFirst(list).map((x) => x.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('sightings', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 19, h, m).toISOString();
  const now = new Date(2026, 11, 19, 23, 30).getTime();
  const list: Sighting[] = [
    { clusterId: 'K1', kind: 'eviction', at: at(22, 10) },
    { clusterId: 'K1', kind: 'cleared', at: at(23, 0) },
    { clusterId: 'K2', kind: 'moved', at: at(21, 0) },
    { clusterId: 'K3', kind: 'moved', at: new Date(2026, 11, 17, 21).toISOString() },
  ];
  it('drops sightings older than 24 h (they fade)', () => {
    expect(recentSightings(list, now).map((s) => s.clusterId)).toEqual(['K1', 'K1', 'K2']);
  });
  it('a volunteer gets the latest moved/cleared only, and eviction is shown as "moved" with no detail', () => {
    expect(volunteerSighting(list, 'K1', now)).toEqual({ kind: 'cleared', at: at(23, 0) });
    expect(volunteerSighting([list[0]!], 'K1', now)).toEqual({ kind: 'moved', at: at(22, 10) });
    expect(volunteerSighting(list, 'K9', now)).toBeNull();
    expect(volunteerSighting(undefined, 'K1', now)).toBeNull();
  });
  it('a coordinator gets every recent sighting of that cluster, newest first, with its real kind', () => {
    expect(coordinatorSightings(list, 'K1', now).map((s) => s.kind)).toEqual(['cleared', 'eviction']);
  });
});
