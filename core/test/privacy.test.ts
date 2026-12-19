import { describe, it, expect } from 'vitest';
import { blurCluster, blurCoord, redactClusters } from '../src/privacy.js';
import type { Cluster } from '../src/types.js';

const base: Cluster = { id: 'K1', landmark: 'Hanuman Mandir', lat: 28.629234, lon: 77.213561, approxCount: 12, simulated: true };

describe('blurCoord', () => {
  it('rounds to 2 decimals (about 1 km)', () => {
    expect(blurCoord(28.629234)).toBe(28.63);
    expect(blurCoord(77.213561)).toBe(77.21);
  });
});

describe('blurCluster', () => {
  it('leaves normal clusters exact for everybody', () => {
    expect(blurCluster(base, false)).toEqual(base);
    expect(blurCluster(base, true)).toEqual(base);
  });
  it('blurs a sensitive cluster for non-coordinators and keeps the name', () => {
    const s = { ...base, sensitive: true };
    const out = blurCluster(s, false);
    expect(out.lat).toBe(28.63);
    expect(out.lon).toBe(77.21);
    expect(out.landmark).toBe('Hanuman Mandir');
    expect(out.approxCount).toBe(12);
  });
  it('gives coordinators the exact point of a sensitive cluster', () => {
    const s = { ...base, sensitive: true };
    expect(blurCluster(s, true)).toEqual(s);
  });
  it('does not mutate the input', () => {
    const s = { ...base, sensitive: true };
    blurCluster(s, false);
    expect(s.lat).toBe(28.629234);
  });
  it('redactClusters maps a list', () => {
    const list = [base, { ...base, id: 'K2', sensitive: true }];
    const out = redactClusters(list, false);
    expect(out[0]!.lat).toBe(base.lat);
    expect(out[1]!.lat).toBe(28.63);
  });
});
