import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { CollectionPoint, Counts, ItemType, Shelter } from '../core/src/types.js';
import type { Cluster, ReplayEvent } from './types-extra.js';
import { buildReplay, NIGHT_2026_01_15, REPLAY_WINDOW_S } from './build-replay.js';
import { buildSeed } from './seed.js';

const load = <T>(rel: string): T => JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')) as T;
const shelters = load<Shelter[]>('../data/shelters.json');
const points = load<CollectionPoint[]>('../data/collection-points.json');
const clusters = load<Cluster[]>('../data/clusters.json');

const SEEDS = [1, 2, 3, 7, 42, 15012026, 99991];
const run = (seed: number) => buildReplay(shelters, clusters, NIGHT_2026_01_15, seed, points);
const ofType = <K extends ReplayEvent['type']>(events: ReplayEvent[], type: K) =>
  events.filter((e): e is Extract<ReplayEvent, { type: K }> => e.type === type);

describe('demo clusters', () => {
  it('has ~10 labelled demo clusters in Delhi, counts only', () => {
    expect(clusters.length).toBeGreaterThanOrEqual(10);
    for (const c of clusters) {
      expect(c.label).toBe('Demo cluster');
      expect(c.lat).toBeGreaterThan(28.4);
      expect(c.lat).toBeLessThan(28.9);
      expect(c.lon).toBeGreaterThan(76.8);
      expect(c.lon).toBeLessThan(77.4);
      expect(Number.isInteger(c.approxPeople)).toBe(true);
      expect(Object.keys(c).filter((k) => k !== 'kind' && k !== 'sensitive').sort()).toEqual(['approxPeople', 'id', 'label', 'lat', 'lon', 'name']);
    }
  });
});

describe('buildReplay', () => {
  it('uses the real 15 Jan 2026 night: IMD Safdarjung 2.9 C, cold wave', () => {
    expect(NIGHT_2026_01_15).toMatchObject({ date: '2026-01-15', minTempC: 2.9, level: 'cold_wave' });
  });

  it('is deterministic: the same seed gives an identical event list', () => {
    expect(run(42)).toEqual(run(42));
    expect(JSON.stringify(run(15012026))).toBe(JSON.stringify(run(15012026)));
  });

  it('different seeds give different nights', () => {
    expect(JSON.stringify(run(1))).not.toBe(JSON.stringify(run(2)));
  });

  for (const seed of SEEDS) {
    describe(`seed ${seed}`, () => {
      const events = run(seed);

      it('is sorted by t and stays inside the 21:00-02:00 window', () => {
        for (let i = 1; i < events.length; i++) expect(events[i].t).toBeGreaterThanOrEqual(events[i - 1].t);
        for (const e of events) {
          expect(e.t).toBeGreaterThanOrEqual(0);
          expect(e.t).toBeLessThanOrEqual(REPLAY_WINDOW_S);
        }
      });

      it('never claims beyond stock (stock simulated as events play)', () => {
        const stock = new Map<string, Counts>();
        let claims = 0;
        for (const e of events) {
          if (e.type === 'stock') stock.set(e.payload.pointId, { ...e.payload.available });
          if (e.type === 'claim') {
            const s = stock.get(e.payload.pointId);
            expect(s, `claim ${e.payload.claimId} before any stock at ${e.payload.pointId}`).toBeDefined();
            const have = s![e.payload.item as ItemType] ?? 0;
            expect(e.payload.qty).toBeGreaterThan(0);
            expect(e.payload.qty).toBeLessThanOrEqual(have);
            s![e.payload.item as ItemType] = have - e.payload.qty;
            claims++;
          }
        }
        expect(claims).toBeGreaterThan(5);
      });

      it('never claims beyond a need and only against real shelters', () => {
        const ids = new Set(shelters.map((s) => s.id));
        const remaining = new Map<string, Counts>();
        for (const e of events) {
          if (e.type === 'need') {
            expect(ids.has(e.payload.shelterId)).toBe(true);
            remaining.set(e.payload.needId, { ...e.payload.requested });
          }
          if (e.type === 'claim' && e.payload.needId) {
            const r = remaining.get(e.payload.needId)!;
            expect(r).toBeDefined();
            expect(e.payload.qty).toBeLessThanOrEqual(r[e.payload.item as ItemType] ?? 0);
            r[e.payload.item as ItemType] = (r[e.payload.item as ItemType] ?? 0) - e.payload.qty;
          }
        }
      });

      it('has at least one need reduction that causes a redirect', () => {
        const reduces = ofType(events, 'reduce');
        const redirects = ofType(events, 'redirect');
        expect(reduces.length).toBeGreaterThanOrEqual(1);
        expect(redirects.length).toBeGreaterThanOrEqual(1);
        const r = redirects[0];
        expect(reduces.some((x) => x.payload.needId === r.payload.fromNeedId && x.t <= r.t)).toBe(true);
      });

      it('covers at least two clusters, at least one in quiet mode (asleep)', () => {
        const covers = ofType(events, 'cover');
        expect(new Set(covers.map((c) => c.payload.clusterId)).size).toBeGreaterThanOrEqual(2);
        expect(covers.some((c) => c.payload.mode === 'asleep' && c.payload.woke === false)).toBe(true);
      });

      it('has one "already covered" warning for a spot covered earlier tonight', () => {
        const warnings = ofType(events, 'warning');
        expect(warnings).toHaveLength(1);
        const w = warnings[0];
        expect(w.payload.kind).toBe('already_covered');
        expect(w.payload.distanceM).toBeLessThanOrEqual(200);
        expect(ofType(events, 'cover').some((c) => c.payload.clusterId === w.payload.coveredClusterId && c.t <= w.t)).toBe(true);
      });

      it('every claim is picked and delivered (or redirected, then delivered)', () => {
        const claimIds = ofType(events, 'claim').map((e) => e.payload.claimId);
        const picked = new Set(ofType(events, 'picked').map((e) => e.payload.claimId));
        const delivered = new Set(ofType(events, 'delivered').map((e) => e.payload.claimId));
        for (const id of claimIds) {
          expect(picked.has(id)).toBe(true);
          expect(delivered.has(id)).toBe(true);
        }
      });
    });
  }

  it('carries no personal data', () => {
    const text = JSON.stringify(run(42));
    expect(text).not.toMatch(/phone|mobile|caretaker|aadhaar/i);
  });
});

describe('buildSeed', () => {
  it('produces 6 stocked points, 15 open needs on real located shelters, and the clusters', () => {
    const s = buildSeed(shelters, points, clusters, 15012026);
    expect(s.shelters).toHaveLength(shelters.length);
    expect(s.stock).toHaveLength(6);
    for (const st of s.stock) expect(Object.values(st.counts).reduce((a, b) => a + (b ?? 0), 0)).toBeGreaterThan(0);
    expect(s.needs).toHaveLength(15);
    const byId = new Map(shelters.map((x) => [x.id, x]));
    for (const n of s.needs) expect(byId.get(n.shelterId)?.locationKnown).toBe(true);
    expect(s.clusters).toHaveLength(clusters.length);
  });
});
