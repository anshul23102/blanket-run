import { describe, expect, it } from 'vitest';
import {
  dataQualityParts, districtGaps, fmtRatio, holdsExpiringSoon, nightStrip, normalizeBoard, normalizeOutcomes, recordSample, unmetUnits,
} from '../src/lib/board';
import type { BoardNeed, Claim, Stock } from '../src/types';

const need = (id: string, shelterId: string, remaining: Record<string, number>, status: 'open' | 'closed' = 'open'): BoardNeed => ({
  id, shelterId, remaining, requested: remaining, flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: 10, status, version: 1, createdAt: '2026-12-19T15:00:00Z', source: 'app',
});

describe('normalizeOutcomes', () => {
  it('reads the real API block', () => {
    const o = normalizeOutcomes({ clustersCoveredBefore11: 7, clustersTotal: 12, needsMetWithin24h: { met: 18, total: 22 }, coldWaveNight: true });
    expect(o).toEqual({ clustersCoveredBefore11: 7, clustersTotal: 12, needsMetWithin24h: { met: 18, total: 22 }, coldWaveNight: true });
  });
  it('stays tolerant of the old `metrics` names (clustersCoveredBefore11pm)', () => {
    const o = normalizeOutcomes({ clustersCoveredBefore11pm: 3, clustersCoveredTonight: 5, clustersTotal: 10, needsMetWithin24h: { met: 1, total: 4 }, coldWaveNight: false });
    expect(o?.clustersCoveredBefore11).toBe(3);
    expect(o?.needsMetWithin24h).toEqual({ met: 1, total: 4 });
  });
  it('stays tolerant of the old web names', () => {
    const o = normalizeOutcomes({ clustersCoveredBefore11: 2, clustersTotal: 9, requestsMet24h: 5, requestsTotal: 8, coldWave: true });
    expect(o?.needsMetWithin24h).toEqual({ met: 5, total: 8 });
    expect(o?.coldWaveNight).toBe(true);
  });
  it('a missing number is null (unknown), never 0', () => {
    const o = normalizeOutcomes({ clustersTotal: 12, needsMetWithin24h: {} });
    expect(o?.clustersCoveredBefore11).toBeNull();
    expect(o?.needsMetWithin24h).toEqual({ met: null, total: null });
  });
  it('returns null for nothing', () => {
    expect(normalizeOutcomes(undefined)).toBeNull();
    expect(normalizeOutcomes('x')).toBeNull();
  });
});

describe('normalizeBoard', () => {
  it('takes `outcomes`, or falls back to `metrics`', () => {
    const base = { night: {}, needs: [], stock: [], runs: [], activeClaims: [] };
    expect(normalizeBoard({ ...base, outcomes: { clustersTotal: 3, clustersCoveredBefore11: 1, needsMetWithin24h: { met: 0, total: 2 }, coldWaveNight: false } }).outcomes?.clustersTotal).toBe(3);
    expect(normalizeBoard({ ...base, metrics: { clustersTotal: 4, clustersCoveredBefore11pm: 2, needsMetWithin24h: { met: 1, total: 2 }, coldWaveNight: true } }).outcomes?.clustersTotal).toBe(4);
  });
  it('defaults the lists so an older API does not crash the board', () => {
    const b = normalizeBoard({ night: {} });
    expect(b.needs).toEqual([]);
    expect(b.activeClaims).toEqual([]);
    expect(b.dataQuality).toBeUndefined();
  });
});

describe('fmtRatio', () => {
  it('shows a ratio, and "unknown" when either side is unknown', () => {
    expect(fmtRatio(7, 12)).toBe('7/12');
    expect(fmtRatio(0, 12)).toBe('0/12');
    expect(fmtRatio(null, 12)).toBe('unknown');
    expect(fmtRatio(3, null)).toBe('unknown');
    expect(fmtRatio(0, 0)).toBe('unknown');
  });
});

describe('dataQualityParts', () => {
  it('known report', () => {
    expect(dataQualityParts({ officialAsOf: '2026-12-18T10:01:00+05:30', shelterReporting: { reporting: 284, total: 383 } })).toEqual({
      reporting: 284, total: 383, asOf: '2026-12-18T10:01:00+05:30', missing: 99,
    });
  });
  it('unknown stays unknown, not 0', () => {
    expect(dataQualityParts({ officialAsOf: null, shelterReporting: null })).toEqual({ reporting: null, total: null, asOf: null, missing: null });
    expect(dataQualityParts(undefined)).toEqual({ reporting: null, total: null, asOf: null, missing: null });
  });
});

describe('unmetUnits and holds', () => {
  it('sums only open needs', () => {
    expect(unmetUnits([need('a', 'S1', { blanket: 10, socks: 5 }), need('b', 'S2', { blanket: 7 }, 'closed')])).toBe(15);
  });
  it('counts held claims that lapse within 10 minutes', () => {
    const now = Date.parse('2026-12-19T16:00:00Z');
    const c = (status: Claim['status'], mins: number): Claim => ({ id: String(mins) + status, volunteerId: 'v', pointId: 'P1', needId: 'a', item: 'blanket', qty: 1, status, createdAt: '', expiresAt: new Date(now + mins * 60_000).toISOString() });
    expect(holdsExpiringSoon([c('held', 5), c('held', 25), c('picked', 3), c('held', -1)], now)).toBe(1);
  });
});

describe('districtGaps', () => {
  const district: Record<string, string> = { S1: 'Central', S2: 'Central', S3: 'South', K1: 'Street clusters' };
  const needs = [need('a', 'S1', { blanket: 30 }), need('b', 'S2', { blanket: 20, socks: 10 }), need('c', 'S3', { blanket: 10 }), need('d', 'K1', { blanket: 44 })];
  const stock: Stock[] = [{ pointId: 'P1', available: { blanket: 40 }, version: 1 }, { pointId: 'P2', available: { blanket: 100, socks: 5 }, version: 1 }];
  const pointDistrict: Record<string, string> = { P1: 'Central', P2: 'South' };
  const claims: Claim[] = [{ id: 'x', volunteerId: 'v', pointId: 'P1', needId: 'a', item: 'blanket', qty: 5, status: 'held', createdAt: '', expiresAt: '' }];
  const rows = districtGaps({ needs, stock, claims, districtOfSpot: (id) => district[id] ?? '', districtOfPoint: (id) => pointDistrict[id] ?? '' });

  it('sorts by the biggest gap first and computes unmet minus stock', () => {
    expect(rows.map((r) => r.district)).toEqual(['Street clusters', 'Central', 'South']);
    const central = rows.find((r) => r.district === 'Central')!;
    expect(central).toMatchObject({ unmet: 60, stock: 40, gap: 20, shelters: 2, claims: 1 });
    expect(rows.find((r) => r.district === 'South')).toMatchObject({ unmet: 10, stock: 105, gap: 0 });
  });
  it('a district with unknown name is grouped as "unknown"', () => {
    const r = districtGaps({ needs: [need('z', 'S9', { blanket: 3 })], stock: [], claims: [], districtOfSpot: () => '', districtOfPoint: () => '' });
    expect(r[0]!.district).toBe('unknown');
  });
});

describe('night strip', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 19, h, m);
  it('records the first reading in the 9 PM and 11 PM windows and never overwrites it', () => {
    let s = recordSample(null, at(21, 5), 140);
    expect(s).toMatchObject({ nine: 140, eleven: null });
    s = recordSample(s, at(21, 40), 120);
    expect(s.nine).toBe(140);
    s = recordSample(s, at(23, 10), 90);
    expect(s).toMatchObject({ nine: 140, eleven: 90 });
  });
  it('ignores readings outside the windows', () => {
    expect(recordSample(null, at(19, 0), 50)).toMatchObject({ nine: null, eleven: null });
  });
  it('after midnight still belongs to the same night', () => {
    const s = recordSample(null, at(21, 30), 100);
    const next = recordSample(s, new Date(2026, 11, 20, 0, 20), 70);
    expect(next.night).toBe(s.night);
  });
  it('server snapshots win; otherwise the local sample; otherwise unknown (null)', () => {
    expect(nightStrip({ nine: 420, eleven: 260 }, null, 140)).toEqual({ nine: 420, eleven: 260, now: 140 });
    expect(nightStrip(undefined, { night: 'x', nine: 400, eleven: null }, 140)).toEqual({ nine: 400, eleven: null, now: 140 });
    expect(nightStrip(undefined, null, 140)).toEqual({ nine: null, eleven: null, now: 140 });
  });
});
