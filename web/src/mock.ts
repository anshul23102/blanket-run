/**
 * Demo backend: an in-browser implementation of the Task 4 HTTP routes, used
 * when VITE_API_URL is unset or the visitor taps "Try the demo". Everything it
 * holds is labelled "Demo data" in the UI.
 *
 * Ranking uses core's rankRuns, so demo priorities are the real ones. State is
 * kept in localStorage so a coordinator tab and a volunteer tab on the same
 * machine see one world; writes take a Web Lock so two tabs claiming the last
 * blanket at once still produce exactly one winner.
 */
import { coldLevel, haversineKm, rankRuns } from '@br/core';
import { DEMO_TEMP_C } from './lib/temperature';
import type { Claim, ColdNight, Counts, ItemType, Need, Stock } from '@br/core';
import { CLUSTERS, POINTS, SHELTERS, SPOTS, shelterByToken, spot, tokenCode } from './data';
import { sampleAlert } from './lib/alerts';
import { dusibStrip } from './components/dashboard/model';
import type { BoardNeed, BoardView, Coverage, NightSnapshots, Run, Outcomes, RedirectEvent, RescueVan, Role, ShelterView, Sighting, SightingKind } from './types';
import { ITEM_ORDER } from './types';
import { holdMinutesFor } from './items';

export interface MockState {
  v: 3;
  night: ColdNight;
  stock: Stock[];
  needs: BoardNeed[];
  claims: Claim[];
  coverage: Coverage[];
  events: Record<string, RedirectEvent[]>;
  seq: number;
  /** Wave 2 (optional so a state saved by an older build still loads). */
  sightings?: Sighting[];
  refusals?: { shelterId: string | null; at: string }[];
  snapshots?: NightSnapshots;
  deleted?: string[];
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface MockRequest {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: unknown;
  role: Role | 'public';
  userId: string;
}
export interface MockResponse {
  status: number;
  body: unknown;
}

const KEY = 'br-demo-v3';

/** Small deterministic PRNG so the seeded night is the same for every visitor. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function atTonight(now: Date, h: number, m: number): string {
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() > now.getTime() + 60_000 && h >= 12) d.setDate(d.getDate() - 1);
  return d.toISOString();
}

export function seedState(now = new Date()): MockState {
  const rnd = prng(150126);
  const minTempC = DEMO_TEMP_C; // simulated: shown as "Simulated / Demo" wherever it appears (lib/temperature.ts)
  const departureC = -4.1;
  const night: ColdNight = { date: now.toISOString().slice(0, 10), minTempC, departureC, wet: false, level: coldLevel(minTempC, departureC) };

  // 300 blankets in three places, the other items spread out. P6 is out of blankets.
  const stockPlan: Record<string, Counts> = {
    P1: { blanket: 140, ground_sheet: 30, socks: 80, cap: 40 },
    P2: { blanket: 0, jacket_adult: 25, jacket_child: 18, cap: 30 },
    P3: { blanket: 90, ground_sheet: 25, socks: 40 },
    P4: { blanket: 0, jacket_adult: 15, ground_sheet: 20 },
    P5: { blanket: 70, jacket_child: 12, socks: 30, cap: 25 },
    P6: { blanket: 0, socks: 0 },
  };
  // Demo food and hygiene stock (simulated, like everything here): tea and meals are cooked near the shelters they serve.
  Object.assign(stockPlan.P1!, { hot_tea: 120, biscuits: 60, mask: 100 });
  Object.assign(stockPlan.P3!, { hot_meal: 80, soap: 40, sanitary_pads: 30 });
  Object.assign(stockPlan.P5!, { shawl: 20, gloves: 30, sleeping_bag: 10, child_blanket: 15 });
  const stock: Stock[] = POINTS.map((p) => ({ pointId: p.id, available: { ...(stockPlan[p.id] ?? {}) }, version: 1 }));

  // Ten real DUSIB shelters with known locations, chosen spread across districts.
  const located = SHELTERS.filter((s) => s.locationKnown);
  const picks = ['S002', 'S001', 'S003'].map((id) => located.find((s) => s.id === id)).filter(Boolean) as typeof located;
  const byPurpose = (p: string) => located.filter((s) => s.purpose === p);
  for (const s of [...byPurpose('family').slice(0, 2), ...byPurpose('women').slice(0, 2), ...byPurpose('general').slice(5, 30).filter((_, i) => i % 8 === 0)]) {
    if (picks.length < 10 && !picks.includes(s)) picks.push(s);
  }

  const needs: BoardNeed[] = [];
  let seq = 1;
  const mk = (shelterId: string, req: Counts, flags: Need['flags'], people: number, source: Need['source'], minsAgo: number): BoardNeed => {
    const createdAt = new Date(now.getTime() - minsAgo * 60_000).toISOString();
    return { id: `N${seq++}`, shelterId, requested: { ...req }, remaining: { ...req }, flags, peopleTonight: people, status: 'open', version: 1, createdAt, updatedAt: createdAt, source };
  };

  picks.forEach((s, i) => {
    const fam = s.purpose === 'family' || s.purpose === 'women' || s.purpose === 'children';
    const blanket = 10 + Math.round(rnd() * 5) * 10;
    const req: Counts = { blanket };
    if (rnd() > 0.5) req.ground_sheet = 5 + Math.round(rnd() * 3) * 5;
    if (fam) req.jacket_child = 6 + Math.round(rnd() * 6);
    if (rnd() > 0.6) req.socks = 10 + Math.round(rnd() * 2) * 10;
    if (rnd() > 0.7) req.cap = 10;
    const people = Math.round(s.capacity * (1 + rnd() * 0.9));
    needs.push(mk(s.id, req, { womenChildren: fam, elderly: rnd() > 0.6, wetNight: i % 4 === 1, womanVolunteer: fam && i % 2 === 0, washShelterBlankets: i === 0 || i === 5 }, people, i % 3 === 0 ? 'telegram' : i % 5 === 1 ? 'voice' : 'app', 20 + i * 11));
  });

  // Demo food and hygiene needs on top of the blankets (fixed numbers, so the seeded random draws above do not move).
  const addDemoNeed = (i: number, extra: Counts) => {
    const n = needs[i];
    if (!n) return;
    Object.assign(n.requested, extra);
    Object.assign(n.remaining, extra);
  };
  addDemoNeed(0, { hot_tea: 40, biscuits: 20 });
  addDemoNeed(1, { hot_meal: 30 });
  addDemoNeed(2, { sanitary_pads: 12, soap: 15 });
  addDemoNeed(3, { mask: 25, shawl: 8 });

  // Five street clusters: load = people + 10% (design 9b).
  CLUSTERS.slice(0, 5).forEach((c, i) => {
    const load = Math.ceil((c.approxPeople * 11) / 10);
    const req: Counts = { blanket: load };
    if (i % 2 === 0) req.ground_sheet = Math.ceil(c.approxPeople / 2);
    needs.push(mk(c.id, req, { womenChildren: i === 1 || i === 2, elderly: i === 0, wetNight: i === 4 }, c.approxPeople, 'app', 35 + i * 9));
  });

  // Two needs already met tonight (the "All good" column and the 24 h metric).
  const metA = mk(located[40]!.id, { blanket: 30 }, { womenChildren: false, elderly: false, wetNight: false }, 45, 'app', 300);
  metA.status = 'closed';
  metA.remaining = {};
  metA.metAt = new Date(now.getTime() - 120 * 60_000).toISOString();
  const metB = mk(located[60]!.id, { blanket: 20, socks: 20 }, { womenChildren: true, elderly: false, wetNight: false }, 30, 'telegram', 26 * 60);
  metB.status = 'closed';
  metB.remaining = {};
  metB.metAt = new Date(now.getTime() - 60 * 60_000).toISOString(); // met after 25 h: counts against the metric
  needs.push(metA, metB);

  // Two volunteers already on the road, so "On the way" is not empty.
  const claims: Claim[] = [];
  const onRoad = (needIdx: number, pointId: string, qty: number, status: Claim['status'], minsAgo: number, vol: string) => {
    const need = needs[needIdx]!;
    const created = new Date(now.getTime() - minsAgo * 60_000);
    const c: Claim = { id: `demo-claim-${needIdx}`, volunteerId: vol, pointId, needId: need.id, item: 'blanket', qty, status, createdAt: created.toISOString(), expiresAt: new Date(created.getTime() + holdMinutesFor('blanket') * 60_000).toISOString() };
    need.remaining.blanket = (need.remaining.blanket ?? 0) - qty;
    stock.find((s) => s.pointId === pointId)!.available.blanket! -= qty;
    claims.push(c);
  };
  onRoad(1, 'P1', 10, 'picked', 22, 'demo-vol-a');
  onRoad(4, 'P5', 10, 'held', 9, 'demo-vol-b');

  // Coverage already logged tonight: Jama Masjid steps (which still has an open need, so the
  // 200 m warning shows) and New Delhi station.
  const coverage: Coverage[] = [
    { id: 'cov-1', spotId: CLUSTERS[2]!.id, lat: CLUSTERS[2]!.lat, lon: CLUSTERS[2]!.lon, at: atTonight(now, 22, 40), by: 'Sewa group (demo)', items: 55, asleep: 38, woke: 6 },
    { id: 'cov-2', spotId: CLUSTERS[6]!.id, lat: CLUSTERS[6]!.lat, lon: CLUSTERS[6]!.lon, at: atTonight(now, 21, 55), by: 'NSS DU (demo)', items: 33, asleep: 25, woke: 4 },
  ];

  // Demo snapshots: what was still unmet at 9 PM and 11 PM (the real API takes hourly snapshots).
  const openUnits = needs.filter((n) => n.status === 'open').reduce((t, n) => t + ITEM_ORDER.reduce((a, k) => a + Math.max(0, (n.remaining[k] ?? 0)), 0), 0);
  const snapshots: NightSnapshots = { nine: Math.round(openUnits * 1.5), eleven: Math.round(openUnits * 1.2) };

  // One sighting already reported tonight so the card shows what a volunteer and a coordinator see.
  const sightings: Sighting[] = [{ clusterId: CLUSTERS[3]!.id, kind: 'eviction', at: atTonight(now, 22, 5) }];

  return { v: 3, night, stock, needs, claims, coverage, events: {}, seq: 100, sightings, refusals: [], snapshots, deleted: [] };
}

/** Shelters that reported on the last full night (16 Dec): the same dated figure the Dashboard's official panel shows. */
function lastFullNight(): { reporting: number; total: number } {
  const d = dusibStrip();
  return { reporting: d.latest?.reporting ?? 0, total: d.listed };
}

const sum = (c: Counts) => ITEM_ORDER.reduce((n, k) => n + Math.max(0, c[k] ?? 0), 0);

export function computeOutcomes(s: MockState, now = new Date()): Outcomes {
  const elevenPm = new Date(now);
  elevenPm.setHours(23, 0, 0, 0);
  if (now.getHours() < 12) elevenPm.setDate(elevenPm.getDate() - 1);
  const covered = new Set(
    s.coverage.filter((c) => new Date(c.at) <= elevenPm && CLUSTERS.some((k) => k.id === c.spotId)).map((c) => c.spotId),
  );
  const shelterNeeds = s.needs.filter((n) => !CLUSTERS.some((c) => c.id === n.shelterId));
  const met = shelterNeeds.filter((n) => n.metAt && new Date(n.metAt).getTime() - new Date(n.createdAt).getTime() <= 24 * 3600_000);
  return {
    clustersCoveredBefore11: covered.size,
    clustersTotal: CLUSTERS.length,
    needsMetWithin24h: { met: met.length, total: shelterNeeds.length },
    coldWaveNight: s.night.level === 'cold_wave' || s.night.level === 'severe_cold_wave',
  };
}

export function createMock(opts: { storage?: KV; now?: () => Date; onChange?: () => void } = {}) {
  const now = opts.now ?? (() => new Date());
  const memory = new Map<string, string>();
  const storage: KV = opts.storage ?? {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  };

  function load(): MockState {
    const raw = storage.getItem(KEY);
    if (raw) {
      try {
        const s = JSON.parse(raw) as MockState;
        if (s.v === 3) return s;
      } catch {
        /* fall through to a fresh seed */
      }
    }
    const s = seedState(now());
    storage.setItem(KEY, JSON.stringify(s));
    return s;
  }
  function save(s: MockState) {
    storage.setItem(KEY, JSON.stringify(s));
    opts.onChange?.();
  }

  /** Expiry is checked on read: a held claim past its hold puts stock and need back. */
  function expire(s: MockState): boolean {
    let changed = false;
    const t = now().getTime();
    for (const c of s.claims) {
      if (c.status === 'held' && new Date(c.expiresAt).getTime() <= t) {
        c.status = 'expired';
        restore(s, c);
        changed = true;
      }
    }
    return changed;
  }
  function restore(s: MockState, c: Claim) {
    const st = s.stock.find((x) => x.pointId === c.pointId);
    if (st) st.available[c.item] = (st.available[c.item] ?? 0) + c.qty;
    const n = s.needs.find((x) => x.id === c.needId);
    if (n && n.status === 'open') n.remaining[c.item] = (n.remaining[c.item] ?? 0) + c.qty;
  }

  const inFlight = (s: MockState, needId: string, item: ItemType) =>
    s.claims.filter((c) => c.needId === needId && c.item === item && (c.status === 'held' || c.status === 'picked'));

  function runs(s: MockState, from?: { lat: number; lon: number }): Run[] {
    const open = s.needs.filter((n) => n.status === 'open');
    const byId = new Map(open.map((n) => [n.id, n]));
    return rankRuns(open as never, SPOTS, s.stock, POINTS, s.night, from).map((r): Run => {
      // Same shape as the server: every run carries all five flags.
      const f = byId.get(r.needId)?.flags;
      return {
        ...r,
        flags: {
          womenChildren: !!f?.womenChildren,
          elderly: !!f?.elderly,
          wetNight: !!f?.wetNight,
          womanVolunteer: !!f?.womanVolunteer,
          washShelterBlankets: !!f?.washShelterBlankets,
        },
      };
    });
  }

  /** Volunteers see only "moved/cleared at HH:MM" per cluster: eviction is flattened to moved and nothing else is sent. */
  function volunteerSightings(s: MockState): Sighting[] {
    const latest = new Map<string, Sighting>();
    for (const x of [...(s.sightings ?? [])].sort((a, b) => a.at.localeCompare(b.at))) latest.set(x.clusterId, x);
    return [...latest.values()].map((x) => ({ clusterId: x.clusterId, kind: x.kind === 'cleared' ? 'cleared' : 'moved', at: x.at }));
  }

  function feeds(): { alerts: unknown[]; occupancy: unknown; air: unknown } {
    return {
      alerts: [sampleAlert],
      occupancy: { asOf: '2026-12-18T10:01:00+05:30', ...lastFullNight(), byShelter: {} },
      air: { aqi: 164, asOf: '2026-12-19T09:30' },
    };
  }

  /** 13 winter rescue vans (clusters 3 to 16). The list is a scanned PDF: names and phones are unverified, so none are shown as facts. */
  function rescueVans(): RescueVan[] {
    return Array.from({ length: 13 }, (_, i) => ({ id: `RV${String(i + 3).padStart(2, '0')}`, label: `Cluster ${i + 3}`, ngo: null, phone: null, verified: false }));
  }

  function board(s: MockState): BoardView {
    return {
      night: s.night,
      needs: s.needs,
      stock: s.stock,
      runs: runs(s),
      activeClaims: s.claims.filter((c) => c.status === 'held' || c.status === 'picked'),
      coverage: s.coverage,
      outcomes: computeOutcomes(s, now()),
      dataQuality: { officialAsOf: '2026-12-18T10:01:00+05:30', shelterReporting: lastFullNight() },
      snapshots: s.snapshots,
      sightings: s.sightings ?? [],
      idRefusals: (s.refusals ?? []).length,
    };
  }

  function claim(s: MockState, userId: string, b: { claimId: string; pointId: string; needId: string; item: ItemType; qty: number }): MockResponse {
    const dup = s.claims.find((c) => c.id === b.claimId);
    if (dup) return { status: 200, body: { ok: true, claim: dup } }; // idempotent retry
    // Same rule as the API: a quantity is a whole number of at least 1. A zero, negative or fractional qty would add stock or need.
    if (!Number.isInteger(b.qty) || b.qty < 1) return { status: 400, body: { ok: false, reason: 'bad_qty' } };
    // Same limit as the API (MAX_ACTIVE_CLAIMS in api/src/http.ts).
    if (s.claims.filter((c) => c.volunteerId === userId && (c.status === 'held' || c.status === 'picked')).length >= 3) return { status: 409, body: { ok: false, reason: 'too_many_active' } };
    const st = s.stock.find((x) => x.pointId === b.pointId);
    const need = s.needs.find((n) => n.id === b.needId);
    if (!st || (st.available[b.item] ?? 0) < b.qty) return { status: 409, body: { ok: false, reason: 'stock' } };
    if (!need || need.status !== 'open') return { status: 409, body: { ok: false, reason: 'need_closed' } };
    if ((need.remaining[b.item] ?? 0) < b.qty) return { status: 409, body: { ok: false, reason: 'need_filled' } };
    st.available[b.item] = (st.available[b.item] ?? 0) - b.qty;
    st.version++;
    need.remaining[b.item] = (need.remaining[b.item] ?? 0) - b.qty;
    need.version++;
    const created = now();
    const c: Claim = {
      id: b.claimId, volunteerId: userId, pointId: b.pointId, needId: b.needId, item: b.item, qty: b.qty, status: 'held',
      createdAt: created.toISOString(), expiresAt: new Date(created.getTime() + holdMinutesFor(b.item) * 60_000).toISOString(),
    };
    s.claims.push(c);
    return { status: 200, body: { ok: true, claim: c } };
  }

  function markNeedMet(n: BoardNeed) {
    if (sum(n.remaining) === 0 && !n.metAt) n.metAt = now().toISOString();
  }

  function deliver(s: MockState, userId: string, id: string, b: { asleep?: number; woke?: number; by?: string }): MockResponse {
    const c = s.claims.find((x) => x.id === id);
    if (!c) return { status: 404, body: { error: 'not_found' } };
    if (c.volunteerId !== userId) return { status: 403, body: { error: 'forbidden' } };
    if (c.status === 'delivered') return { status: 200, body: { ok: true, claim: c } };
    // Same rule as the API: only goods that are still out (held, picked, redirected) can be delivered. An expired claim's stock is already back.
    if (c.status !== 'held' && c.status !== 'picked' && c.status !== 'redirected') return { status: 409, body: { ok: false, reason: `claim_${c.status}` } };
    c.status = 'delivered';
    const need = s.needs.find((n) => n.id === c.needId);
    const sp = spot(c.needId && need ? need.shelterId : '');
    if (need && sp.kind === 'cluster' && sp.lat !== null && sp.lon !== null) {
      s.coverage.push({
        id: `cov-${++s.seq}`, spotId: sp.id, lat: sp.lat, lon: sp.lon, at: now().toISOString(), by: b.by || 'Volunteer (demo)',
        items: c.qty, asleep: Math.max(0, b.asleep ?? 0), woke: Math.max(0, b.woke ?? 0),
      });
    }
    if (need) {
      const stillMoving = s.claims.some((x) => x.needId === need.id && (x.status === 'held' || x.status === 'picked'));
      if (!stillMoving && sum(need.remaining) === 0) {
        markNeedMet(need);
        if (sp.kind === 'cluster') need.status = 'closed';
      }
    }
    return { status: 200, body: { ok: true, claim: c } };
  }

  /**
   * Upsert a need. When a shelter lowers its count while volunteers are on the
   * road, the newest over-committed claims are redirected (Review Focus 3).
   */
  function upsertNeed(s: MockState, b: { id?: string; shelterId: string; requested: Counts; flags: Need['flags']; peopleTonight: number; source: Need['source'] }): MockResponse {
    if (!SPOTS.has(b.shelterId)) return { status: 400, body: { error: 'unknown_shelter' } };
    const t = now().toISOString();
    let need = b.id ? s.needs.find((n) => n.id === b.id) : s.needs.find((n) => n.shelterId === b.shelterId && n.status === 'open');
    if (!need) {
      need = { id: `N${++s.seq}`, shelterId: b.shelterId, requested: {}, remaining: {}, flags: b.flags, peopleTonight: b.peopleTonight, status: 'open', version: 0, createdAt: t, source: b.source };
      s.needs.push(need);
    }
    need.requested = { ...b.requested };
    need.flags = b.flags;
    need.peopleTonight = b.peopleTonight;
    need.updatedAt = t;
    need.status = 'open';
    need.version++;
    for (const item of ITEM_ORDER) {
      const want = Math.max(0, b.requested[item] ?? 0);
      const moving = inFlight(s, need.id, item).sort((a, c) => c.createdAt.localeCompare(a.createdAt));
      let committed = moving.reduce((n, c) => n + c.qty, 0);
      for (const c of moving) {
        if (committed <= want) break;
        c.status = 'redirected';
        committed -= c.qty;
        // The goods are still on the volunteer's road, so the stock stays out until they are delivered (the API does the same):
        // releasing it here would count the same blankets twice, once at the point and once in the volunteer's hands.
        need.remaining[item] = Math.max(0, want - committed);
        const next = runs(s).find((r) => r.pointId === c.pointId && r.item === c.item && r.needId !== need!.id) ?? null;
        (s.events[c.volunteerId] ??= []).push({ type: 'redirect', claimId: c.id, newRun: next, at: t });
      }
      need.remaining[item] = Math.max(0, want - committed);
      if (!need.remaining[item]) delete need.remaining[item];
    }
    return { status: 200, body: need };
  }

  function confirm(s: MockState, needId: string, received: Counts): MockResponse {
    const need = s.needs.find((n) => n.id === needId);
    if (!need) return { status: 404, body: { error: 'not_found' } };
    for (const c of s.claims) if (c.needId === needId && c.status === 'picked') c.status = 'delivered';
    need.version++;
    if (sum(need.remaining) === 0) {
      need.status = 'closed';
      need.metAt ??= now().toISOString();
    }
    return { status: 200, body: { ok: true, need, received } };
  }

  function route(s: MockState, req: MockRequest): MockResponse {
    const [path, query = ''] = req.path.split('?');
    const p = path!.split('/').filter(Boolean);
    const q = new URLSearchParams(query);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const need = (roles: Role[]) => (roles.includes(req.role as Role) ? null : { status: 403, body: { error: 'forbidden' } });

    if (req.method === 'GET') {
      if (p[0] === 'night') return { status: 200, body: s.night };
      // Demo only: a simulated reading (the screens label it "Simulated / Demo"), never a real one.
      if (p[0] === 'weather') {
        const t = s.night.minTempC;
        const iso = new Date().toISOString();
        return { status: 200, body: { weather: { source: 'open-meteo', time: iso, tempC: t + 2, feelsLikeC: t, humidityPct: 82, windKmh: 7, code: 45, isDay: false, fetchedAt: iso }, air: { aqi: 164, asOf: iso }, at: iso } };
      }
      if (p[0] === 'board') return need(['coordinator']) ?? { status: 200, body: board(s) };
      if (p[0] === 'runs') {
        const lat = Number(q.get('lat'));
        const lon = Number(q.get('lon'));
        const from = q.get('lat') && Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined;
        return need(['volunteer']) ?? { status: 200, body: { runs: runs(s, from), coverage: s.coverage, sightings: volunteerSightings(s) } };
      }
      if (p[0] === 'claims' && p[1] === 'mine') {
        return { status: 200, body: { claims: s.claims.filter((c) => c.volunteerId === req.userId && c.status !== 'expired') } };
      }
      if (p[0] === 'vol' && p[2] === 'events') {
        const since = q.get('since') ?? '';
        return { status: 200, body: { events: (s.events[p[1]!] ?? []).filter((e) => e.at > since) } };
      }
      if (p[0] === 'shelters' && p[2] === 'view') {
        const n = s.needs.filter((x) => x.shelterId === p[1]).sort((a, c) => c.createdAt.localeCompare(a.createdAt))[0] ?? null;
        const view: ShelterView = { need: n, incoming: n ? s.claims.filter((c) => c.needId === n.id && (c.status === 'held' || c.status === 'picked')) : [] };
        return { status: 200, body: view };
      }
      if (p[0] === 'tokens' && p[1]) {
        const sh = shelterByToken(decodeURIComponent(p[1]));
        return sh ? { status: 200, body: { code: tokenCode(sh.id), shelterId: sh.id } } : { status: 404, body: { error: 'not_found' } };
      }
      if (p[0] === 'coverage') return { status: 200, body: { coverage: s.coverage } };
      if (p[0] === 'feeds' && p[1] === 'current') return { status: 200, body: feeds() };
      if (p[0] === 'rescue-vans') return { status: 200, body: { vans: rescueVans() } };
    }
    if (req.method === 'DELETE' && p[0] === 'me') {
      if (req.role === 'public') return { status: 401, body: { error: 'auth_required' } };
      // Forget this person's claims and redirects; the counts they made stay (they were never about a person).
      for (const c of s.claims) if (c.volunteerId === req.userId) c.volunteerId = 'deleted';
      delete s.events[req.userId];
      (s.deleted ??= []).push(req.userId);
      return { status: 200, body: { ok: true } };
    }
    if (req.method === 'POST') {
      if (p[0] === 'clusters' && p[2] === 'sighting') {
        if (req.role === 'public') return { status: 401, body: { error: 'auth_required' } };
        const kind = b.kind as SightingKind;
        if (!CLUSTERS.some((c) => c.id === p[1])) return { status: 404, body: { error: 'not_found' } };
        if (!['eviction', 'moved', 'cleared'].includes(kind)) return { status: 400, body: { error: 'bad_kind' } };
        const t = now();
        const list = (s.sightings ??= []);
        // The same report within 5 minutes is a repeat tap, not a new sighting.
        if (!list.some((x) => x.clusterId === p[1] && x.kind === kind && t.getTime() - Date.parse(x.at) < 5 * 60_000)) {
          list.push({ clusterId: p[1]!, kind, at: t.toISOString() });
        }
        return { status: 200, body: { ok: true } };
      }
      if (p[0] === 'refusals') {
        // "A shelter asked for ID": one tap, a time and (optionally) a shelter. Never who, never what ID.
        if (req.role === 'public') return { status: 401, body: { error: 'auth_required' } };
        const sid = typeof b.shelterId === 'string' && SPOTS.has(b.shelterId) ? b.shelterId : null;
        (s.refusals ??= []).push({ shelterId: sid, at: now().toISOString() });
        return { status: 200, body: { ok: true } };
      }
      if (p[0] === 'claims' && p.length === 1) return need(['volunteer']) ?? claim(s, req.userId, b as never);
      if (p[0] === 'claims' && p[2] === 'picked') {
        const c = s.claims.find((x) => x.id === p[1]);
        if (!c) return { status: 404, body: { error: 'not_found' } };
        if (c.volunteerId !== req.userId) return { status: 403, body: { error: 'forbidden' } };
        if (c.status === 'held') c.status = 'picked';
        return { status: 200, body: { ok: true, claim: c } };
      }
      if (p[0] === 'claims' && p[2] === 'delivered') return deliver(s, req.userId, p[1]!, b as never);
      if (p[0] === 'needs' && p.length === 1) return need(['shelter', 'coordinator']) ?? upsertNeed(s, b as never);
      if (p[0] === 'needs' && p[2] === 'confirm') return need(['shelter']) ?? confirm(s, p[1]!, (b.received ?? {}) as Counts);
      if (p[0] === 'needs' && p[2] === 'approve') {
        const denied = need(['coordinator']);
        if (denied) return denied;
        const n = s.needs.find((x) => x.id === p[1]);
        if (!n) return { status: 404, body: { error: 'not_found' } };
        delete n.needsReview; // the API clears the flag the same way (setNeedReview(id, false))
        return { status: 200, body: { need: n } };
      }
      if (p[0] === 'needs' && p[2] === 'close') {
        if (req.role === 'coordinator' && !b.reason) return { status: 400, body: { error: 'reason_required' } };
        const n = s.needs.find((x) => x.id === p[1]);
        if (!n) return { status: 404, body: { error: 'not_found' } };
        n.status = 'closed';
        return { status: 200, body: n };
      }
      if (p[0] === 'stock' && p[1]) {
        const denied = need(['coordinator', 'point']);
        if (denied) return denied;
        const st = s.stock.find((x) => x.pointId === p[1]);
        if (!st) return { status: 404, body: { error: 'not_found' } };
        st.available = { ...((b.counts ?? b.available ?? {}) as Counts) };
        st.version++;
        return { status: 200, body: st };
      }
    }
    return { status: 404, body: { error: 'not_found' } };
  }

  async function withLock<T>(fn: () => T): Promise<T> {
    const locks = (globalThis.navigator as Navigator | undefined)?.locks;
    if (locks?.request) return locks.request('br-demo', async () => fn());
    return fn();
  }

  return {
    async handle(req: MockRequest): Promise<MockResponse> {
      return withLock(() => {
        const s = load();
        const expired = expire(s);
        const res = route(s, req);
        if ((req.method === 'POST' || req.method === 'DELETE') && res.status < 300) save(s);
        else if (expired) save(s);
        return JSON.parse(JSON.stringify(res)) as MockResponse;
      });
    },
    reset() {
      storage.removeItem(KEY);
      opts.onChange?.();
    },
    peek: load,
  };
}

export type Mock = ReturnType<typeof createMock>;

/** Metres between two points; used for the "already covered within 200 m" warning. */
export function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  return Math.round(haversineKm(a, b) * 1000);
}
