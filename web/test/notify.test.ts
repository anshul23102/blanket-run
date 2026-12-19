import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  nt, permissionState, enableNotifications, isOptedIn, disableNotifications, recordAlert, recordRedirect, recordOfficialAlerts,
  getAlerts, markAllRead, clearAlerts, flushNotifications, notificationText, unreadCount, MAX_ENTRIES, VIBRATE_EXTREME, VIBRATE_NORMAL,
  _resetNotifyCache, type NotifyEnv,
} from '../src/notify';
import { sampleAlert } from '../src/lib/alerts';
import { urgentRole } from '../src/components/AlertBanner';
import { markAnnounced, wasAnnounced } from '../src/live';
import hiN from '../src/i18n/notify.hi.json';
import enN from '../src/i18n/notify.en.json';
import hi from '../src/i18n/notify.hi.json';
import en from '../src/i18n/notify.en.json';

function mem() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; }
function mkEnv(over: Partial<NotifyEnv> & { perm?: string } = {}) {
  const shown: { title: string; o: any }[] = [];
  const vib: number[][] = [];
  const Notif: any = function (this: any, t: string, o: any) { shown.push({ title: t, o }); };
  Notif.permission = over.perm ?? 'default';
  Notif.requestPermission = vi.fn(async () => { Notif.permission = 'granted'; return 'granted'; });
  const env: NotifyEnv = { storage: mem(), notification: Notif, vibrate: (p) => { vib.push(p); return true; }, visible: () => false, lang: () => 'hi', now: () => Date.parse('2026-12-19T12:00:00Z'), ...over };
  return { env, shown, vib, Notif };
}
beforeEach(() => _resetNotifyCache());

describe('notify strings', () => {
  it('hindi and english have the same keys', () => { expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort()); });
  it('fills variables', () => { expect(nt('en', 'notify.unread', { n: 3 })).toBe('3 new'); expect(nt('hi', 'nope')).toBe('nope'); });
});

describe('permission', () => {
  it('reports unsupported when there is no Notification API', () => { expect(permissionState({ notification: null })).toBe('unsupported'); });
  it('is never requested by recording or flushing, only by enableNotifications', async () => {
    const { env, Notif } = mkEnv();
    recordRedirect('c1', undefined, env); await flushNotifications(env);
    expect(Notif.requestPermission).not.toHaveBeenCalled();
    expect(await enableNotifications(env)).toBe('granted');
    expect(Notif.requestPermission).toHaveBeenCalledTimes(1);
    expect(isOptedIn(env)).toBe(true);
    disableNotifications(env); expect(isOptedIn(env)).toBe(false);
  });
  it('denied stays denied and does not opt in', async () => {
    const { env, Notif } = mkEnv({ perm: 'denied' });
    expect(await enableNotifications(env)).toBe('denied');
    expect(Notif.requestPermission).not.toHaveBeenCalled(); expect(isOptedIn(env)).toBe(false);
  });
  it('a throwing requestPermission does not throw', async () => {
    const { env, Notif } = mkEnv(); Notif.requestPermission = async () => { throw new Error('x'); };
    expect(await enableNotifications(env)).toBe('default');
  });
});

describe('alert store', () => {
  it('dedupes by id, newest first, caps the list', () => {
    const { env } = mkEnv();
    expect(recordRedirect('a', undefined, env)).toBe(true);
    expect(recordRedirect('a', undefined, env)).toBe(false);
    for (let i = 0; i < 30; i++) recordAlert({ id: `x${i}`, kind: 'app', titleKey: 'notify.queued_title', bodyKey: 'notify.queued_body' }, env);
    const l = getAlerts(env);
    expect(l.length).toBe(MAX_ENTRIES); expect(l[0]!.id).toBe('x29');
  });
  it('marks read and clears; survives a corrupt store', () => {
    const { env } = mkEnv();
    recordRedirect('a', undefined, env); expect(unreadCount(getAlerts(env))).toBe(1);
    markAllRead(env); expect(unreadCount(getAlerts(env))).toBe(0);
    clearAlerts(env); expect(getAlerts(env)).toEqual([]);
    env.storage!.setItem('br-alert-centre', '{oops'); _resetNotifyCache(); expect(getAlerts(env)).toEqual([]);
  });
  it('ignores expired official alerts and labels demo ones', () => {
    const { env } = mkEnv();
    expect(recordOfficialAlerts([sampleAlert], true, env)).toBe(0); // expired 9 Nov
    const live = { ...sampleAlert, id: 'L', expiresAt: '2026-12-20T00:00:00Z' };
    expect(recordOfficialAlerts([live, live], true, env)).toBe(1);
    expect(getAlerts(env)[0]).toMatchObject({ id: 'official:L', simulated: true, vars: { event: 'Very Dense Fog' } });
  });
});

describe('system notifications', () => {
  it('shows nothing and keeps the alert waiting when not opted in', async () => {
    const { env, shown } = mkEnv();
    recordRedirect('a', undefined, env); expect(await flushNotifications(env)).toBe(0);
    expect(shown).toEqual([]); expect(getAlerts(env)[0]!.notified).toBe(false);
  });
  it('shows once when opted in and page hidden, with vibration and no personal data', async () => {
    const { env, shown, vib } = mkEnv();
    await enableNotifications(env);
    recordRedirect('claim-secret-77', undefined, env);
    await flushNotifications(env); await flushNotifications(env);
    expect(shown.length).toBe(1);
    expect(shown[0]!.title).toBe(hi['notify.redirect_title']);
    expect(JSON.stringify(shown)).not.toContain('claim-secret-77');
    expect(shown[0]!.o.tag).toMatch(/^br-redirect-[0-9a-z]+$/);
    expect(vib[0]).toEqual(VIBRATE_NORMAL);
  });
  it('uses the service worker registration when there is one', async () => {
    const sw = vi.fn(async () => {});
    const { env, shown } = mkEnv({ registration: async () => ({ showNotification: sw }) });
    await enableNotifications(env); recordOfficialAlerts([{ ...sampleAlert, id: 'E', expiresAt: '2026-12-20T00:00:00Z' }], false, env);
    await flushNotifications(env);
    expect(sw).toHaveBeenCalledTimes(1); expect(shown.length).toBe(0);
  });
  it('extreme alerts vibrate longer; visible page only vibrates', async () => {
    const { env, shown, vib } = mkEnv({ visible: () => true });
    await enableNotifications(env);
    recordOfficialAlerts([{ ...sampleAlert, id: 'E', expiresAt: '2026-12-20T00:00:00Z' }], false, env);
    await flushNotifications(env);
    expect(shown.length).toBe(0); expect(vib.at(-1)).toEqual(VIBRATE_EXTREME);
    expect(getAlerts(env)[0]!.notified).toBe(true);
  });
  it('collapses a pile of queued alerts into one note on reconnect', async () => {
    const { env, shown } = mkEnv();
    for (let i = 0; i < 5; i++) recordAlert({ id: `q${i}`, kind: 'app', titleKey: 'notify.queued_title', bodyKey: 'notify.queued_body', vars: { n: 1 } }, env);
    await enableNotifications(env);
    expect(await flushNotifications(env)).toBe(1);
    expect(shown[0]!.o.body).toContain('5');
  });
  it('does not throw when showing fails', async () => {
    const { env } = mkEnv({ vibrate: () => { throw new Error('no'); } });
    await enableNotifications(env);
    env.notification = Object.assign(function () { throw new Error('Illegal constructor'); } as any, { permission: 'granted' });
    recordRedirect('z', undefined, env);
    await expect(flushNotifications(env)).resolves.toBe(0);
  });
  it('text is bilingual and generic', () => {
    const e = { id: 'official:1', kind: 'official', titleKey: 'notify.official_title', bodyKey: 'notify.official_body', vars: { event: 'Cold Wave' }, at: '', read: false, notified: false } as const;
    expect(notificationText(e, 'en').title).toBe('Official alert: Cold Wave');
    expect(notificationText(e, 'hi').title).toContain('Cold Wave');
  });
});

describe('banner aria role', () => {
  it('severe and extreme are assertive, others polite', () => {
    expect(urgentRole('Extreme')).toBe('alert'); expect(urgentRole('Severe')).toBe('alert');
    expect(urgentRole('Moderate')).toBe('status'); expect(urgentRole('Minor')).toBe('status');
  });
});

describe('announce once, Hindi wording', () => {
  it('remembers announced alert ids for the session', () => {
    const store = new Map<string, string>();
    (globalThis as any).sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(wasAnnounced('a1')).toBe(false);
    markAnnounced('a1'); markAnnounced('a1');
    expect(wasAnnounced('a1')).toBe(true); expect(wasAnnounced('a2')).toBe(false);
    delete (globalThis as any).sessionStorage;
  });
  it('queued_body agrees in number and has a .one form', () => {
    expect(nt('hi', 'notify.queued_body', { n: 1 })).toBe('1 सूचना इंतज़ार में थी। सूची में देखें।');
    expect(nt('hi', 'notify.queued_body', { n: 5 })).toContain('5 सूचनाएँ');
    expect(nt('en', 'notify.queued_body', { n: 1 })).toMatch(/^1 alert was/);
    expect(nt('en', 'notify.queued_body', { n: 4 })).toMatch(/^4 alerts were/);
  });
  it('uses काम for run, never दौड़, and has no nuqta drift or km', () => {
    expect(hiN['notify.redirect_body']).toContain('काम');
    expect(JSON.stringify(hiN)).not.toMatch(/दौड़|[कखग]़| km/);
    expect(Object.keys(hiN).sort()).toEqual(Object.keys(enN).sort());
  });
});
