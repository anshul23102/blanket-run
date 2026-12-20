/**
 * Data model for the Districts and Shelters pages. Pure functions, no React, tested directly.
 *
 * Primary list: the DUSIB district labels found in data/shelters.json (11 labels plus "Unknown"). DUSIB data still uses
 * the older labels. Delhi's government approved 13 revenue districts from 1 Jan 2026; the 13-district view here is
 * DERIVED (point in polygon against OpenStreetMap boundaries, computed offline) and exists only for shelters that
 * have coordinates. Head counts are official DUSIB counts (one number per shelter, with its night). A shelter that
 * did not report is "not reported", never "empty".
 */
import { SHELTERS } from '../../data';
import type { Shelter } from '../../types';
import { searchShelters } from '../shelterLogic';
import districtsJson from '../../../../data/districts.json';
import countsJson from '../../../../data/shelter-counts.json';

export type ShelterKind = NonNullable<Shelter['kind']>;
export type ShelterPurpose = Shelter['purpose'];

export interface LegacyDistrict { id: string; label: string; nameHi: string; ground: string[] }
export interface Hotspot { kind: string; blur: boolean; nameEn?: string; nameHi?: string; sources: string[] }
export interface Ground13 {
  id: string; nameEn: string; nameHi: string; nameHiVerified: boolean; new: boolean; sdm: string;
  centre: { lat: number; lon: number }; hotspots: Hotspot[]; vulnerabilities: string[]; sources: string[];
  hospitals: string[]; food: string[]; points: string[];
}
export interface SourceRef { label: string; url: string | null }
interface DistrictsFile {
  meta: { note: string; hindiNote: string; districtListSource: string };
  sources: Record<string, SourceRef>;
  legacy: LegacyDistrict[];
  districts: Ground13[];
  assignment: Record<string, string>;
}
interface CountsFile { meta: { source: string; origin: string; note: string }; counts: Record<string, [number, string]> }

const FILE = districtsJson as unknown as DistrictsFile;
const COUNTS = countsJson as unknown as CountsFile;

export const LEGACY: LegacyDistrict[] = FILE.legacy;
export const GROUND: Ground13[] = FILE.districts;
export const SOURCES = FILE.sources;
export const COUNTS_META = COUNTS.meta;
export const ASSIGNMENT = FILE.assignment;

/** Route ids: a DUSIB label keeps its slug (`north-east`); a derived 13-district id is prefixed (`d13-old-delhi`). */
export const D13_PREFIX = 'd13-';

export const KINDS: ShelterKind[] = ['tent', 'permanent', 'porta-cabin', 'other'];
export const PURPOSES: ShelterPurpose[] = ['general', 'family', 'women', 'children', 'disabled', 'deaddiction', 'recovery', 'other'];

const legacyBySlug = new Map(LEGACY.map((l) => [l.id, l]));
const legacyByLabel = new Map(LEGACY.map((l) => [l.label, l]));
const groundById = new Map(GROUND.map((g) => [g.id, g]));

export const legacyOf = (s: Pick<Shelter, 'district'>): LegacyDistrict => legacyByLabel.get(s.district || 'Unknown') ?? legacyByLabel.get('Unknown')!;
export const kindOf = (s: Pick<Shelter, 'kind'>): ShelterKind => (s.kind && KINDS.includes(s.kind) ? s.kind : 'other');
export const purposeOf = (s: Pick<Shelter, 'purpose'>): ShelterPurpose => (PURPOSES.includes(s.purpose) ? s.purpose : 'other');
export const getLegacy = (slug: string): LegacyDistrict | undefined => legacyBySlug.get(slug);
export const getGround = (id: string): Ground13 | undefined => groundById.get(id);
/** The 13-district id of a shelter with coordinates, or null (no coordinates: not placed, never guessed). */
export const derivedDistrictOf = (id: string): string | null => ASSIGNMENT[id] ?? null;

/** Official head count: the latest night with a figure, 12 to 17 Dec 2026. null = not reported (not "empty"). */
export function headCount(id: string): { n: number; night: string } | null {
  const c = COUNTS.counts[id];
  return c ? { n: c[0], night: c[1] } : null;
}

export type Tone = 'stop' | 'warn' | 'go' | 'info' | 'idle';
export type Pressure = 'over' | 'nearly' | 'room' | 'none';

/** Share of beds taken among shelters that reported. Over 100 % is real in tents; it is shown as it is. */
export function pressureOf(count: number | null, capacity: number): Pressure {
  if (count === null || capacity <= 0) return 'none';
  const r = count / capacity;
  return r > 1 ? 'over' : r >= 0.85 ? 'nearly' : 'room';
}
export const PRESSURE_TONE: Record<Pressure, Tone> = { over: 'stop', nearly: 'warn', room: 'go', none: 'idle' };

export interface Summary {
  total: number; capacity: number;
  byKind: Record<ShelterKind, { n: number; cap: number; reported: number }>;
  byPurpose: Partial<Record<ShelterPurpose, number>>;
  /** Shelters with an official head count. */
  reported: number;
  /** reported / total, 0 to 1. null when there are no shelters. */
  reportingRate: number | null;
  /** Sum of head counts and of beds in the same (reporting) shelters, so the two numbers are comparable. */
  headCount: number; reportedCapacity: number;
  /** Head counts of shelters that have a bed total: the numerator of the occupancy percent. A shelter listed with 0 beds is counted as people, never as a ratio. */
  headCountWithBeds: number;
  /** headCount / reportedCapacity as a whole percent; null when nothing reported. */
  occupancyPct: number | null;
  overCapacity: number;
  /** Beds in shelters that did not report: unknown, not empty. */
  unreportedCapacity: number;
  located: number; unlocated: number;
}

const emptyKinds = (): Summary['byKind'] => ({ tent: { n: 0, cap: 0, reported: 0 }, permanent: { n: 0, cap: 0, reported: 0 }, 'porta-cabin': { n: 0, cap: 0, reported: 0 }, other: { n: 0, cap: 0, reported: 0 } });

export function summarise(list: readonly Shelter[]): Summary {
  const out: Summary = {
    total: list.length, capacity: 0, byKind: emptyKinds(), byPurpose: {}, reported: 0, reportingRate: null, headCount: 0, reportedCapacity: 0, headCountWithBeds: 0,
    occupancyPct: null, overCapacity: 0, unreportedCapacity: 0, located: 0, unlocated: 0,
  };
  for (const s of list) {
    out.capacity += s.capacity;
    const k = out.byKind[kindOf(s)];
    k.n += 1; k.cap += s.capacity;
    const p = purposeOf(s);
    out.byPurpose[p] = (out.byPurpose[p] ?? 0) + 1;
    if (s.locationKnown && s.lat !== null && s.lon !== null) out.located += 1; else out.unlocated += 1;
    const c = headCount(s.id);
    if (c) {
      out.reported += 1; k.reported += 1;
      out.headCount += c.n;
      if (s.capacity > 0) {
        out.reportedCapacity += s.capacity; out.headCountWithBeds += c.n;
        if (c.n > s.capacity) out.overCapacity += 1;
      }
    } else out.unreportedCapacity += s.capacity;
  }
  out.reportingRate = out.total ? out.reported / out.total : null;
  out.occupancyPct = out.reportedCapacity > 0 ? Math.round((out.headCountWithBeds / out.reportedCapacity) * 100) : null;
  return out;
}

export const sheltersOfLegacy = (slug: string, all: readonly Shelter[] = SHELTERS): Shelter[] => all.filter((s) => legacyOf(s).id === slug);
/** Derived: only shelters that have coordinates can be placed in a 13-district. */
export const sheltersOfGround = (id: string, all: readonly Shelter[] = SHELTERS): Shelter[] => all.filter((s) => derivedDistrictOf(s.id) === id);

export interface DistrictStatus { tone: Tone; key: 'over' | 'nearly' | 'few_reports' | 'room' | 'no_reports' }
/** One word per district for the list: over capacity, nearly full, few reports, room, or no reports at all. */
export function districtStatus(s: Summary): DistrictStatus {
  if (s.reported === 0) return { tone: 'idle', key: 'no_reports' };
  if (s.occupancyPct !== null && s.occupancyPct > 100) return { tone: 'stop', key: 'over' };
  if (s.occupancyPct !== null && s.occupancyPct >= 85) return { tone: 'warn', key: 'nearly' };
  if ((s.reportingRate ?? 0) < 0.5) return { tone: 'warn', key: 'few_reports' };
  return { tone: 'go', key: 'room' };
}

export interface DistrictRow { district: LegacyDistrict; summary: Summary; status: DistrictStatus }
export type DistrictSort = 'attention' | 'size' | 'name';

const SEVERITY: Record<DistrictStatus['key'], number> = { over: 0, nearly: 1, few_reports: 2, no_reports: 3, room: 4 };

export function districtRows(sort: DistrictSort = 'attention', all: readonly Shelter[] = SHELTERS): DistrictRow[] {
  const rows = LEGACY.map((district) => {
    const summary = summarise(sheltersOfLegacy(district.id, all));
    return { district, summary, status: districtStatus(summary) };
  }).filter((r) => r.summary.total > 0);
  if (sort === 'size') return rows.sort((a, b) => b.summary.total - a.summary.total);
  if (sort === 'name') return rows.sort((a, b) => a.district.label.localeCompare(b.district.label));
  return rows.sort((a, b) => SEVERITY[a.status.key] - SEVERITY[b.status.key] || (b.summary.occupancyPct ?? -1) - (a.summary.occupancyPct ?? -1) || b.summary.total - a.summary.total);
}

export interface GroundRow { ground: Ground13; summary: Summary }
/** The 13 districts with the (derived) shelters that have coordinates. */
export function groundRows(all: readonly Shelter[] = SHELTERS): GroundRow[] {
  return GROUND.map((ground) => ({ ground, summary: summarise(sheltersOfGround(ground.id, all)) })).sort((a, b) => a.ground.nameEn.localeCompare(b.ground.nameEn));
}

/** Ground-reality notes for a DUSIB label come from the 13-districts it maps to (derived, not official). */
export const groundFor = (slug: string): Ground13[] => (getLegacy(slug)?.ground ?? []).map((id) => getGround(id)).filter((g): g is Ground13 => !!g);

/* ---------- search and filters (shelters list) ---------- */

export type ReportedFilter = 'all' | 'yes' | 'no';
export interface ShelterFilter { q: string; kind: ShelterKind | 'all'; purpose: ShelterPurpose | 'all'; reported: ReportedFilter; district: string }
export const NO_FILTER: ShelterFilter = { q: '', kind: 'all', purpose: 'all', reported: 'all', district: 'all' };

/** Filter, then search (Hindi or English names work, see shelterLogic). `district` is a DUSIB slug or 'all'. */
export function filterShelters(list: readonly Shelter[], f: ShelterFilter): Shelter[] {
  const base = list.filter((s) =>
    (f.kind === 'all' || kindOf(s) === f.kind) &&
    (f.purpose === 'all' || purposeOf(s) === f.purpose) &&
    (f.district === 'all' || legacyOf(s).id === f.district) &&
    (f.reported === 'all' || (f.reported === 'yes') === (headCount(s.id) !== null)));
  if (!f.q.trim()) return base;
  return searchShelters(base, f.q).map((h) => h.option);
}

/** Percent text for a count against capacity; "unknown" never turns into 0. */
export const pctOf = (count: number, cap: number): number | null => (cap > 0 ? Math.round((count / cap) * 100) : null);

/** All shelters are options for the pickers and nearby lists, including the 200 with no published location. */
export function allShelterOptions(): Shelter[] {
  return SHELTERS.slice().sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------- places near a district or a shelter ---------- */

export interface Place { id: string; name: string; nameHi?: string | null; lat: number; lon: number; emergency?: boolean | null; govt?: boolean | null; phone?: string | null }
export interface PlaceLists { hospitals: Place[]; police: Place[]; food: Place[] }
let placesPromise: Promise<PlaceLists> | null = null;
/** The big OSM lists load on first use (own chunk), so the first paint stays small. */
export function loadPlaces(): Promise<PlaceLists> {
  placesPromise ??= Promise.all([
    import('../../../../data/hospitals.json'),
    import('../../../../data/police-stations.json'),
    import('../../../../data/food-points.json'),
  ]).then(([h, p, f]) => ({
    hospitals: (h as unknown as { items: Place[] }).items,
    police: (p as unknown as { items: Place[] }).items,
    food: (f as unknown as { items: Place[] }).items,
  }));
  return placesPromise;
}

/** Hospitals of a district, best tagged first (emergency yes, then government), then by name. */
export function rankHospitals(places: readonly Place[]): Place[] {
  const score = (p: Place) => (p.emergency === true ? 0 : p.govt === true ? 1 : p.emergency === false ? 3 : 2);
  return places.slice().sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}
