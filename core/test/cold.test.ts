import { describe, it, expect } from 'vitest';
import { coldLevel } from '../src/cold.js';

describe('coldLevel (IMD plains rules)', () => {
  it('actual min <= 2C is a severe cold wave', () => {
    expect(coldLevel(2.0, null)).toBe('severe_cold_wave');
  });
  it('actual min <= 4C is a cold wave', () => {
    expect(coldLevel(3.9, null)).toBe('cold_wave');
  });
  it('min <= 10C with departure <= -4.5 is a cold wave', () => {
    expect(coldLevel(9, -5)).toBe('cold_wave');
  });
  it('min <= 10C with departure <= -6.4 is a severe cold wave', () => {
    expect(coldLevel(9, -6.5)).toBe('severe_cold_wave');
  });
  it('min <= 10C with a small departure is cold', () => {
    expect(coldLevel(9, -3)).toBe('cold');
  });
  it('12C with no departure is normal', () => {
    expect(coldLevel(12, null)).toBe('normal');
  });
  it('a large departure above 10C is only cold, never a cold wave', () => {
    expect(coldLevel(11, -7)).toBe('cold');
  });
});
