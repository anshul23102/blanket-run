import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { holdPct, holdState, isNight, peopleCovered, vt, RELEASE_REASONS, UNDO_MS } from '../src/components/RunFlow';
import en from '../src/i18n/volunteer2.en.json';
import hi from '../src/i18n/volunteer2.hi.json';

const src = (n: string) => readFileSync(new URL(`../src/${n}`, import.meta.url), 'utf8');

describe('volunteer2 strings', () => {
  it('same keys and placeholders in Hindi and English, none empty', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(en[k].length, k).toBeGreaterThan(0);
      expect(ph(hi[k]), k).toBe(ph(en[k]));
      expect(hi[k], k).toMatch(/[\u0900-\u097F]/);
    }
  });
  it('picks .one for exactly 1, interpolates, and falls back to English', () => {
    expect(vt('en', 'v2.done_people', { n: 1 })).toMatch(/1 item is/);
    expect(vt('en', 'v2.done_people', { n: 7 })).toMatch(/7 items are/);
    expect(vt('hi', 'v2.hold_bar', { n: 9 })).toContain('9');
  });
  it('the release reasons ask for nothing personal', () => {
    for (const r of RELEASE_REASONS) expect(en[`v2.reason_${r}` as keyof typeof en]).toBeTruthy();
    expect(JSON.stringify(en)).not.toMatch(/phone number|your name|aadhaar/i);
  });
  it('the hold note is honest: no extend, no cancel message', () => {
    expect(en['v2.hold_warn_body']).toMatch(/cannot be extended/);
    expect(en['v2.release_note']).toMatch(/no cancel message/);
  });
});

describe('hold timer', () => {
  it('warns at 10 minutes or less, not before', () => {
    expect(holdState(11)).toBe('soon');
    expect(holdState(10)).toBe('urgent');
    expect(holdState(1)).toBe('urgent');
    expect(holdState(0)).toBe('over');
    expect(holdState(30)).toBe('ok');
  });
  it('bar is clamped 0 to 100 of 45 minutes', () => {
    expect(holdPct(45)).toBe(100);
    expect(holdPct(90)).toBe(100);
    expect(holdPct(0)).toBe(0);
    expect(holdPct(9)).toBe(20);
  });
  it('undo window is a few seconds', () => expect(UNDO_MS).toBeGreaterThanOrEqual(5000));
});

describe('night and coverage', () => {
  it('night is 8 PM to 6 AM local', () => {
    const at = (h: number) => new Date(2026, 11, 19, h, 0).getTime();
    expect(isNight(at(20))).toBe(true);
    expect(isNight(at(2))).toBe(true);
    expect(isNight(at(6))).toBe(false);
    expect(isNight(at(14))).toBe(false);
  });
  it('people covered is the street count when counted, else one per item', () => {
    expect(peopleCovered(5)).toBe(5);
    expect(peopleCovered(5, 3)).toBe(3);
  });
});

describe('Runs route wiring (was routes/Volunteer.tsx)', () => {
  // The run flow moved from routes/Volunteer.tsx to routes/Runs.tsx plus components/runs/*; the same rules are checked there.
  const v = ['routes/Runs.tsx', 'components/runs/ActiveRun.tsx', 'components/runs/CoordRuns.tsx', 'components/runs/RunRows.tsx'].map((f) => src(f)).join('\n');
  it('delivering no longer needs a confirm sheet (one tap plus undo)', () => {
    expect(v).not.toMatch(/confirmDeliver/);
    expect(v).toMatch(/onDeliver=\{\(\) => markDelivered\(active\)\}/);
  });
  it('uses no endpoint that does not exist', () => {
    expect(v).not.toMatch(/api\.(release|extend|cancel)/);
  });
  it('English place names carry lang="en"', () => {
    expect(v).toMatch(/<En>\{pointName\(pointId\)\}<\/En>/);
  });
  it('low-battery mode skips the wake lock', () => expect(v).toMatch(/lp\.low \|\| !\('wakeLock'/));
});
