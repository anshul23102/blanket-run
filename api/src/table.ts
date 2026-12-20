// Single-table layout for BlanketRun: key builders, client factory, table creation.
//
//   SHELTER#id     / META
//   POINT#id       / STOCK                GSI1PK STOCK          GSI1SK <pointId>
//   NEED#id        / META                 GSI1PK NEEDS#open|closed  GSI1SK <priority 000-100>#<id>
//   CLAIM#id       / META                 GSI1PK VOL#<volunteerId>  GSI1SK <createdAt>#<id>
//                                         GSI2PK CLAIMS#active GSI2SK <expiresAt>#<id>  (sparse: held/picked only)
//   VOLACTIVE#<volunteerId> / META        active claim counter (cap of 3, in the claim transaction)
//   TOKEN#<code>   / META                 revoked token card (tokens.ts)
//   EVENT#yyyy-mm-dd / <iso>#<uuid>       audit log (date is the Delhi/IST date)
//   SNAP#<night>   / <HH>                 hourly unmet-need snapshot (IST hour), counts only; ttl 400 days (snapshot.ts)
//   NIGHT#date     / META                 GSI1PK NIGHTS         GSI1SK <date>        (cold-check.ts)
//   CLUSTER#id     / META                 GSI1PK CLUSTERS       GSI1SK <id>          (cluster-store.ts)
//   COVER#<night>  / <clusterId>#<coverageId>   coverage logged at a street cluster (counts only)
//   COVERID#<coverageId> / META           idempotency guard for a coverage record
//   SIGHT#<night>  / <clusterId>#<sightingId>   a sighting (eviction/moved/cleared); counts only, no author
//
// GSI2 is sparse: only claims that are still en route carry GSI2PK, so "active claims" is one
// query over a handful of items instead of a scan.
//
// No personal data is stored: shelters, points, needs and claims carry counts and opaque ids only.
import {
  DynamoDBClient, CreateTableCommand, DescribeTableCommand, UpdateTableCommand, UpdateTimeToLiveCommand, ResourceInUseException,
  type GlobalSecondaryIndex,
} from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export const TABLE_NAME = process.env.TABLE_NAME ?? 'BlanketRun';
export const GSI1 = 'GSI1';
export const GSI2 = 'GSI2';
export const ACTIVE_CLAIMS_PK = 'CLAIMS#active';
/** Audit events, coverage and snapshots live a whole winter (15 Nov - 15 Mar is 120 nights) and then some. */
export const EVENT_TTL_DAYS = 400;

export const keys = {
  shelter: (id: string) => ({ PK: `SHELTER#${id}`, SK: 'META' }),
  stock: (pointId: string) => ({ PK: `POINT#${pointId}`, SK: 'STOCK' }),
  need: (id: string) => ({ PK: `NEED#${id}`, SK: 'META' }),
  claim: (id: string) => ({ PK: `CLAIM#${id}`, SK: 'META' }),
  /** Counter of a volunteer's claims still en route (held, picked or redirected); see repo.claim. */
  volActive: (volunteerId: string) => ({ PK: `VOLACTIVE#${volunteerId}`, SK: 'META' }),
  eventPk: (date: string) => `EVENT#${date}`,
  cluster: (id: string) => ({ PK: `CLUSTER#${id}`, SK: 'META' }),
  coverPk: (night: string) => `COVER#${night}`,
  coverSk: (clusterId: string, coverageId: string) => `${clusterId}#${coverageId}`,
  sightPk: (night: string) => `SIGHT#${night}`,
  coverGuard: (coverageId: string) => ({ PK: `COVERID#${coverageId}`, SK: 'META' }),
};

export const gsi = {
  stock: (pointId: string) => ({ GSI1PK: 'STOCK', GSI1SK: pointId }),
  need: (status: 'open' | 'closed', priority: number, id: string) => ({
    GSI1PK: `NEEDS#${status}`,
    GSI1SK: `${String(Math.max(0, Math.min(100, Math.round(priority)))).padStart(3, '0')}#${id}`,
  }),
  volunteer: (volunteerId: string, createdAt: string, id: string) => ({ GSI1PK: `VOL#${volunteerId}`, GSI1SK: `${createdAt}#${id}` }),
  activeClaim: (expiresAt: string, id: string) => ({ GSI2PK: ACTIVE_CLAIMS_PK, GSI2SK: `${expiresAt}#${id}` }),
  cluster: (id: string) => ({ GSI1PK: 'CLUSTERS', GSI1SK: id }),
};

/** Storage-only attributes that never leak into domain objects. */
const INTERNAL = new Set(['PK', 'SK', 'GSI1PK', 'GSI1SK', 'GSI2PK', 'GSI2SK', 'ttl', 'entity', 'claimIds', 'confirmIds', 'detached', 'priority', 'deliveredAt', 'pickedAt']);

export function strip<T>(item: Record<string, unknown>, extraDrop: string[] = []): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(item)) if (!INTERNAL.has(k) && !extraDrop.includes(k)) out[k] = v;
  return out as T;
}

/** Delhi date (IST, UTC+5:30) for the audit log partition: a cold night spans UTC midnight. */
export function istDate(d: Date): string {
  return new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export interface ClientOptions { endpoint?: string; region?: string }

export function makeDocClient(opts: ClientOptions = {}): DynamoDBDocumentClient {
  const endpoint = opts.endpoint ?? process.env.DDB_ENDPOINT;
  const raw = new DynamoDBClient({
    region: opts.region ?? process.env.AWS_REGION ?? 'ap-south-1',
    // The SDK's defaults wait without limit and retry 3 times. A hung socket would otherwise hold a Lambda slot
    // (the account allows very few) until the function timeout. Sockets are kept alive by the SDK's Node handler.
    maxAttempts: 3,
    requestHandler: { connectionTimeout: 2_000, requestTimeout: 5_000 },
    ...(endpoint ? { endpoint, credentials: { accessKeyId: 'local', secretAccessKey: 'local' } } : {}),
  });
  return DynamoDBDocumentClient.from(raw, { marshallOptions: { removeUndefinedValues: true } });
}

const gsiDef = (name: string, pk: string, sk: string): GlobalSecondaryIndex => ({
  IndexName: name,
  KeySchema: [{ AttributeName: pk, KeyType: 'HASH' }, { AttributeName: sk, KeyType: 'RANGE' }],
  Projection: { ProjectionType: 'ALL' },
});
const ATTRS = ['PK', 'SK', 'GSI1PK', 'GSI1SK', 'GSI2PK', 'GSI2SK'].map((AttributeName) => ({ AttributeName, AttributeType: 'S' as const }));

async function waitActive(client: DynamoDBClient, table: string) {
  for (let i = 0; i < 100; i++) {
    const d = await client.send(new DescribeTableCommand({ TableName: table }));
    const busy = d.Table?.TableStatus !== 'ACTIVE' || (d.Table?.GlobalSecondaryIndexes ?? []).some((g) => g.IndexStatus && g.IndexStatus !== 'ACTIVE');
    if (!busy) return d.Table!;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`table ${table} did not become ACTIVE`);
}

/**
 * Creates the table if missing (DynamoDB Local / tests). Production uses the CDK stack.
 * An older local table without GSI2 gets it added in place.
 */
export async function ensureTable(doc: DynamoDBClient | DynamoDBDocumentClient, table = TABLE_NAME): Promise<void> {
  // The document client forwards plain DynamoDB commands unchanged.
  const client = doc as DynamoDBClient;
  try {
    await client.send(new CreateTableCommand({
      TableName: table,
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: ATTRS,
      KeySchema: [{ AttributeName: 'PK', KeyType: 'HASH' }, { AttributeName: 'SK', KeyType: 'RANGE' }],
      GlobalSecondaryIndexes: [gsiDef(GSI1, 'GSI1PK', 'GSI1SK'), gsiDef(GSI2, 'GSI2PK', 'GSI2SK')],
    }));
    try {
      await client.send(new UpdateTimeToLiveCommand({ TableName: table, TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true } }));
    } catch { /* TTL is garbage collection only; ignore where unsupported */ }
  } catch (e) {
    if (!(e instanceof ResourceInUseException) && (e as Error).name !== 'ResourceInUseException') throw e;
  }
  const t = await waitActive(client, table);
  if (!(t.GlobalSecondaryIndexes ?? []).some((g) => g.IndexName === GSI2)) {
    try {
      await client.send(new UpdateTableCommand({
        TableName: table,
        AttributeDefinitions: ATTRS.filter((a) => a.AttributeName.startsWith('GSI2')),
        GlobalSecondaryIndexUpdates: [{ Create: gsiDef(GSI2, 'GSI2PK', 'GSI2SK') }],
      }));
    } catch (e) {
      // Another process (parallel test worker) added it first.
      if ((e as Error).name !== 'ResourceInUseException' && !/already exists/i.test((e as Error).message)) throw e;
    }
    await waitActive(client, table);
  }
}
