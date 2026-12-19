// Fetch nearby-help data (hospitals, police stations, free-food points) for Delhi NCT from OpenStreetMap.
// Run: npx tsx scripts/fetch-osm.ts [--raw-dir <dir>] [--from-raw]
//
// Polite by design: ONE Overpass query per category (3 total), generic User-Agent, a pause between
// queries, one retry on one alternate public instance only if the main one fails. Raw responses go
// OUTSIDE the repo (default: the OS temp dir). Cleaned output goes to data/*.json.
// Data (c) OpenStreetMap contributors, ODbL 1.0. See data/OSM-ATTRIBUTION.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BBOX = '28.40,76.84,28.88,77.35'; // south,west,north,east: Delhi NCT
export const SOURCE = 'OpenStreetMap contributors (ODbL)';
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const USER_AGENT = 'BlanketRunHackathon/1.0 (research prototype)';

export type Kind = 'hospital' | 'police' | 'food';

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface NearbyPlace {
  id: string;
  name: string;
  nameHi?: string;
  lat: number;
  lon: number;
  kind: string;
  emergency?: boolean | null;
  govt?: boolean | null;
  phone?: string | null;
  openingHours?: string | null;
  source: string;
}

export const QUERIES: Record<Kind, string> = {
  hospital: `[out:json][timeout:90];nwr["amenity"="hospital"](${BBOX});out tags center;`,
  police: `[out:json][timeout:90];nwr["amenity"="police"](${BBOX});out tags center;`,
  food:
    `[out:json][timeout:120];(` +
    `nwr["amenity"="food_sharing"](${BBOX});` +
    `nwr["amenity"="social_facility"]["social_facility"~"^(soup_kitchen|food_bank)$"](${BBOX});` +
    `nwr["name"~"Atal|Jan Ahaar|langar",i](${BBOX});` +
    `);out tags center;`,
};

// "Atal" alone matches parks and schools, so it only counts next to a food word. Commercial tiffin services are not free food.
const FOOD_NAME = /Atal.*(canteen|rasoi|kitchen|aahar|ahaar)|(canteen|rasoi|kitchen).*Atal|Jan Ahaar|Gurudwara.*Langar|langar/i;
const NOT_FOOD = /tiffin|restaurant|cafe|dahi|bhalle/i;
/** Small facilities that are not a place to take an emergency. Kept in the file, labelled, so the UI can filter. */
const CLINIC_NAME = /dispens|clinic|polyclinic|\bPHC\b|health cent|mohalla|nursing home|maternity|diagnostic|dental|eye care/i;

const yn = (v: string | undefined): boolean | null => (v === 'yes' ? true : v === 'no' ? false : null);

/** Public-sector marker: operator:type or healthcare tags. Unknown stays null, never guessed. */
function govt(tags: Record<string, string>): boolean | null {
  const t = (tags['operator:type'] ?? '').toLowerCase();
  if (t === 'government' || t === 'public') return true;
  if (t === 'private' || t === 'community' || t === 'religious' || t === 'ngo' || t === 'charitable') return false;
  return null;
}

/**
 * A wrong number behind a call button is dangerous, so only numbers that are certainly complete are kept:
 * Delhi landlines (11 xxxx xxxx) and Gurugram/Noida landlines (124 / 120). Numbers without an area code
 * are dropped (the city cannot be guessed), as are incomplete numbers and mobiles (on a hospital or police
 * listing a mobile may belong to a person, not an office). Never invented; unknown is null.
 */
export function normalisePhone(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let d = raw.split(';')[0]!.replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('91')) d = d.slice(2); // country code (a 10-digit mobile never has 12+ digits)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1); // trunk prefix
  if (/^11\d{8}$/.test(d)) return `+91 11 ${d.slice(2, 6)} ${d.slice(6)}`;
  if (/^(124|120)\d{7}$/.test(d)) return `+91 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return null;
}

/** Phone only when tagged on the object, and only when it passes normalisePhone. */
function phone(tags: Record<string, string>): string | null {
  return normalisePhone(tags['phone'] ?? tags['contact:phone']);
}

const clean = (s: string | undefined): string | undefined => {
  const t = s?.replace(/\s+/g, ' ').trim();
  return t ? t : undefined;
};

export function foodKind(tags: Record<string, string>): string | null {
  if (tags['name'] && NOT_FOOD.test(tags['name'])) return null;
  if (tags['amenity'] === 'food_sharing') return 'food_sharing';
  if (tags['social_facility'] === 'soup_kitchen') return 'soup_kitchen';
  if (tags['social_facility'] === 'food_bank') return 'food_bank';
  if (tags['name'] && FOOD_NAME.test(tags['name'])) return /langar/i.test(tags['name']) ? 'langar' : 'named_scheme';
  return null;
}

/** Pure: Overpass elements -> cleaned places. Drops no-coordinate and (for food) non-matching entries. */
export function cleanElements(kind: Kind, elements: OsmElement[]): NearbyPlace[] {
  const out: NearbyPlace[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const id = `osm-${el.type}-${el.id}`;
    if (seen.has(id)) continue;
    const name = clean(tags['name']) ?? clean(tags['name:en']) ?? clean(tags['operator']);
    if (!name) continue; // an unnamed pin is not actionable
    // Individual doctors' practices are tagged as hospitals sometimes; they are people, not facilities.
    if (kind === 'hospital' && /^dr\.?\s/i.test(name) && !/hospital|clinic|nursing|cent(re|er)|institute|trust/i.test(name)) continue;
    const nameHi = clean(tags['name:hi']);
    const base: NearbyPlace = { id, name, ...(nameHi ? { nameHi } : {}), lat, lon, kind: kind, source: SOURCE };
    if (kind === 'hospital') {
      Object.assign(base, {
        kind: CLINIC_NAME.test(name) ? 'clinic' : tags['healthcare'] === 'hospital' || !tags['healthcare'] ? 'hospital' : tags['healthcare'],
        emergency: yn(tags['emergency']),
        govt: govt(tags),
        // Phone kept only for public hospitals or ones tagged as having emergency care; private listings are business numbers.
        phone: govt(tags) === true || yn(tags['emergency']) === true ? phone(tags) : null,
        openingHours: clean(tags['opening_hours']) ?? null,
      });
    } else if (kind === 'police') {
      Object.assign(base, { phone: phone(tags), openingHours: clean(tags['opening_hours']) ?? null });
    } else {
      const k = foodKind(tags);
      if (!k) continue;
      Object.assign(base, { kind: k, phone: null, openingHours: clean(tags['opening_hours']) ?? null });
    }
    seen.add(id);
    out.push(base);
  }
  return out.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

async function overpass(query: string): Promise<{ endpoint: string; json: { elements: OsmElement[]; osm3s?: { timestamp_osm_base?: string } } }> {
  let lastErr: unknown;
  for (const endpoint of ENDPOINTS) {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'user-agent': USER_AGENT, 'content-type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(150_000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return { endpoint, json: (await r.json()) as never };
    } catch (e) {
      lastErr = e;
      console.error(`overpass ${endpoint} failed: ${(e as Error).message}`);
    }
  }
  throw lastErr;
}

const FILES: Record<Kind, string> = { hospital: 'hospitals.json', police: 'police-stations.json', food: 'food-points.json' };
const NOTES: Record<Kind, string> = {
  hospital: 'Hospitals from OpenStreetMap. emergency=null means the tag is absent (unknown), not "no". Phones only if tagged on the object. Verify before launch against the official hospital registry.',
  police: 'Police stations from OpenStreetMap. Coverage of Delhi Police stations in OSM is incomplete and phones are rarely tagged; always show 112 and 1091. Replace with the official Delhi Police station list before launch.',
  food: 'Free-food points from OpenStreetMap: food_sharing, soup_kitchen, food_bank, plus names matching Atal/Jan Ahaar/langar. Opening hours are UNVERIFIED and meal times change; treat as leads to confirm, not promises.',
};

async function main() {
  const rawIdx = process.argv.indexOf('--raw-dir');
  const rawDir = rawIdx > 0 ? process.argv[rawIdx + 1]! : join(tmpdir(), 'blanket-run-osm-raw');
  mkdirSync(rawDir, { recursive: true });
  const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
  const fetchedAt = new Date().toISOString();
  for (const kind of ['hospital', 'police', 'food'] as Kind[]) {
    // --from-raw re-cleans saved responses without touching the network.
    const fromRaw = process.argv.includes('--from-raw');
    const { endpoint, json } = fromRaw
      ? { endpoint: 'saved raw response', json: JSON.parse(readFileSync(join(rawDir, `${kind}.raw.json`), 'utf8')) }
      : await overpass(QUERIES[kind]);
    if (!fromRaw) writeFileSync(join(rawDir, `${kind}.raw.json`), JSON.stringify(json));
    const items = cleanElements(kind, json.elements ?? []);
    const _meta = {
      note: NOTES[kind],
      source: SOURCE,
      licence: 'ODbL 1.0, https://www.openstreetmap.org/copyright',
      bbox: BBOX,
      fetchedAt: fromRaw ? (json.osm3s?.timestamp_osm_base ?? fetchedAt) : fetchedAt,
      osmBase: json.osm3s?.timestamp_osm_base ?? null,
      endpoint,
      rawElements: (json.elements ?? []).length,
      count: items.length,
    };
    writeFileSync(join(dataDir, FILES[kind]), JSON.stringify({ _meta, items }, null, 1) + '\n');
    console.log(`${kind}: ${(json.elements ?? []).length} raw -> ${items.length} cleaned (${endpoint})`);
    if (!fromRaw) await new Promise((r) => setTimeout(r, 5000)); // be polite between the three queries
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
