import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/reports.en.json';
import hi from '../src/i18n/reports.hi.json';
import { rp } from '../src/lib/reportsText';
import { sectionOf } from '../src/routes/Reports';
import { shouldStack } from '../src/lib/langPolicy';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

describe('Reports strings', () => {
  it('Hindi and English have the same keys and placeholders', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en)) expect(vars((hi as Record<string, string>)[k]!), k).toEqual(vars((en as Record<string, string>)[k]!));
  });
  it('Hindi is Devanagari, digits are Latin, nothing is empty', () => {
    for (const [k, v] of Object.entries(hi)) {
      expect(v.trim().length, k).toBeGreaterThan(0);
      expect(/[\u0900-\u097F]/.test(v), k).toBe(true);
      expect(/[\u0966-\u096F]/.test(v), k).toBe(false);
    }
  });
  it('fills in placeholders and falls back to English, then to the key', () => {
    expect(rp('en', 'rp.night_of', { date: '20 Dec' })).toBe('Night of 20 Dec');
    expect(rp('hi', 'rp.night_of', { date: '20 दिसंबर' })).toBe('20 दिसंबर की रात');
    expect(rp('en', 'rp.nope')).toBe('rp.nope');
  });
  it('shows one language by default: none of these keys is on the safety allow-list', () => {
    for (const k of Object.keys(en)) expect(shouldStack(k, undefined, false), k).toBe(false);
  });
});

describe('Reports routes', () => {
  it('maps the path after #/reports to a section', () => {
    expect(sectionOf([])).toMatchObject({ section: 'night', date: undefined });
    expect(sectionOf(['night', '2026-12-20'])).toMatchObject({ section: 'night', date: '2026-12-20' });
    expect(sectionOf(['night', 'garbage']).date).toBeUndefined();
    expect(sectionOf(['print'])).toMatchObject({ section: 'print', doc: 'token' });
    expect(sectionOf(['print', 'poster'])).toMatchObject({ section: 'print', doc: 'poster' });
    expect(sectionOf(['print', 'slip'])).toMatchObject({ section: 'print', doc: 'slip' });
    expect(sectionOf(['print', 'x']).doc).toBe('token');
    expect(sectionOf(['replay']).section).toBe('replay');
  });
});

describe('Help is short and safety first', () => {
  const help = src('routes/Help.tsx');
  it('keeps 112 and 14461, the fire and cold pair, the scripts, rescue cards, SOS, field cards and donate', () => {
    for (const s of ['HELPLINES.emergency', 'HELPLINES.dusib', 'FireWarning', 'HypoCheck', 'EmergencySheet', 'EscalationSection', 'RescueRoutes', 'SosBuilder', 'FieldCards', 'DonatePanel']) expect(help, s).toContain(s);
  });
  it('carries the nearby lookup and sends the long lists to the directory', () => {
    expect(help).toContain('#/directory');
    expect(help).toContain('<NearbyHelp />');
    for (const s of ['GoonjList', 'AlertBanner', 'TopBar', 'useTheme']) expect(help, s).not.toContain(s);
  });
  it('opens one section at a time', () => {
    expect(help).toMatch(/useState<SectionId \| null>/);
    expect(help).toContain('aria-expanded={open}');
  });
});
