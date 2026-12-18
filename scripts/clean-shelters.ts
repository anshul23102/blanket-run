/**
 * Cleans the DUSIB night-shelter list (parsed from delhishelterboard.in/night-shelter/map/)
 * into data/shelters.json. Fixes swapped lat/lon, marks out-of-Delhi points as unknown,
 * and never carries caretaker phone numbers.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import type { Shelter, ShelterPurpose } from '../core/src/types.js';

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

export function cleanRow(row: Record<string, string>): Shelter {
  let lat = Number.parseFloat(row.lat);
  let lon = Number.parseFloat(row.lon);
  if (!inDelhi(lat, lon) && inDelhi(lon, lat)) [lat, lon] = [lon, lat];
  const known = Number.isFinite(lat) && Number.isFinite(lon) && inDelhi(lat, lon);
  return {
    id: `S${row.ns_code}`,
    name: row.name.replace(/\s+/g, ' ').trim(),
    district: row.revenue_district.trim(),
    purpose: PURPOSES[row.purpose.trim().toLowerCase()] ?? 'other',
    capacity: Number.parseInt(row.capacity, 10) || 0,
    lat: known ? lat : null,
    lon: known ? lon : null,
    locationKnown: known,
  };
}

function main() {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const csv = readFileSync(`${here}../../research/data/dusib_shelters_only.csv`, 'utf8');
  const rows = parse(csv, { columns: true, skip_empty_lines: true }) as Record<string, string>[];
  const shelters = rows.map(cleanRow);
  writeFileSync(`${here}../data/shelters.json`, JSON.stringify(shelters, null, 1));
  const unknown = shelters.filter((s) => !s.locationKnown).length;
  console.log(`shelters: ${shelters.length}, location unknown: ${unknown}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
