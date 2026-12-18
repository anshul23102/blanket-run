import { randomUUID } from 'node:crypto';
import { makeDocClient, TABLE_NAME } from '../src/table.js';
import { createRepo } from '../src/repo.js';

export const client = makeDocClient({ endpoint: process.env.DDB_ENDPOINT ?? 'http://localhost:8000', region: 'ap-south-1' });
export const repo = createRepo(client, TABLE_NAME);
export const id = (p: string) => `${p}-${randomUUID().slice(0, 8)}`;

export const baseNeed = (shelterId: string, blankets: number) => ({
  shelterId,
  remaining: { blanket: blankets },
  requested: { blanket: blankets },
  flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: blankets,
  source: 'app' as const,
});
