// Vitest globalSetup for the api project: makes sure DynamoDB Local is reachable on
// DDB_ENDPOINT (default http://localhost:8000) and creates the BlanketRun table.
// If nothing is listening and the jar is present, it starts DynamoDB Local itself.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeDocClient, ensureTable, TABLE_NAME } from '../src/table.js';

const ENDPOINT = process.env.DDB_ENDPOINT ?? 'http://localhost:8000';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let child: ChildProcess | undefined;

async function reachable(): Promise<boolean> {
  try { await fetch(ENDPOINT, { method: 'GET' }); return true; } catch { return false; }
}

export async function setup(): Promise<void> {
  process.env.DDB_ENDPOINT = ENDPOINT;
  if (!(await reachable())) {
    if (!existsSync(`${ROOT}dynamodb-local/DynamoDBLocal.jar`)) {
      throw new Error(`DynamoDB Local is not running at ${ENDPOINT}. Run: bash scripts/ddb-local.sh &`);
    }
    child = spawn('bash', [`${ROOT}scripts/ddb-local.sh`], { stdio: 'ignore' });
    for (let i = 0; i < 100 && !(await reachable()); i++) await new Promise((r) => setTimeout(r, 200));
    if (!(await reachable())) throw new Error('DynamoDB Local failed to start');
  }
  await ensureTable(makeDocClient({ endpoint: ENDPOINT, region: 'ap-south-1' }), TABLE_NAME);
}

export async function teardown(): Promise<void> {
  child?.kill();
}
