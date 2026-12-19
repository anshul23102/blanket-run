import { describe, it, expect } from 'vitest';
import { pickHeadline, activeOnly, smogKey, sampleAlert, type OfficialAlert } from '../src/lib/alerts';
import { RETENTION_DAYS, clearLocalData } from '../src/lib/privacy';

const a: OfficialAlert = { ...sampleAlert, headline: { en: 'Dense fog', hi: 'घना कोहरा' } };

describe('official alert helpers', () => {
  it('shows the headline in the reader\'s language, falling back to the other one', () => {
    expect(pickHeadline(a, 'hi')).toEqual({ text: 'घना कोहरा', lang: 'hi' });
    expect(pickHeadline(a, 'en')).toEqual({ text: 'Dense fog', lang: 'en' });
    expect(pickHeadline({ ...a, headline: { en: 'Only English' } }, 'hi')).toEqual({ text: 'Only English', lang: 'en' });
    expect(pickHeadline({ ...a, headline: {} }, 'en')).toEqual({ text: a.event, lang: 'en' });
  });
  it('hides expired alerts', () => {
    const live = { ...a, expiresAt: '2026-12-19T23:00:00+05:30' };
    expect(activeOnly([a, live], new Date('2026-12-19T12:00:00Z'))).toEqual([live]);
  });
  it('smog copy: severe air asks to prioritise the vulnerable, poor air asks for masks, fine air says nothing', () => {
    expect(smogKey({ level: 'severe', masks: true, prioritiseVulnerable: true })).toBe('smog.priority');
    expect(smogKey({ level: 'poor', masks: true, prioritiseVulnerable: false })).toBe('smog.mask');
    expect(smogKey({ level: 'ok', masks: false, prioritiseVulnerable: false })).toBeNull();
    expect(smogKey({ level: 'unknown', masks: false, prioritiseVulnerable: false })).toBeNull();
  });
});

describe('privacy', () => {
  it('states a retention period', () => {
    expect(RETENTION_DAYS).toBe(90);
  });
  it('clearLocalData removes br-* keys only', () => {
    const store = new Map<string, string>([['br-my-point', 'P1'], ['br-consent', '1'], ['other', 'keep']]);
    const ls = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null, removeItem: (k: string) => void store.delete(k) } as unknown as Storage;
    clearLocalData(ls);
    expect([...store.keys()]).toEqual(['other']);
  });
});
