/**
 * Offline-safe: builds data/shelters-meta.json from the saved DUSIB export and the cleaned
 * data/shelters.json. Makes no network calls. Run `npm run clean-shelters` first.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import type { Shelter } from '../core/src/types.js';

export const SOURCE = {
  file: 'docs/research/data/dusib_shelters_live_2026-12-19.csv',
  occupancyFile: 'docs/research/data/dusib_occupancy_2026-12-18.csv',
  origin: 'https://delhishelterboard.in/night-shelter/map/ (saved copy)',
  date: '2026-12-19',
};

const count = <T>(xs: T[], key: (x: T) => string) => {
  const m: Record<string, { locations: number; capacity: number }> = {};
  for (const x of xs) {
    const k = key(x);
    m[k] ??= { locations: 0, capacity: 0 };
    m[k].locations += 1;
    m[k].capacity += (x as unknown as Shelter).capacity;
  }
  return Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));
};

export function buildMeta(shelters: Shelter[], rawDistricts: string[]) {
  const variants: Record<string, number> = {};
  for (const d of rawDistricts) variants[d || '(blank)'] = (variants[d || '(blank)'] ?? 0) + 1;
  const tents = shelters.filter((s) => s.kind === 'tent');
  return {
    source: SOURCE,
    totals: {
      locations: shelters.length,
      capacity: shelters.reduce((a, s) => a + s.capacity, 0),
      coordinatesKnown: shelters.filter((s) => s.locationKnown).length,
      coordinatesUnknown: shelters.filter((s) => !s.locationKnown).length,
      reportedInOccupancyExport: shelters.filter((s) => s.reported).length,
    },
    tentsVersusPermanent: {
      tent: count(tents, () => 'tent').tent,
      ...Object.fromEntries(
        ['permanent', 'porta-cabin', 'other'].map((k) => [k, count(shelters.filter((s) => s.kind === k), () => k)[k]]),
      ),
    },
    byDistrict: count(shelters, (s) => s.district),
    byPurpose: count(shelters, (s) => s.purpose),
    byKind: count(shelters, (s) => s.kind ?? 'unknown'),
    byAgency: count(shelters, (s) => s.agency ?? 'unknown'),
    districtSpellingsInSource: variants,
    unplacedDistrict: shelters.filter((s) => s.district === 'Unknown').map((s) => s.id),
    noCoordinatesNote: 'Coordinates are never guessed. Locations without them are listed by name only.',
  };
}

function main() {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const shelters = JSON.parse(readFileSync(`${here}../data/shelters.json`, 'utf8')) as Shelter[];
  const rows = parse(readFileSync(`${here}../${SOURCE.file}`, 'utf8'), { columns: true, skip_empty_lines: true }) as Record<string, string>[];
  const meta = buildMeta(shelters, rows.map((r) => r.revenue_district));
  writeFileSync(`${here}../data/shelters-meta.json`, JSON.stringify(meta, null, 1) + '\n');
  console.log(JSON.stringify(meta.totals), meta.tentsVersusPermanent);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
