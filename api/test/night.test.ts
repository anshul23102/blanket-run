import { describe, it, expect } from 'vitest';
import { createGetNight, simulatedNight } from '../src/night.js';
import type { NightResult } from '../src/cold-check.js';

const stored = (date: string, minTempC: number): NightResult =>
  ({ date, minTempC, departureC: null, wet: false, level: 'cold_wave', source: 'open-meteo' });
// 20:00 IST on 18 Dec 2026 -> cold-check night 2026-12-18
const NOW = new Date('2026-12-18T14:30:00.000Z');

describe('getNight (http) from the cold-check night store', () => {
  it('returns tonight\'s stored night, not simulated', async () => {
    const get = createGetNight({ get: async (d) => (d === '2026-12-18' ? stored(d, 3) : null), latest: async () => null });
    const n = await get(NOW);
    expect(n).toMatchObject({ date: '2026-12-18', minTempC: 3, simulated: false });
    expect(n.stale).toBeUndefined();
  });

  it('falls back to the latest stored night, marked stale', async () => {
    const get = createGetNight({ get: async () => null, latest: async () => stored('2026-12-16', 5) });
    expect(await get(NOW)).toMatchObject({ date: '2026-12-16', minTempC: 5, stale: true, simulated: false });
  });

  it('is simulated only when nothing is stored', async () => {
    const get = createGetNight({ get: async () => null, latest: async () => null });
    expect(await get(NOW)).toEqual(simulatedNight(NOW));
    expect((await get(NOW)).simulated).toBe(true);
  });

  it('does not hide store errors behind a simulated night', async () => {
    const get = createGetNight({ get: async () => { throw new Error('ddb down'); }, latest: async () => null });
    await expect(get(NOW)).rejects.toThrow('ddb down');
  });

  it('caches per night for cacheMs', async () => {
    let reads = 0;
    const get = createGetNight({ get: async (d) => { reads++; return stored(d, 3); }, latest: async () => null }, { cacheMs: 60_000 });
    await get(NOW); await get(NOW);
    expect(reads).toBe(1);
  });
});
