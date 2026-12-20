// Pure data for the dashboard: district heat, the saved DUSIB report, local text lookup. No React.
import occ from '../../data/dusib-occupancy.json';
import meta from '../../../../data/shelters-meta.json';
import en from '../../i18n/dashboard.en.json';
import hi from '../../i18n/dashboard.hi.json';
import type { Lang } from '../../i18n';
import { unitsOf } from '../../lib/board';
import type { BoardNeed } from '../../types';

type Dict = Record<string, string>;
const D: Record<Lang, Dict> = { en, hi };

/** Dashboard strings. A local lookup (i18n.tsx belongs to the language agent). `key.one` is used when vars.n is exactly 1. */
export function dt(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const d = D[lang];
  const k = vars && Number(vars.n) === 1 && `${key}.one` in d ? `${key}.one` : key;
  const s = d[k] ?? D.en[k] ?? D.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n: string) => (n in vars ? String(vars[n]) : `{${n}}`)) : s;
}

/** Thousands with a comma, as DUSIB's own tables print them. */
export const fmtN = (n: number): string => n.toLocaleString('en-US');

/* ---------- the saved DUSIB report ---------- */

export interface DusibNight { night: string; people: number; reporting: number; bedsOfReporting: number; partial: boolean }
export interface DusibStrip {
  /** Date of the saved report (YYYY-MM-DD). */
  savedOn: string;
  listed: number;
  bedsListed: number;
  /** Last night that is not marked partial; null if there is none. */
  latest: DusibNight | null;
  /** The newest night, even if partial. */
  newest: DusibNight | null;
  nights: DusibNight[];
  kinds: { tent: { locations: number; capacity: number }; permanent: { locations: number; capacity: number }; portaCabin: { locations: number; capacity: number }; other: { locations: number; capacity: number } };
  coordinatesKnown: number;
  source: string;
  note: string;
}

export function dusibStrip(): DusibStrip {
  const nights = (occ.nights as DusibNight[]).slice().sort((a, b) => a.night.localeCompare(b.night));
  const k = meta.tentsVersusPermanent;
  return {
    savedOn: occ.savedOn,
    listed: occ.listed,
    bedsListed: meta.totals.capacity,
    latest: [...nights].reverse().find((n) => !n.partial) ?? null,
    newest: nights[nights.length - 1] ?? null,
    nights,
    kinds: { tent: k.tent, permanent: k.permanent, portaCabin: k['porta-cabin'], other: k.other },
    coordinatesKnown: meta.totals.coordinatesKnown,
    source: occ.source,
    note: occ.note,
  };
}

/* ---------- districts ---------- */

/** The DUSIB district labels in our data: 11 districts plus "Unknown" (two shelters have no district in the source). */
export const DISTRICTS = ['New Delhi', 'Central', 'South East', 'North West', 'East', 'North East', 'West', 'Shahdara', 'South', 'South West', 'North', 'Unknown'] as const;
export type District = (typeof DISTRICTS)[number];

export const districtSlug = (d: string): string => d.toLowerCase().replace(/\s+/g, '-');
/** Shelters listed per district label (real, from the saved DUSIB list). */
export function listedIn(d: string): { locations: number; capacity: number } {
  const row = (meta.byDistrict as Record<string, { locations: number; capacity: number }>)[d];
  return row ?? { locations: 0, capacity: 0 };
}

export type Level = 0 | 1 | 2 | 3;
/** Items still short in a district to a level: 0 none, 1 under 15, 2 from 15, 3 from 40. Fixed cut-offs, so two nights compare. */
export function levelOf(units: number): Level {
  return units <= 0 ? 0 : units < 15 ? 1 : units < 40 ? 2 : 3;
}

export interface DistrictHeat { district: string; unmet: number; open: number; level: Level; listed: number }

/** Items still short per district, biggest first (ties: more open requests, then the fixed order). Every one of the 12 labels is present. */
export function districtHeat(needs: BoardNeed[], districtOfSpot: (id: string) => string): DistrictHeat[] {
  const rows = new Map<string, DistrictHeat>(DISTRICTS.map((d) => [d, { district: d, unmet: 0, open: 0, level: 0, listed: listedIn(d).locations }]));
  for (const n of needs) {
    if (n.status !== 'open') continue;
    const u = unitsOf(n.remaining);
    if (u <= 0) continue;
    const raw = districtOfSpot(n.shelterId);
    const key = rows.has(raw) ? raw : 'Unknown';
    const r = rows.get(key)!;
    r.unmet += u;
    r.open += 1;
  }
  for (const r of rows.values()) r.level = levelOf(r.unmet);
  return [...rows.values()].sort((a, b) => b.unmet - a.unmet || b.open - a.open || DISTRICTS.indexOf(a.district as District) - DISTRICTS.indexOf(b.district as District));
}
