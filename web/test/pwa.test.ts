import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DISMISS_MS, dismiss, installMode, isIos, wasDismissed } from '../src/lib/install';
import { queueKey, tp } from '../src/lib/pwaText';
import hi from '../src/i18n/pwa.hi.json';
import en from '../src/i18n/pwa.en.json';

const swSrc = readFileSync(new URL('../public/sw-extra.js', import.meta.url), 'utf8');
const sw = new Function(`${swSrc}; return { brRouteFor };`)() as { brRouteFor: (k?: string) => string };

describe('notificationclick routing', () => {
  it('routes by kind', () => {
    expect(sw.brRouteFor('redirect')).toBe('/#/volunteer');
    expect(sw.brRouteFor('official')).toBe('/#/');
    expect(sw.brRouteFor('app')).toBe('/#/');
    expect(sw.brRouteFor(undefined)).toBe('/#/');
  });
  it('closes the notification and focuses or opens a window', () => {
    const src = readFileSync(new URL('../public/sw-extra.js', import.meta.url), 'utf8');
    expect(src).toContain('event.notification.close()');
    expect(src).toContain('c.focus()');
    expect(src).toContain('openWindow');
  });
});

describe('install hint logic', () => {
  it('picks the mode', () => {
    expect(installMode({ standalone: false, dismissed: false, hasEvent: true, ios: false })).toBe('android');
    expect(installMode({ standalone: false, dismissed: false, hasEvent: false, ios: true })).toBe('ios');
    expect(installMode({ standalone: true, dismissed: false, hasEvent: true, ios: false })).toBe('none');
    expect(installMode({ standalone: false, dismissed: true, hasEvent: true, ios: false })).toBe('none');
    expect(installMode({ standalone: false, dismissed: false, hasEvent: false, ios: false })).toBe('none');
  });
  it('detects iOS incl. iPadOS', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe(true);
    expect(isIos('Mozilla/5.0 (Linux; Android 13)', 5)).toBe(false);
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 0)).toBe(false);
  });
  it('remembers a dismissal for 7 days', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(wasDismissed(1000, store)).toBe(false);
    dismiss(1000, store);
    expect(wasDismissed(1000 + DISMISS_MS - 1, store)).toBe(true);
    expect(wasDismissed(1000 + DISMISS_MS + 1, store)).toBe(false);
  });
});

describe('pwa strings', () => {
  it('hi and en have the same keys, no blanks', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const v of [...Object.values(hi), ...Object.values(en)]) expect(v.trim()).not.toBe('');
  });
  it('queue text', () => {
    expect(tp('hi', queueKey(3), { n: 3 })).toContain('3');
    expect(queueKey(0)).toBe('pwa.off_queue_zero');
    expect(queueKey(1)).toBe('pwa.off_queue_one');
  });
});
