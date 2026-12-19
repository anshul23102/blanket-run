// Wave 2A item 4: the nightly "close the night" job. Pure functions first (summary, district CSV,
// suppression, hash chain), then the orchestration with fake stores.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import type { Shelter } from '../../core/src/types.js';
import type { AuditEvent } from '../src/repo.js';
import {
  GENESIS, canonicalJson, chainEvents, sealNight, verifyChain, nightWindow, windowEvents, summarise,
  districtTable, districtCsv, suppressCell, eventsJsonl, closeNight, type CloseNightDeps, type DailyItem,
} from '../src/close-night.js';
import type { Snapshot } from '../src/snapshot.js';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const shelters: Shelter[] = [
  { id: 'S1', name: 'One', district: 'Central', purpose: 'general', capacity: 100, lat: 1, lon: 1, locationKnown: true },
  { id: 'S2', name: 'Two', district: 'South', purpose: 'general', capacity: 100, lat: 1, lon: 1, locationKnown: true },
];
// Night 2026-12-18 runs 09:00 IST on the 18th (03:30Z) to 09:00 IST on the 19th (03:30Z).
const at = (hhmmIst: string, day = '2026-12-18') => new Date(Date.parse(`${day}T${hhmmIst}:00+05:30`)).toISOString();
const e = (time: string, type: string, extra: Record<string, unknown> = {}, day?: string): AuditEvent => ({ at: at(time, day), type, ...extra });

describe('canonicalJson', () => {
  it('sorts keys at every depth and ignores insertion order', () => {
    expect(canonicalJson({ b: 1, a: { d: [3, { y: 1, x: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[3,{"x":2,"y":1}]},"b":1}');
    expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
  });
  it('drops undefined like JSON does', () => {
    expect(canonicalJson({ a: undefined, b: 1 })).toBe('{"b":1}');
  });
});

describe('nightWindow and windowEvents', () => {
  it('a night is 09:00 IST to 09:00 IST the next day', () => {
    const w = nightWindow('2026-12-18');
    expect(w.start.toISOString()).toBe('2026-12-18T03:30:00.000Z');
    expect(w.end.toISOString()).toBe('2026-12-19T03:30:00.000Z');
  });
  it('keeps events inside [start, end), sorted by time then content', () => {
    const list = [
      e('08:59', 'x', {}, '2026-12-19'), // last event of the window
      e('09:00', 'x', {}, '2026-12-19'), // belongs to the next night
      e('08:59', 'x', {}, '2026-12-18'), // belongs to the previous night
      e('21:00', 'b'), e('21:00', 'a'), e('09:00', 'first'),
    ];
    const out = windowEvents(list, '2026-12-18');
    expect(out.map((x) => x.type)).toEqual(['first', 'a', 'b', 'x']);
    expect(out).toHaveLength(4);
  });
  it('every event belongs to exactly one night', () => {
    const list = Array.from({ length: 96 }, (_, i) => ({ at: new Date(Date.parse('2026-12-17T20:00:00Z') + i * 15 * 60_000).toISOString(), type: 't', i }));
    const total = ['2026-12-17', '2026-12-18', '2026-12-19'].reduce((n, d) => n + windowEvents(list, d).length, 0);
    expect(total).toBe(list.length);
  });
});

describe('hash chain', () => {
  const evs = [e('21:00', 'claimed', { claimId: 'c1', qty: 2 }), e('21:05', 'picked', { claimId: 'c1' }), e('22:00', 'delivered', { claimId: 'c1', qty: 2 })];
  it('matches a hand-computed chain', () => {
    let h = GENESIS;
    for (const x of evs) h = sha(h + canonicalJson(x));
    const root = sha(`2026-12-18|3|${h}`);
    expect(sealNight('2026-12-18', GENESIS, evs)).toEqual({ night: '2026-12-18', prevRoot: GENESIS, root, count: 3 });
    expect(chainEvents(GENESIS, evs)).toBe(h);
  });
  it('is deterministic and independent of key order inside events', () => {
    const a = sealNight('2026-12-18', GENESIS, evs);
    const b = sealNight('2026-12-18', GENESIS, evs.map((x) => Object.fromEntries(Object.entries(x).reverse()) as AuditEvent));
    expect(a.root).toBe(b.root);
  });
  it('changes when an event is edited, removed, added or reordered', () => {
    const base = sealNight('2026-12-18', GENESIS, evs).root;
    expect(sealNight('2026-12-18', GENESIS, [{ ...evs[0]!, qty: 3 }, evs[1]!, evs[2]!]).root).not.toBe(base);
    expect(sealNight('2026-12-18', GENESIS, [evs[0]!, evs[2]!]).root).not.toBe(base);
    expect(sealNight('2026-12-18', GENESIS, [...evs, e('23:00', 'x')]).root).not.toBe(base);
    expect(sealNight('2026-12-18', GENESIS, [evs[1]!, evs[0]!, evs[2]!]).root).not.toBe(base);
  });
  it('depends on the previous root and on the night label', () => {
    const a = sealNight('2026-12-18', GENESIS, evs).root;
    expect(sealNight('2026-12-18', sha('other'), evs).root).not.toBe(a);
    expect(sealNight('2026-12-19', GENESIS, evs).root).not.toBe(a);
  });
  it('an empty night still gets its own root, different from the one before', () => {
    const n1 = sealNight('2026-12-18', GENESIS, []);
    const n2 = sealNight('2026-12-19', n1.root, []);
    expect(n1.root).toMatch(/^[0-9a-f]{64}$/);
    expect(n2.root).not.toBe(n1.root);
    expect(n1.count).toBe(0);
  });
  it('verifyChain accepts an honest chain and pinpoints the first night that was altered', () => {
    const nights = ['2026-12-17', '2026-12-18', '2026-12-19'].map((n, i) => ({ night: n, events: [e('21:00', 'x', { i }, n)] }));
    let prev = GENESIS;
    const sealed = nights.map((n) => { const s = sealNight(n.night, prev, n.events); prev = s.root; return { ...s, events: n.events }; });
    expect(verifyChain(sealed, GENESIS)).toEqual({ ok: true });
    const tampered = structuredClone(sealed);
    tampered[1]!.events[0]!.i = 99;
    expect(verifyChain(tampered, GENESIS)).toEqual({ ok: false, brokenAt: '2026-12-18' });
    const relinked = structuredClone(sealed);
    relinked[2]!.prevRoot = sha('forged');
    expect(verifyChain(relinked, GENESIS)).toEqual({ ok: false, brokenAt: '2026-12-19' });
  });
});

describe('suppressCell and districtCsv', () => {
  it('zero stays 0, 1-4 become <5, the rest round to the nearest 5', () => {
    expect([0, 1, 4, 5, 6, 7, 8, 12, 13, 100, 102, 103].map(suppressCell)).toEqual(['0', '<5', '<5', '5', '5', '5', '10', '10', '15', '100', '100', '105']);
  });
  const events = [
    e('21:00', 'need_created', { needId: 'n1', shelterId: 'S1', counts: { blanket: 20 } }),
    e('21:00', 'need_created', { needId: 'n2', shelterId: 'S2', counts: { blanket: 3 } }),
    e('22:00', 'delivered', { claimId: 'a', needId: 'n1', item: 'blanket', qty: 12, overCommitted: false }),
    e('22:10', 'delivered', { claimId: 'b', needId: 'n1', item: 'socks', qty: 3, overCommitted: false }),
    e('22:20', 'delivered', { claimId: 'c', needId: 'n2', item: 'blanket', qty: 3, overCommitted: false }),
    e('22:30', 'delivered', { claimId: 'd', needId: 'n2', item: 'blanket', qty: 9, overCommitted: true }),
    e('22:40', 'delivered', { claimId: 'e', needId: 'gone', item: 'blanket', qty: 5, overCommitted: false }),
  ];
  it('counts delivered units per district and item, from need_created -> shelter -> district', () => {
    const t = districtTable(events, shelters);
    expect(t.Central).toEqual({ blanket: 12, socks: 3 });
    expect(t.South).toEqual({ blanket: 3 }); // the over-committed 9 do not count
    expect(t.unknown).toEqual({ blanket: 5 }); // a delivery whose need is not in this window is not lost
  });
  it('internal CSV has exact counts, a header and one row per district', () => {
    const csv = districtCsv(districtTable(events, shelters), { open: false });
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('district,blanket,ground_sheet,jacket_adult,jacket_child,socks,cap,shawl,gloves,sleeping_bag,sweater,hot_tea,hot_meal,biscuits,mask,sanitary_pads,soap,child_blanket');
    expect(lines).toContain('Central,12,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0');
    expect(lines).toContain('South,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0');
  });
  it('open CSV suppresses 1-4, rounds to 5 and publishes no totals', () => {
    const csv = districtCsv(districtTable(events, shelters), { open: true });
    const lines = csv.trim().split('\n');
    expect(lines).toContain('Central,10,0,0,0,<5,0,0,0,0,0,0,0,0,0,0,0,0');
    expect(lines).toContain('South,<5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0');
    expect(csv).not.toMatch(/total/i);
    expect(csv).not.toContain('12');
  });
  it('quotes commas and neutralises formula-looking district names', () => {
    const csv = districtCsv({ 'North, East': { blanket: 5 }, '=SUM(A1)': { blanket: 5 } }, { open: false });
    expect(csv).toContain('"North, East"');
    expect(csv).toContain("'=SUM(A1)");
  });
  it('rows come out sorted so the file is stable', () => {
    const csv = districtCsv({ Z: { blanket: 5 }, A: { blanket: 5 } }, { open: false });
    expect(csv.trim().split('\n').slice(1).map((l) => l[0])).toEqual(['A', 'Z']);
  });
});

describe('summarise', () => {
  const evs = [
    e('10:00', 'stock_set', { pointId: 'P1', before: {}, after: { blanket: 50 } }),
    e('20:00', 'need_created', { needId: 'n1', shelterId: 'S1', counts: { blanket: 10 } }),
    e('20:00', 'need_created', { needId: 'n2', shelterId: 'S2', counts: { blanket: 10 } }),
    e('20:10', 'claimed', { claimId: 'a', needId: 'n1', item: 'blanket', qty: 10, pointId: 'P1' }),
    e('20:20', 'picked', { claimId: 'a' }),
    e('20:50', 'delivered', { claimId: 'a', needId: 'n1', item: 'blanket', qty: 10, overCommitted: false }),
    e('21:00', 'claimed', { claimId: 'b', needId: 'n2', item: 'blanket', qty: 4, pointId: 'P1' }),
    e('21:45', 'expired', { claimId: 'b', needId: 'n2', item: 'blanket', qty: 4 }),
    e('22:00', 'claimed', { claimId: 'c', needId: 'n2', item: 'blanket', qty: 6, pointId: 'P1' }),
    e('22:30', 'redirected', { claimId: 'c', fromNeedId: 'n2', toNeedId: 'n1', item: 'blanket', qty: 6 }),
    e('22:40', 'delivered', { claimId: 'c', needId: 'n2', item: 'blanket', qty: 6, overCommitted: true }),
    e('21:30', 'coverage', { clusterId: 'K1', coverageId: 'x1', items: { blanket: 5, socks: 2 }, asleep: 8, wokeForTheft: false }),
    e('23:30', 'coverage', { clusterId: 'K2', coverageId: 'x2', items: { blanket: 3 }, asleep: 4, wokeForTheft: true }),
    e('23:40', 'coverage', { clusterId: 'K1', coverageId: 'x3', items: { blanket: 1 }, asleep: 2, wokeForTheft: false }),
    e('21:31', 'dup_warning', { clusterId: 'K1', nearby: 1, nearestM: 90 }),
    e('21:31', 'dup_skipped', { clusterId: 'K1' }),
    e('23:41', 'dup_warning', { clusterId: 'K1', nearby: 1, nearestM: 90 }),
    e('23:41', 'dup_overridden', { clusterId: 'K1', confirmed: true }),
    e('22:00', 'sighting', { clusterId: 'K1', kind: 'eviction' }),
    e('22:05', 'sighting', { clusterId: 'K2', kind: 'moved' }),
    e('22:05', 'received', { needId: 'n1', counts: { blanket: 10 } }),
  ];
  const snaps = [{ hour: '21', unmetByItem: { blanket: 14, socks: 1 } }, { hour: '23', unmetByItem: { blanket: 9 } }] as unknown as Snapshot[];
  const s = summarise({ night: '2026-12-18', events: evs, snapshots: snaps, weather: { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' }, clusters: 10 });

  it('labels the night and its weather', () => {
    expect(s).toMatchObject({ night: '2026-12-18', level: 'cold_wave', coldWaveNight: true, minTempC: 3, wet: false });
    expect(s.window).toEqual({ start: '2026-12-18T03:30:00.000Z', end: '2026-12-19T03:30:00.000Z' });
    expect(s.eventCount).toBe(evs.length);
  });
  it('counts claims by outcome and the units delivered', () => {
    expect(s.claims).toMatchObject({ claimed: 3, picked: 1, delivered: 2, expired: 1, redirected: 1, overCommittedDeliveries: 1 });
    expect(s.claims.holdsExpiredShare).toBeCloseTo(1 / 3, 5);
    expect(s.unitsDelivered).toEqual({ blanket: 10 }); // the over-committed 6 are not counted as met
  });
  it('needs: created, met within 24 h (confirmed or delivered), still open', () => {
    expect(s.needs).toMatchObject({ created: 2, metWithin24h: 1, stillUnmet: 1 });
  });
  it('timings in minutes: time to first claim and to pick-up', () => {
    expect(s.timings.toFirstClaimMin.median).toBe(35); // n1: 10 min, n2: 60 min
    expect(s.timings.toPickupMin.median).toBe(10);
  });
  it('coverage: drops, distinct clusters, before 11 PM, asleep, theft share', () => {
    expect(s.coverage).toMatchObject({ drops: 3, clustersCovered: 2, clustersCoveredBefore11pm: 1, asleep: 14, wokeForTheftShare: 1 / 3 });
    expect(s.coverage.items).toEqual({ blanket: 9, socks: 2 });
    expect(s.coverage.clustersTotal).toBe(10);
  });
  it('duplicate warnings: shown, skipped, overridden, share prevented', () => {
    expect(s.duplicates).toEqual({ warnings: 2, skipped: 1, overridden: 1, preventedShare: 0.5 });
  });
  it('sightings by kind, redirects, stock events', () => {
    expect(s.sightings).toEqual({ eviction: 1, moved: 1, cleared: 0 });
    expect(s.redirects).toEqual({ count: 1, toAnotherNeed: 1 });
    expect(s.stockSets).toBe(1);
  });
  it('unmet units from the hourly snapshots (null when an hour is missing)', () => {
    expect(s.unmetUnitsAt).toEqual({ '21': 15, '23': 9, '02': null });
  });
  it('an empty night does not divide by zero', () => {
    const z = summarise({ night: '2026-12-18', events: [], snapshots: [], weather: null, clusters: 0 });
    expect(z.claims.holdsExpiredShare).toBeNull();
    expect(z.duplicates.preventedShare).toBeNull();
    expect(z.coverage.wokeForTheftShare).toBeNull();
    expect(z.coldWaveNight).toBeNull();
    expect(z.timings.toFirstClaimMin.median).toBeNull();
  });
  it('contains no volunteer ids or tokens', () => {
    expect(JSON.stringify(s)).not.toMatch(/vol-|volunteer|BR-/);
  });
});

describe('eventsJsonl', () => {
  it('one canonical JSON object per line, newline-terminated, empty for no events', () => {
    expect(eventsJsonl([])).toBe('');
    expect(eventsJsonl([{ at: 't', type: 'x', b: 1, a: 2 }])).toBe('{"a":2,"at":"t","b":1,"type":"x"}\n');
  });
});

describe('closeNight orchestration', () => {
  function world(over: Partial<CloseNightDeps> = {}) {
    const events: AuditEvent[] = [
      e('20:00', 'need_created', { needId: 'n1', shelterId: 'S1', counts: { blanket: 10 } }),
      e('21:00', 'claimed', { claimId: 'a', needId: 'n1', item: 'blanket', qty: 10, pointId: 'P1' }),
      e('22:00', 'delivered', { claimId: 'a', needId: 'n1', item: 'blanket', qty: 10, overCommitted: false }),
      e('08:00', 'received', { needId: 'n1', counts: { blanket: 10 } }, '2026-12-19'),
      e('09:30', 'x_next_night', {}, '2026-12-19'),
    ];
    const daily = new Map<string, DailyItem>();
    const objects = new Map<string, { body: string; type: string }>();
    const deps: CloseNightDeps = {
      readEvents: async (date) => events.filter((x) => new Date(Date.parse(x.at) + 330 * 60_000).toISOString().slice(0, 10) === date),
      readSnapshots: async () => [], readNight: async () => null, clusterCount: async () => 5, shelters,
      previousSeal: async (night) => [...daily.values()].filter((d) => d.night < night).sort((a, b) => b.night.localeCompare(a.night))[0] ?? null,
      putDaily: async (d) => { daily.set(d.night, d); },
      putObject: async (key, body, type) => { objects.set(key, { body, type }); },
      ...over,
    };
    return { deps, daily, objects, events };
  }
  const NOW_9AM_19 = new Date('2026-12-19T03:30:00.000Z');

  it('closes the night that just ended: summary item, S3 objects, seal', async () => {
    const { deps, daily, objects } = world();
    const item = await closeNight(deps, NOW_9AM_19);
    expect(item.night).toBe('2026-12-18');
    expect(item.eventCount).toBe(4); // the 09:30 event on the 19th is the next night's
    expect(item.prevRoot).toBe(GENESIS);
    expect(item.prevNight).toBeNull();
    expect(daily.get('2026-12-18')).toEqual(item);
    expect([...objects.keys()].sort()).toEqual([
      'nights/night=2026-12-18/district-open.csv', 'nights/night=2026-12-18/district.csv',
      'nights/night=2026-12-18/events.jsonl', 'nights/night=2026-12-18/summary.json',
    ]);
    const summary = JSON.parse(objects.get('nights/night=2026-12-18/summary.json')!.body);
    expect(summary.seal).toEqual({ root: item.root, prevRoot: GENESIS, prevNight: null, count: 4 });
    expect(summary.claims.delivered).toBe(1);
    expect(objects.get('nights/night=2026-12-18/events.jsonl')!.body.trim().split('\n')).toHaveLength(4);
    expect(objects.get('nights/night=2026-12-18/district.csv')!.type).toBe('text/csv; charset=utf-8');
    expect(objects.get('nights/night=2026-12-18/district-open.csv')!.body).toContain('Central,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0');
    // the sealed root really is the chain over exactly the stored events
    const stored = objects.get('nights/night=2026-12-18/events.jsonl')!.body.trim().split('\n').map((l) => JSON.parse(l));
    expect(sealNight('2026-12-18', GENESIS, stored).root).toBe(item.root);
  });
  it('links to the previous night, even when nights in between were never closed', async () => {
    const { deps, daily } = world();
    const first = await closeNight(deps, new Date('2026-12-19T03:30:00.000Z'));
    const next = await closeNight(deps, new Date('2026-12-22T03:30:00.000Z')); // nights 19, 20 skipped; closes 21
    expect(next.night).toBe('2026-12-21');
    expect(next.prevNight).toBe('2026-12-18');
    expect(next.prevRoot).toBe(first.root);
    expect(daily.size).toBe(2);
  });
  it('is idempotent: closing the same night twice gives the same root', async () => {
    const { deps } = world();
    const a = await closeNight(deps, NOW_9AM_19);
    const b = await closeNight(deps, new Date(NOW_9AM_19.getTime() + 60_000));
    expect(b.root).toBe(a.root);
  });
  it('a failing S3 write fails the run (so the DLQ catches it) but only after the seal item is not half-written', async () => {
    const { deps, daily } = world({ putObject: async () => { throw new Error('s3 down'); } });
    await expect(closeNight(deps, NOW_9AM_19)).rejects.toThrow('s3 down');
    expect(daily.size).toBe(0); // objects first, the DAILY item (which makes the night "closed") last
  });
  it('closes an empty night too', async () => {
    const { deps } = world({ readEvents: async () => [] });
    const item = await closeNight(deps, NOW_9AM_19);
    expect(item.eventCount).toBe(0);
    expect(item.root).toMatch(/^[0-9a-f]{64}$/);
  });
});
