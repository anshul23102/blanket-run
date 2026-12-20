/**
 * Builds the "recorded night" replay: 15 Jan 2026, 21:00 to 02:00 IST.
 *
 * What is real:   the night (IMD Safdarjung minimum 2.9 C on 15 Jan 2026, cold-wave conditions
 *                 11 to 15 Jan; research/01-ground-reality.md), the DUSIB shelter list and
 *                 their coordinates, the ranking rules in core/.
 * What is not:    every need, stock count, volunteer, claim and street-cluster coverage is
 *                 simulated, and labelled so ("simulated needs on real shelters").
 *
 * The simulation is deterministic for a given seed (mulberry32 PRNG, no Date.now, no
 * Math.random). Runs are chosen by core's rankRuns, the same code the live app uses, and
 * every claim is checked against the simulated stock and need, as the database would.
 *
 * Usage: npx tsx scripts/build-replay.ts [seed]   -> writes data/replay-2026-01-15.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { CollectionPoint, ColdNight, Counts, ItemType, Need, Shelter, Stock } from '../core/src/types.js';
import { coldLevel } from '../core/src/cold.js';
import { haversineKm, type LatLon } from '../core/src/geo.js';
import { priority, rankRuns } from '../core/src/rank.js';
import type { Cluster, ReplayEvent, ReplayFile, ReplayTarget } from './types-extra.js';

// ---------------------------------------------------------------- the night

export const NIGHT_2026_01_15: ColdNight = {
  date: '2026-01-15',
  minTempC: 2.9,
  departureC: null,
  wet: false,
  level: coldLevel(2.9, null), // 'cold_wave'
};
export const REPLAY_LABEL = 'Recorded night: 15 Jan 2026 · simulated needs on real shelters';
export const DEFAULT_SEED = 15012026;
/** 21:00 IST on 15 Jan 2026. Event t is seconds after this. */
export const REPLAY_START_UTC = '2026-01-15T15:30:00.000Z';
/** 21:00 to 02:00 IST. */
export const REPLAY_WINDOW_S = 5 * 3600;

const TICK_S = 60;
const LAST_ASSIGN_S = 4 * 3600; // no new runs after 01:00
const REDUCE_AFTER_S = 90 * 60; // the shelter cuts a need after 22:30
const DONOR_DROP_S = 2 * 3600; // a donor drop at 23:00
const QUIET_AFTER_S = 1.5 * 3600; // people at street clusters are mostly asleep after 22:30
const TRIP_MAX = 40; // what one auto or two-wheeler run carries to a shelter
const CLUSTER_TRIP_MAX = 80; // a van to a street cluster
const SPEED_S_PER_KM = 144; // 25 km/h in night traffic
const LOAD_S = 300; // loading at the point, handing over at the drop
const COVERED_RADIUS_KM = 0.2; // DESIGN 9b: warn if a spot within ~200 m is covered tonight
const NEED_COUNT = 15;

// ---------------------------------------------------------------- seeded PRNG

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
}

/** mulberry32: small, fast, good enough for demo data, identical on every machine. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

// ---------------------------------------------------------------- generators (shared with seed.ts)

export interface StockSpec { pointId: string; counts: Counts }
export interface NeedSpec {
  shelterId: string;
  requested: Counts;
  flags: Need['flags'];
  peopleTonight: number;
  source: Need['source'];
}

/** Opening stock at each collection point. */
export function genStock(points: CollectionPoint[], rng: Rng): StockSpec[] {
  return points.map((p) => ({
    pointId: p.id,
    counts: {
      blanket: rng.int(70, 140),
      ground_sheet: rng.int(10, 40),
      jacket_adult: rng.int(5, 25),
      jacket_child: rng.int(5, 20),
      socks: rng.int(20, 80),
      cap: rng.int(20, 60),
    },
  }));
}

const FAMILY_PURPOSES: ReadonlySet<Shelter['purpose']> = new Set(['women', 'children', 'family']);
const SOURCES: readonly Need['source'][] = ['app', 'app', 'telegram', 'telegram', 'voice', 'token'];

/** Simulated needs on real shelters: only shelters with a known location in Delhi. */
export function genNeeds(shelters: Shelter[], rng: Rng, n = NEED_COUNT): NeedSpec[] {
  const located = shelters.filter((s) => s.locationKnown && s.lat !== null && s.lon !== null);
  return rng.shuffle(located).slice(0, n).map((s) => {
    const family = FAMILY_PURPOSES.has(s.purpose);
    const requested: Counts = { blanket: rng.int(10, 45) };
    if (rng.chance(0.5)) requested.ground_sheet = rng.int(5, 20);
    if (rng.chance(0.3)) requested.jacket_adult = rng.int(3, 12);
    if (family || rng.chance(0.2)) requested.jacket_child = rng.int(2, 10);
    if (rng.chance(0.4)) requested.socks = rng.int(10, 30);
    if (rng.chance(0.3)) requested.cap = rng.int(5, 20);
    const base = Math.max(20, s.capacity);
    return {
      shelterId: s.id,
      requested,
      flags: { womenChildren: family || rng.chance(0.25), elderly: rng.chance(0.4), wetNight: false },
      peopleTonight: Math.round(base * (0.8 + rng.next() * 0.6)),
      source: rng.pick(SOURCES),
    };
  });
}

// ---------------------------------------------------------------- simulation

interface SimNeed { need: Need; shelter: Shelter; appearsAt: number; opened: boolean; committed: Counts }
interface SimClaim {
  id: string; volunteerId: string; group: string; pointId: string; item: ItemType; qty: number;
  target: ReplayTarget; status: 'held' | 'picked' | 'delivered' | 'redirected';
  pickedT: number; deliverT: number;
}
interface Volunteer { id: string; group: string; startAt: number; freeAt: number; loc: LatLon; assignments: number; active: boolean }
interface Pending { t: number; kind: 'picked' | 'delivered'; claimId: string }

const travelS = (a: LatLon, b: LatLon) => Math.round(haversineKm(a, b) * SPEED_S_PER_KM);
const add = (c: Counts, item: ItemType, q: number) => { c[item] = (c[item] ?? 0) + q; };
const pad = (n: number, w = 3) => String(n).padStart(w, '0');

export function buildReplay(
  shelters: Shelter[],
  clusters: Cluster[],
  night: ColdNight,
  seed: number,
  points: CollectionPoint[] = loadJson<CollectionPoint[]>('../data/collection-points.json'),
): ReplayEvent[] {
  const rng = mulberry32(seed);
  const out: { e: ReplayEvent; seq: number }[] = [];
  let seq = 0;
  const emit = (e: ReplayEvent) => out.push({ e, seq: seq++ });

  const pointById = new Map(points.map((p) => [p.id, p]));
  const clusterById = new Map(clusters.map((c) => [c.id, c]));
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  // Opening stock.
  const stock = new Map<string, Counts>();
  for (const s of genStock(points, rng)) {
    stock.set(s.pointId, { ...s.counts });
    emit({ t: 0, type: 'stock', payload: { pointId: s.pointId, available: { ...s.counts }, reason: 'opening' } });
  }
  const stockList = (): Stock[] => [...stock].map(([pointId, available]) => ({ pointId, available: { ...available }, version: 0 }));

  // Needs arrive through the evening: a few right away, the rest until 23:30.
  const needs = new Map<string, SimNeed>();
  genNeeds(shelters, rng).forEach((spec, i) => {
    const id = `N${pad(i + 1, 2)}`;
    const need: Need = {
      id, shelterId: spec.shelterId, remaining: { ...spec.requested }, requested: { ...spec.requested },
      flags: spec.flags, peopleTonight: spec.peopleTonight, status: 'open', version: 1,
      createdAt: REPLAY_START_UTC, source: spec.source,
    };
    needs.set(id, { need, shelter: shelterMap.get(spec.shelterId)!, appearsAt: i < 3 ? rng.int(0, 300) : rng.int(300, 9000), opened: false, committed: {} });
  });
  const openNeeds = () => [...needs.values()].filter((n) => n.opened && n.need.status === 'open').map((n) => n.need);

  // Volunteers in three groups; ids are opaque, no names.
  const groups = ['Group A', 'Group A', 'Group A', 'Group B', 'Group B', 'Group C', 'Group C', 'Group C'];
  const volunteers: Volunteer[] = groups.map((group, i) => {
    const startAt = rng.int(0, 1800);
    const home = points[i % points.length];
    return { id: `V${i + 1}`, group, startAt, freeAt: startAt, loc: { lat: home.lat, lon: home.lon }, assignments: 0, active: true };
  });
  const vol = new Map(volunteers.map((v) => [v.id, v]));

  const claims = new Map<string, SimClaim>();
  let pending: Pending[] = [];
  const covered = new Map<string, { t: number; group: string }>();
  let lastCovered: string | null = null;
  let claimNo = 0;
  let reduced = false;
  let warned = false;
  let earlyClusterRuns = 0; // cluster drops that land before QUIET_AFTER_S
  let quietCovers = 0;

  const destOf = (target: ReplayTarget): LatLon => {
    if (target.kind === 'cluster') return clusterById.get(target.clusterId)!;
    const s = shelterMap.get(target.shelterId)!;
    return { lat: s.lat!, lon: s.lon! };
  };
  const targetedClusters = () =>
    new Set([...claims.values()].filter((c) => c.status !== 'delivered' && c.target.kind === 'cluster').map((c) => (c.target as { clusterId: string }).clusterId));
  const coveredNear = (c: LatLon) => {
    for (const [id] of covered) if (haversineKm(c, clusterById.get(id)!) <= COVERED_RADIUS_KM) return id;
    return null;
  };
  const uncoveredClusters = () => {
    const busy = targetedClusters();
    return clusters.filter((c) => !busy.has(c.id) && coveredNear(c) === null);
  };

  /** Books a claim if the volunteer can finish it inside the window. Returns false otherwise. */
  const book = (v: Volunteer, t: number, pointId: string, item: ItemType, qty: number, target: ReplayTarget): boolean => {
    const point = pointById.get(pointId)!;
    const claimT = t + rng.int(0, 50);
    const pickedT = claimT + travelS(v.loc, point) + LOAD_S;
    const deliverT = pickedT + travelS(point, destOf(target)) + LOAD_S;
    if (deliverT > REPLAY_WINDOW_S) return false;
    // Most street drops happen once people have settled for the night: at most half the
    // clusters are covered before 22:30.
    const early = target.kind === 'cluster' && deliverT < QUIET_AFTER_S;
    if (early && earlyClusterRuns >= Math.floor(clusters.length / 2)) return false;
    const have = stock.get(pointId)![item] ?? 0;
    if (qty <= 0 || qty > have) return false; // what the database condition would refuse
    if (target.kind === 'need') {
      const sn = needs.get(target.needId)!;
      if (qty > (sn.need.remaining[item] ?? 0)) return false;
      sn.need.remaining[item] = (sn.need.remaining[item] ?? 0) - qty;
      add(sn.committed, item, qty);
    }
    stock.get(pointId)![item] = have - qty;
    const id = `C${pad(++claimNo)}`;
    claims.set(id, { id, volunteerId: v.id, group: v.group, pointId, item, qty, target, status: 'held', pickedT, deliverT });
    emit({
      t: claimT, type: 'claim',
      payload: {
        claimId: id, volunteerId: v.id, group: v.group, pointId, item, qty,
        ...(target.kind === 'need' ? { needId: target.needId } : { clusterId: target.clusterId }),
      },
    });
    pending.push({ t: pickedT, kind: 'picked', claimId: id }, { t: deliverT, kind: 'delivered', claimId: id });
    v.freeAt = deliverT;
    v.assignments++;
    if (early) earlyClusterRuns++;
    return true;
  };

  const tryClusterRun = (v: Volunteer, t: number): boolean => {
    let options = uncoveredClusters();
    if (options.length === 0) return false;
    // The one "already covered" case: a second group heads for a well-known spot that
    // another group covered earlier tonight. The app warns and diverts them.
    if (!warned && lastCovered) {
      const headingTo = clusterById.get(lastCovered)!;
      const coveredId = coveredNear(headingTo)!;
      options = options.slice().sort((a, b) => haversineKm(headingTo, a) - haversineKm(headingTo, b));
      const divertTo = options[0];
      if (tryBookCluster(v, t, divertTo)) {
        warned = true;
        emit({
          t, type: 'warning',
          payload: {
            kind: 'already_covered', volunteerId: v.id, headingTo: headingTo.id, coveredClusterId: coveredId,
            coveredAtT: covered.get(coveredId)!.t, byGroup: covered.get(coveredId)!.group,
            distanceM: Math.round(haversineKm(headingTo, clusterById.get(coveredId)!) * 1000), divertedTo: divertTo.id,
          },
        });
        return true;
      }
      return false;
    }
    options.sort((a, b) => haversineKm(v.loc, a) - haversineKm(v.loc, b));
    return tryBookCluster(v, t, options[0]);
  };

  const tryBookCluster = (v: Volunteer, t: number, c: Cluster): boolean => {
    const load = Math.min(CLUSTER_TRIP_MAX, Math.ceil((c.approxPeople * 11) / 10)); // "cluster ~ N, load N + 10%"
    const withStock = points.filter((p) => (stock.get(p.id)!.blanket ?? 0) >= 5);
    if (withStock.length === 0) return false;
    const full = withStock.filter((p) => (stock.get(p.id)!.blanket ?? 0) >= load);
    const pool = full.length > 0 ? full : withStock;
    pool.sort((a, b) =>
      full.length > 0
        ? haversineKm(a, c) - haversineKm(b, c)
        : (stock.get(b.id)!.blanket ?? 0) - (stock.get(a.id)!.blanket ?? 0) || haversineKm(a, c) - haversineKm(b, c));
    const p = pool[0];
    const qty = Math.min(load, stock.get(p.id)!.blanket ?? 0);
    return book(v, t, p.id, 'blanket', qty, { kind: 'cluster', clusterId: c.id });
  };

  const tryNeedRun = (v: Volunteer, t: number): boolean => {
    const runs = rankRuns(openNeeds(), shelterMap, stockList(), points, night, v.loc);
    for (const r of runs.slice(0, 3)) {
      if (book(v, t, r.pointId, r.item, Math.min(TRIP_MAX, r.qty), { kind: 'need', needId: r.needId, shelterId: r.shelterId })) return true;
    }
    return false;
  };

  /** The shelter cuts a need while a volunteer is on the way: redirect the over-committed claim. */
  const tryReduce = (t: number): boolean => {
    const inFlight = [...claims.values()].filter(
      (c) => (c.status === 'held' || c.status === 'picked') && c.target.kind === 'need' && c.deliverT > t + 600 && c.qty >= 5);
    if (inFlight.length === 0) return false;
    const claim = rng.pick(inFlight);
    const from = claim.target as Extract<ReplayTarget, { kind: 'need' }>;
    const sn = needs.get(from.needId)!;
    const newTotal = (sn.committed[claim.item] ?? 0) - claim.qty;
    sn.need.remaining[claim.item] = 0;
    sn.committed[claim.item] = newTotal;
    emit({ t, type: 'reduce', payload: { needId: from.needId, item: claim.item, newTotal, reason: 'Another group dropped items at the shelter directly' } });

    // Best new run from the same point, for the units the volunteer already holds.
    const point = pointById.get(claim.pointId)!;
    const held: Stock[] = [{ pointId: claim.pointId, available: { [claim.item]: claim.qty }, version: 0 }];
    const run = rankRuns(openNeeds().filter((n) => n.id !== from.needId), shelterMap, held, points, night, point)
      .find((r) => r.item === claim.item);
    let to: ReplayTarget;
    let qty: number;
    if (run) {
      to = { kind: 'need', needId: run.needId, shelterId: run.shelterId };
      qty = run.qty;
      const target = needs.get(run.needId)!;
      target.need.remaining[claim.item] = (target.need.remaining[claim.item] ?? 0) - qty;
      add(target.committed, claim.item, qty);
    } else {
      const c = uncoveredClusters().sort((a, b) => haversineKm(point, a) - haversineKm(point, b))[0] ?? clusters[0];
      to = { kind: 'cluster', clusterId: c.id };
      qty = claim.qty;
    }
    const returnedQty = claim.qty - qty;
    claim.status = 'redirected';
    claim.target = to;
    claim.qty = qty;
    emit({ t, type: 'redirect', payload: { claimId: claim.id, volunteerId: claim.volunteerId, fromNeedId: from.needId, item: claim.item, qty, to, returnedQty } });
    if (returnedQty > 0) {
      add(stock.get(claim.pointId)!, claim.item, returnedQty);
      emit({ t, type: 'stock', payload: { pointId: claim.pointId, available: { ...stock.get(claim.pointId)! }, reason: 'returned' } });
    }
    // Re-time the drop: from the point (or from here, if already picked) to the new place.
    const leaveT = Math.max(t, claim.pickedT);
    claim.deliverT = leaveT + travelS(point, destOf(to)) + LOAD_S;
    pending = pending.filter((p) => !(p.claimId === claim.id && p.kind === 'delivered'));
    pending.push({ t: claim.deliverT, kind: 'delivered', claimId: claim.id });
    vol.get(claim.volunteerId)!.freeAt = claim.deliverT;
    return true;
  };

  for (let t = 0; t <= REPLAY_WINDOW_S; t += TICK_S) {
    // 1. needs posted by shelters
    for (const sn of needs.values()) {
      if (!sn.opened && sn.appearsAt <= t) {
        sn.opened = true;
        emit({
          t: sn.appearsAt, type: 'need',
          payload: {
            needId: sn.need.id, shelterId: sn.need.shelterId, requested: { ...sn.need.requested }, flags: { ...sn.need.flags },
            peopleTonight: sn.need.peopleTonight, source: sn.need.source, priority: priority(sn.need, sn.shelter, night),
          },
        });
      }
    }
    // 2. a donor drop restocks one point
    if (t === DONOR_DROP_S) {
      const p = rng.pick(points);
      add(stock.get(p.id)!, 'blanket', rng.int(40, 80));
      add(stock.get(p.id)!, 'socks', rng.int(20, 40));
      emit({ t, type: 'stock', payload: { pointId: p.id, available: { ...stock.get(p.id)! }, reason: 'donor_drop' } });
    }
    // 3. pick-ups and drops that are due
    const due = pending.filter((p) => p.t <= t).sort((a, b) => a.t - b.t || (a.kind === 'picked' ? -1 : 1));
    pending = pending.filter((p) => p.t > t);
    for (const p of due) {
      const c = claims.get(p.claimId)!;
      if (p.kind === 'picked') {
        if (c.status === 'held') c.status = 'picked';
        emit({ t: p.t, type: 'picked', payload: { claimId: c.id, volunteerId: c.volunteerId } });
        continue;
      }
      c.status = 'delivered';
      const v = vol.get(c.volunteerId)!;
      v.loc = destOf(c.target);
      emit({ t: p.t, type: 'delivered', payload: { claimId: c.id, volunteerId: c.volunteerId, item: c.item, qty: c.qty, to: c.target } });
      if (c.target.kind === 'cluster') {
        const cl = clusterById.get(c.target.clusterId)!;
        const mode = p.t >= QUIET_AFTER_S || rng.chance(0.3) ? 'asleep' : 'awake';
        const woke = mode === 'asleep' && quietCovers > 0 && rng.chance(0.1); // 'woke them (theft risk)'
        if (mode === 'asleep' && !woke) quietCovers++;
        covered.set(cl.id, { t: p.t, group: c.group });
        lastCovered = cl.id;
        emit({ t: p.t, type: 'cover', payload: { clusterId: cl.id, items: { [c.item]: c.qty }, approxPeople: cl.approxPeople, group: c.group, mode, woke } });
      }
    }
    // 4. the mid-route need reduction
    if (!reduced && t >= REDUCE_AFTER_S) reduced = tryReduce(t);
    // 5. free volunteers take the next run
    if (t > LAST_ASSIGN_S) continue;
    for (const v of volunteers) {
      if (!v.active || v.startAt > t || v.freeAt > t) continue;
      const wantCluster = uncoveredClusters().length > 0 && (v.assignments === 1 || (!warned && lastCovered !== null) || rng.chance(0.3));
      const ok = wantCluster ? tryClusterRun(v, t) || tryNeedRun(v, t) : tryNeedRun(v, t) || tryClusterRun(v, t);
      if (!ok) v.freeAt = t + 10 * 60; // nothing to do: check again in 10 minutes
    }
  }

  return out.sort((a, b) => a.e.t - b.e.t || a.seq - b.seq).map((x) => x.e);
}

// ---------------------------------------------------------------- file output

function loadJson<T>(rel: string): T {
  return JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')) as T;
}

export function countByType(events: ReplayEvent[]): ReplayFile['counts'] {
  const counts = { stock: 0, need: 0, claim: 0, picked: 0, delivered: 0, reduce: 0, redirect: 0, cover: 0, warning: 0 };
  for (const e of events) counts[e.type]++;
  return counts;
}

export function main(argv = process.argv.slice(2)): ReplayFile {
  const seed = argv[0] ? Number.parseInt(argv[0], 10) : DEFAULT_SEED;
  const shelters = loadJson<Shelter[]>('../data/shelters.json');
  const clusters = loadJson<Cluster[]>('../data/clusters.json');
  const points = loadJson<CollectionPoint[]>('../data/collection-points.json');
  const events = buildReplay(shelters, clusters, NIGHT_2026_01_15, seed, points);
  const file: ReplayFile = {
    night: NIGHT_2026_01_15,
    label: REPLAY_LABEL,
    seed,
    window: { start: '21:00', end: '02:00', timeZone: 'Asia/Kolkata', startUtc: REPLAY_START_UTC },
    counts: countByType(events),
    events,
  };
  // Header pretty-printed, one event per line: readable and diff-friendly.
  const { events: _, ...header } = file;
  const head = JSON.stringify(header, null, 1).replace(/\n}$/, '');
  const body = events.map((e) => '  ' + JSON.stringify(e)).join(',\n');
  writeFileSync(fileURLToPath(new URL('../data/replay-2026-01-15.json', import.meta.url)), `${head},\n "events": [\n${body}\n ]\n}\n`);
  console.log(`replay: seed ${seed}, ${events.length} events`, file.counts);
  return file;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
