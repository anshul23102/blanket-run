import type { ColdNight } from './types.js';

/**
 * IMD cold-wave rules for the plains (Delhi), applied to tonight's minimum.
 *
 * - severe_cold_wave: min <= 10C AND (actual min <= 2C OR departure from normal <= -6.4C)
 * - cold_wave:        min <= 10C AND (actual min <= 4C OR departure <= -4.5C)
 * - cold:             min <= 10C, or departure <= -3C
 * - normal:           otherwise
 *
 * departureC is null when the normal for the day is not known; then only the
 * actual-minimum rules apply.
 */
export function coldLevel(minTempC: number, departureC: number | null): ColdNight['level'] {
  const dep = departureC ?? 0;
  if (minTempC <= 10) {
    if (minTempC <= 2 || dep <= -6.4) return 'severe_cold_wave';
    if (minTempC <= 4 || dep <= -4.5) return 'cold_wave';
    return 'cold';
  }
  if (dep <= -3) return 'cold';
  return 'normal';
}
