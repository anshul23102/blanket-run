/**
 * Notifications: an opt-in Web Notifications + vibration layer and the alert-centre store.
 *
 * Rules: permission is asked only from a user tap (`enableNotifications`), never on load. Notification
 * text is generic, in the chosen language, and carries no personal data (no names, places or claim
 * ids; the official alert's event name, e.g. "Very Dense Fog", is public). Everything degrades:
 * unsupported or denied means the alert is still recorded and shown inside the app.
 * Pure of React so it can be tested; browser APIs are passed in through `NotifyEnv`.
 */
import hi from './i18n/notify.hi.json';
import en from './i18n/notify.en.json';
import type { OfficialAlert } from './lib/alerts';

export type NLang = 'hi' | 'en';
export type AlertKind = 'redirect' | 'official' | 'app';
export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface AlertEntry {
  id: string;
  kind: AlertKind;
  /** i18n key of the source label, resolved at render time so a language switch applies. */
  titleKey: string;
  bodyKey: string;
  vars?: Record<string, string | number>;
  /** ISO time the alert reached this phone. */
  at: string;
  read: boolean;
  /** System notification already shown (or deliberately skipped). */
  notified: boolean;
  severity?: string;
  simulated?: boolean;
  sourceUrl?: string;
}

const DICT: Record<NLang, Record<string, string>> = { hi, en };
export function nt(lang: NLang, key: string, vars?: Record<string, string | number>): string {
  const one = vars?.n === 1 ? `${key}.one` : '';
  const s = (one && (DICT[lang][one] ?? DICT.en[one])) || DICT[lang][key] || DICT.en[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
}

export interface NotifyEnv {
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  notification?: { permission: string; requestPermission: () => Promise<string>; new (title: string, o?: NotificationOptions): unknown } | null;
  /** Service worker registration: preferred, works when the tab is in the background. */
  registration?: () => Promise<{ showNotification: (t: string, o?: NotificationOptions) => Promise<void> } | undefined>;
  vibrate?: ((p: number[]) => boolean) | null;
  visible?: () => boolean;
  lang?: () => NLang;
  now?: () => number;
}

export function browserEnv(): NotifyEnv {
  if (typeof window === 'undefined') return {};
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { /* private mode */ }
  return {
    storage,
    notification: 'Notification' in window ? (window.Notification as unknown as NotifyEnv['notification']) : null,
    registration: 'serviceWorker' in navigator ? () => navigator.serviceWorker.getRegistration().then((r) => r ?? undefined) : undefined,
    vibrate: typeof navigator.vibrate === 'function' ? (p) => navigator.vibrate(p) : null,
    visible: () => document.visibilityState === 'visible',
    lang: () => (storage?.getItem('br-lang') === 'en' ? 'en' : 'hi'),
  };
}

const LIST_KEY = 'br-alert-centre';
const OPT_KEY = 'br-notify-optin';
export const MAX_ENTRIES = 20;
/** Short for ordinary alerts, long and insistent for extreme ones. */
export const VIBRATE_NORMAL = [200, 100, 200];
export const VIBRATE_EXTREME = [400, 150, 400, 150, 400];

// ---- permission and opt-in -------------------------------------------------------------------

export function permissionState(env: NotifyEnv = browserEnv()): Permission {
  if (!env.notification) return 'unsupported';
  const p = env.notification.permission;
  return p === 'granted' || p === 'denied' ? p : 'default';
}
export function isOptedIn(env: NotifyEnv = browserEnv()): boolean {
  return permissionState(env) === 'granted' && env.storage?.getItem(OPT_KEY) === '1';
}
/** Call ONLY from a click/tap handler. Returns the resulting state; never throws. */
export async function enableNotifications(env: NotifyEnv = browserEnv()): Promise<Permission> {
  if (!env.notification) return 'unsupported';
  try {
    if (env.notification.permission === 'default') await env.notification.requestPermission();
  } catch { /* older Safari uses a callback form; treat as not granted */ }
  const state = permissionState(env);
  try { if (state === 'granted') env.storage?.setItem(OPT_KEY, '1'); } catch { /* ignore */ }
  emit();
  return state;
}
export function disableNotifications(env: NotifyEnv = browserEnv()): void {
  try { env.storage?.removeItem(OPT_KEY); } catch { /* ignore */ }
  emit();
}

// ---- store -----------------------------------------------------------------------------------

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: { raw: string | null; list: AlertEntry[] } | null = null;
const emit = () => { cache = null; listeners.forEach((l) => l()); };
export function subscribeAlerts(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; }

function read(env: NotifyEnv): AlertEntry[] {
  let raw: string | null = null;
  try { raw = env.storage?.getItem(LIST_KEY) ?? null; } catch { /* ignore */ }
  if (cache && cache.raw === raw) return cache.list;
  let list: AlertEntry[] = [];
  try { const v = raw ? JSON.parse(raw) : []; if (Array.isArray(v)) list = v.filter((e) => e && typeof e.id === 'string'); } catch { /* corrupt: start clean */ }
  cache = { raw, list };
  return list;
}
function write(env: NotifyEnv, list: AlertEntry[]) {
  try { env.storage?.setItem(LIST_KEY, JSON.stringify(list.slice(0, MAX_ENTRIES))); } catch { /* quota: keep in-app only */ }
  emit();
}
/** Newest first. Stable reference between changes (safe for useSyncExternalStore). */
export function getAlerts(env: NotifyEnv = browserEnv()): AlertEntry[] { return read(env); }
export const unreadCount = (list: AlertEntry[]) => list.filter((e) => !e.read).length;

/** Add an entry once; an id seen before is ignored (no duplicate cards, no duplicate buzz). Returns true if new. */
export function recordAlert(e: Omit<AlertEntry, 'at' | 'read' | 'notified'> & { at?: string }, env: NotifyEnv = browserEnv()): boolean {
  const list = read(env);
  if (list.some((x) => x.id === e.id)) return false;
  const at = e.at ?? new Date((env.now ?? Date.now)()).toISOString();
  write(env, [{ ...e, at, read: false, notified: false }, ...list]);
  return true;
}
export function markAllRead(env: NotifyEnv = browserEnv()): void {
  const list = read(env);
  if (list.some((e) => !e.read)) write(env, list.map((e) => ({ ...e, read: true })));
}
export function clearAlerts(env: NotifyEnv = browserEnv()): void { write(env, []); }

// ---- sources ---------------------------------------------------------------------------------

/** A redirect reached this phone. Pass only the claim id (an opaque token, used for dedupe, never shown). */
export function recordRedirect(claimId: string, at?: string, env: NotifyEnv = browserEnv()): boolean {
  const isNew = recordAlert({ id: `redirect:${claimId}`, kind: 'redirect', titleKey: 'notify.redirect_title', bodyKey: 'notify.redirect_body', at, severity: 'Severe' }, env);
  if (isNew) void flushNotifications(env);
  return isNew;
}
/** Record the current official alerts (call from an effect when the list changes). Expired ones are ignored. */
export function recordOfficialAlerts(alerts: OfficialAlert[], demo = false, env: NotifyEnv = browserEnv()): number {
  const now = (env.now ?? Date.now)();
  let added = 0;
  for (const a of alerts) {
    if (Date.parse(a.expiresAt) <= now) continue;
    if (recordAlert({ id: `official:${a.id}`, kind: 'official', titleKey: 'notify.official_title', bodyKey: 'notify.official_body', vars: { event: a.event }, severity: a.severity, simulated: demo, sourceUrl: a.sourceUrl }, env)) added++;
  }
  if (added) void flushNotifications(env);
  return added;
}

// ---- showing system notifications ------------------------------------------------------------

export const isUrgent = (e: AlertEntry) => ['extreme', 'severe'].includes((e.severity ?? '').toLowerCase());

/** Plain text for the system notification. Generic by construction: no personal data can reach it. */
export function notificationText(e: AlertEntry, lang: NLang): { title: string; body: string } {
  return { title: nt(lang, e.titleKey, e.vars), body: nt(lang, e.bodyKey, e.vars) };
}

/** Opaque dedupe tag: the id itself (which can embed a claim id) never leaves the app. */
export function tagHash(id: string): string {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

async function show(e: AlertEntry, env: NotifyEnv): Promise<boolean> {
  const lang = env.lang?.() ?? 'hi';
  const { title, body } = notificationText(e, lang);
  const urgent = isUrgent(e);
  const pattern = (e.severity ?? '').toLowerCase() === 'extreme' ? VIBRATE_EXTREME : VIBRATE_NORMAL;
  // `vibrate` and `renotify` are valid but missing from some lib.dom versions.
  const opts = { body, tag: `br-${e.kind}-${tagHash(e.id)}`, lang, renotify: false, data: { kind: e.kind }, requireInteraction: urgent, vibrate: pattern, silent: false, icon: '/icon-192.png' } as NotificationOptions;
  try { env.vibrate?.(pattern); } catch { /* ignore */ }
  try {
    const reg = await env.registration?.();
    if (reg) { await reg.showNotification(title, opts); return true; }
    if (env.notification) { new env.notification(title, opts); return true; }
  } catch { /* fall through: still in the alert centre */ }
  return false;
}

/**
 * Show a system notification for every recorded alert that has not had one. Safe to call often
 * (after recording, on reconnect, on return to the tab). If the page is in front the alert is already
 * on screen, so we only vibrate and mark it done. If notifications are off we leave entries as they
 * are and they simply wait in the centre. Several waiting alerts collapse into one "back online" note.
 */
export async function flushNotifications(env: NotifyEnv = browserEnv()): Promise<number> {
  const waiting = read(env).filter((e) => !e.notified && !e.read);
  if (!waiting.length) return 0;
  const canShow = isOptedIn(env);
  const foreground = env.visible?.() ?? false;
  if (!foreground && !canShow) return 0; // nothing can be shown; keep them waiting for opt-in
  // Claim them synchronously, before any await, so two overlapping flushes never show the same alert twice.
  const ids = new Set(waiting.map((e) => e.id));
  write(env, read(env).map((e) => (ids.has(e.id) ? { ...e, notified: true } : e)));
  let shown = 0;
  if (foreground) {
    try { env.vibrate?.(waiting.some(isUrgent) ? VIBRATE_EXTREME : VIBRATE_NORMAL); } catch { /* ignore */ }
  } else if (waiting.length > 3) {
    const ok = await show({ id: 'queued', kind: 'app', titleKey: 'notify.queued_title', bodyKey: 'notify.queued_body', vars: { n: waiting.length }, at: '', read: false, notified: false, severity: waiting.some(isUrgent) ? 'Severe' : undefined }, env);
    shown = ok ? 1 : 0;
  } else {
    for (const e of [...waiting].reverse()) if (await show(e, env)) shown++;
  }
  return shown;
}

/** Test helper: forget the in-memory cache. */
export function _resetNotifyCache(): void { cache = null; listeners.clear(); }
