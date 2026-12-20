/**
 * Cleans the DUSIB night-shelter list (parsed from delhishelterboard.in/night-shelter/map/)
 * into data/shelters.json. Fixes swapped lat/lon, marks out-of-Delhi points as unknown,
 * and never carries caretaker phone numbers.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import type { Shelter, ShelterKind, ShelterPurpose } from '../core/src/types.js';

const DELHI = { latMin: 28.4, latMax: 28.9, lonMin: 76.8, lonMax: 77.4 };

const PURPOSES: Record<string, ShelterPurpose> = {
  general: 'general',
  women: 'women',
  families: 'family',
  children: 'children',
  'disabled person': 'disabled',
  'drug addicts': 'deaddiction',
  'recovery shelter': 'recovery',
};

const inDelhi = (lat: number, lon: number) =>
  lat >= DELHI.latMin && lat <= DELHI.latMax && lon >= DELHI.lonMin && lon <= DELHI.lonMax;

const OFFICIAL_DISTRICTS = [
  'Central', 'East', 'New Delhi', 'North', 'North East', 'North West',
  'Shahdara', 'South', 'South East', 'South West', 'West',
];
/** Spelling variants seen in DUSIB exports mapped to the official 11. Anything else becomes 'Unknown'. */
const DISTRICT_ALIASES: Record<string, string> = {
  'new-delhi': 'New Delhi', 'north-east': 'North East', 'north-west': 'North West',
  'south-east': 'South East', 'south-west': 'South West', 'shahadra': 'Shahdara',
};

export function normaliseDistrict(raw: string | undefined): string {
  const t = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return 'Unknown';
  const hit = OFFICIAL_DISTRICTS.find((d) => d.toLowerCase() === t.toLowerCase());
  return hit ?? DISTRICT_ALIASES[t.toLowerCase().replace(/\s+/g, '-')] ?? 'Unknown';
}

export function kindOf(type: string | undefined): ShelterKind | undefined {
  const t = (type ?? '').trim().toLowerCase();
  if (!t) return undefined;
  if (t === 'tent') return 'tent';
  if (t === 'porta cabin') return 'porta-cabin';
  if (t === 'rcc building') return 'permanent';
  return 'other'; // temporary building, summer shelter, special drive
}

/** "Reported by APX On 18/12/2026  At 10:38:37 am" -> "2026-12-18". Organisation initials are never kept. */
export function reportDate(s: string | undefined): string | undefined {
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s ?? '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export function cleanRow(row: Record<string, string>): Shelter {
  let lat = Number.parseFloat(row.lat);
  let lon = Number.parseFloat(row.lon);
  if (!inDelhi(lat, lon) && inDelhi(lon, lat)) [lat, lon] = [lon, lat];
  const known = Number.isFinite(lat) && Number.isFinite(lon) && inDelhi(lat, lon);
  const kind = kindOf(row.type);
  const agency = row.agency?.replace(/\s+/g, ' ').trim();
  const out: Shelter = {
    id: `S${row.ns_code}`,
    name: row.name.replace(/[(),.]/g, ' ').replace(/\s+/g, ' ').trim(),
    district: normaliseDistrict(row.revenue_district),
    purpose: PURPOSES[row.purpose.trim().toLowerCase()] ?? 'other',
    capacity: Number.parseInt(row.capacity, 10) || 0,
    lat: known ? lat : null,
    lon: known ? lon : null,
    locationKnown: known,
  };
  if (kind) out.kind = kind;
  if (row.division?.trim()) out.division = row.division.trim();
  if (agency) out.agency = agency;
  return out;
}

function main() {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const dir = `${here}../docs/research/data`;
  const rows = parse(readFileSync(`${dir}/dusib_shelters_live_2026-12-19.csv`, 'utf8'), { columns: true, skip_empty_lines: true }) as Record<string, string>[];
  const occ = parse(readFileSync(`${dir}/dusib_occupancy_2026-12-18.csv`, 'utf8'), { columns: true, skip_empty_lines: true }) as Record<string, string>[];
  const last = new Map(occ.map((o) => [o.ns_code, reportDate(o.last_report)]));
  const shelters = rows.map((r) => {
    const s = cleanRow(r);
    const d = last.get(r.ns_code);
    s.reported = !!d;
    if (d) s.lastReported = d;
    return s;
  });
  writeFileSync(`${here}../data/shelters.json`, JSON.stringify(shelters, null, 1));
  const unknown = shelters.filter((s) => !s.locationKnown).length;
  console.log(`shelters: ${shelters.length}, location unknown: ${unknown}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
