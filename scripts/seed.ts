/**
 * Loads the demo into a BlanketRun table: all DUSIB shelters, 6 collection points with stock,
 * 15 open needs (simulated, on real shelters) and the demo street clusters.
 *
 *   DDB_ENDPOINT=http://localhost:8000 TABLE_NAME=BlanketRun npx tsx scripts/seed.ts
 *   npx tsx scripts/seed.ts --dry-run          # prints the counts, touches nothing
 *   npx tsx scripts/seed.ts --seed 42          # a different (deterministic) demo
 *
 * Without DDB_ENDPOINT it writes to the AWS table in AWS_REGION (default ap-south-1).
 * Stock and needs go through the repo (api/src/repo.ts) so they get the same keys, GSI
 * entries and priority as live writes. Shelters and clusters are plain reference items.
 * No personal data: counts and opaque ids only.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { CollectionPoint, Shelter } from '../core/src/types.js';
import { priority } from '../core/src/rank.js';
import type { NeedInput, Repo } from '../api/src/repo.js';
import type { Cluster } from './types-extra.js';
import { DEFAULT_SEED, NIGHT_2026_01_15, genNeeds, genStock, mulberry32, type StockSpec } from './build-replay.js';

export interface SeedData {
  shelters: Shelter[];
  stock: StockSpec[];
  needs: (NeedInput & { id: string; priority: number })[];
  clusters: Cluster[];
}

export interface SeedCounts { shelters: number; points: number; needs: number; clusters: number }

export interface SeedDeps {
  repo: Pick<Repo, 'putStock' | 'upsertNeed'>;
  /** Writes one raw item (with PK/SK) to the table. */
  putItem(item: Record<string, unknown>): Promise<void>;
}

const NEEDS = 15;
const POINTS = 6;

/** Deterministic demo data; the same seed gives the same demo. */
export function buildSeed(shelters: Shelter[], points: CollectionPoint[], clusters: Cluster[], seed = DEFAULT_SEED): SeedData {
  const rng = mulberry32(seed);
  const stock = genStock(points.slice(0, POINTS), rng);
  const byId = new Map(shelters.map((s) => [s.id, s]));
  const needs = genNeeds(shelters, rng, NEEDS).map((spec, i) => {
    const id = `demo-need-${String(i + 1).padStart(2, '0')}`;
    const shelter = byId.get(spec.shelterId)!;
    const score = priority(
      { id, shelterId: spec.shelterId, remaining: spec.requested, requested: spec.requested, flags: spec.flags,
        peopleTonight: spec.peopleTonight, status: 'open', version: 1, createdAt: '', source: spec.source },
      shelter, NIGHT_2026_01_15);
    return {
      id, shelterId: spec.shelterId, remaining: { ...spec.requested }, requested: { ...spec.requested },
      flags: spec.flags, peopleTonight: spec.peopleTonight, source: spec.source, priority: score,
    };
  });
  return { shelters, stock, needs, clusters };
}

export const counts = (d: SeedData): SeedCounts =>
  ({ shelters: d.shelters.length, points: d.stock.length, needs: d.needs.length, clusters: d.clusters.length });

export async function runSeed(deps: SeedDeps, data: SeedData): Promise<SeedCounts> {
  for (const s of data.shelters) await deps.putItem({ PK: `SHELTER#${s.id}`, SK: 'META', entity: 'shelter', ...s });
  for (const c of data.clusters) await deps.putItem({ PK: `CLUSTER#${c.id}`, SK: 'META', entity: 'cluster', ...c });
  for (const s of data.stock) await deps.repo.putStock(s.pointId, s.counts);
  for (const n of data.needs) await deps.repo.upsertNeed(n);
  return counts(data);
}

function loadJson<T>(rel: string): T {
  return JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')) as T;
}

export async function main(argv = process.argv.slice(2)): Promise<SeedCounts> {
  const dryRun = argv.includes('--dry-run');
  const seedArg = argv.indexOf('--seed');
  const seed = seedArg >= 0 ? Number.parseInt(argv[seedArg + 1], 10) : DEFAULT_SEED;
  const data = buildSeed(
    loadJson<Shelter[]>('../data/shelters.json'),
    loadJson<CollectionPoint[]>('../data/collection-points.json'),
    loadJson<Cluster[]>('../data/clusters.json'),
    seed,
  );
  const table = process.env.TABLE_NAME ?? 'BlanketRun';
  const endpoint = process.env.DDB_ENDPOINT;

  if (dryRun) {
    const c = counts(data);
    console.log(`seed (dry run): would write to table ${table} at ${endpoint ?? 'AWS'}`, c);
    return c;
  }

  // Loaded lazily so --dry-run and the unit tests need neither AWS SDK nor a database.
  const { PutCommand } = await import('@aws-sdk/lib-dynamodb');
  const { makeDocClient, ensureTable } = await import('../api/src/table.js');
  const { createRepo } = await import('../api/src/repo.js');
  const client = makeDocClient({ endpoint });
  if (endpoint) await ensureTable(client, table); // DynamoDB Local only; AWS uses the CDK table
  const repo = createRepo(client, table);
  const c = await runSeed({ repo, putItem: async (Item) => { await client.send(new PutCommand({ TableName: table, Item })); } }, data);
  console.log(`seed: wrote to table ${table} at ${endpoint ?? 'AWS'}`, c);
  return c;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
