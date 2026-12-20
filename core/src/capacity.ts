import type { Counts, Shelter } from './types.js';

/** Counts far above what the shelter can hold are held for a coordinator (not ranked for volunteers). Shared by POST /needs and the Telegram save. */
export function overCapacity(shelter: Shelter, counts: Counts, peopleTonight: number): boolean {
  const cap = shelter.capacity;
  if (!(cap > 0)) return false;
  return Object.values(counts).some((v) => (v ?? 0) > 2 * cap) || peopleTonight > 1.5 * cap;
}
