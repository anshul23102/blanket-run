import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { translate } from '../src/i18n';

const dir = new URL('../src/i18n/', import.meta.url);
const load = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Record<string, string>;
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Wave 2 strings', () => {
  const en = load('wave2.en.json');
  const hi = load('wave2.hi.json');
  it('Hindi and English have exactly the same keys', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
  });
  it('no empty strings, and Hindi really is Devanagari', () => {
    for (const [k, v] of Object.entries(hi)) {
      expect(v.trim().length, k).toBeGreaterThan(0);
      expect(/[\u0900-\u097F]/.test(v), k).toBe(true);
    }
    for (const [k, v] of Object.entries(en)) expect(v.trim().length, k).toBeGreaterThan(0);
  });
  it('both languages use the same {placeholders}', () => {
    for (const k of Object.keys(en)) expect(vars(hi[k]!), k).toEqual(vars(en[k]!));
  });
  it('digits are Latin in both (research/07 rule 8)', () => {
    for (const v of [...Object.values(en), ...Object.values(hi)]) expect(/[\u0966-\u096F]/.test(v)).toBe(false);
  });
  it('the privacy line and the print line say what the brief says', () => {
    expect(translate('en', 'home.privacy')).toBe('We count blankets, not people. No names, no faces, no ID. Nothing is shared with the police or any enforcement agency.');
    expect(translate('en', 'report.counts_only')).toBe('Counts only. Not an 80G certificate.');
  });
  it('every i18n file is valid JSON with string values', () => {
    for (const f of readdirSync(dir)) if (f.endsWith('.json')) for (const v of Object.values(load(f))) expect(typeof v).toBe('string');
  });
});
