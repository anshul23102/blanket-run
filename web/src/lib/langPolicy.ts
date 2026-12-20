/**
 * One language policy for every place the app could show both languages.
 *
 * Default: SINGLE language (the active one). A string is shown in BOTH (active first, other secondary)
 * only when (a) its key matches the explicit allow-list below, (b) the caller passes `dual`, or
 * (c) the user turned on "Show both languages" (localStorage `br-dual` = "1").
 * `single` on a call overrides (a) and (b) but never (c) for allow-listed safety keys.
 * Rule for adding to the list: docs/LANGUAGE-POLICY.md.
 */
export type Lang = 'hi' | 'en';

/** Key prefixes (matched with startsWith) that are safety-critical and always stack. Keep this list SMALL. */
export const DUAL_PREFIXES: readonly string[] = [
  // helplines and the "what to say" scripts, emergency cards
  'help.num.', 'help.sit.', 'help.esc.', 'help.say_', 'help.not_call', 'help.call_', 'help.routes_title', 'help.route_',
  'help.vans', 'help.van_', 'help.volunteer_notice', 'help.situations',
  'sos.', 'safety.', 'nearby2.helplines_h', 'nearby2.not_call', 'nearby2.every_run', 'nearby2.shelter_call',
  'nearby2.emerg_', 'nearby2.dusib_wa', 'nearby2.landlines_unv', 'nearby2.unverified', 'nearby2.police_unverified',
  'onboard.hypo_', 'onboard.himmat_', 'onboard.women_q',
  // rescue cards, ID-refused cards, unknown-person escalation
  'cards.', 'token.no_id', 'token.unknown', 'cluster.sensitive_',
  // hold-expiry warnings
  'v2.hold_warn_', 'v2.hold_expired', 'run.hold_countdown', 'run.taken_by_other', 'run.plan_changed',
  // official alert source lines and "this is not official" disclaimers
  'alert.source', 'alert.official', 'alert.until', 'official.', 'smog.source', 'board.official', 'board.dq_official',
  'notify.official_', 'notify.src.', 'slip.no80g', 'slip.footer', 'slip.counts_only', 'slip.simulated', 'slip.title',
  'donate.never_holds', 'donate.80g_no', 'goonj.not_partner',
  // the printed ask poster and token card: shared with people who read little English
  'poster.', 'card.',
  // error and crash screens
  'err.', 'signin.err.', 'ui.error_', 'ui.reload',
];

/** Exact keys that also stack (use for one-offs; prefer a prefix when a whole family qualifies). */
export const DUAL_KEYS: readonly string[] = ['gen.lang_toggle'];

export function isDualKey(key: string): boolean {
  return DUAL_KEYS.includes(key) || DUAL_PREFIXES.some((p) => key.startsWith(p));
}

const STORE_KEY = 'br-dual';
const listeners = new Set<() => void>();
let showBothMemo: boolean | null = null;

/** The user's "Show both languages" setting. Off unless localStorage says "1". */
export function getShowBoth(): boolean {
  if (showBothMemo !== null) return showBothMemo;
  try {
    showBothMemo = typeof localStorage !== 'undefined' && localStorage.getItem(STORE_KEY) === '1';
  } catch {
    showBothMemo = false;
  }
  return showBothMemo;
}
export function setShowBoth(on: boolean): void {
  showBothMemo = on;
  try {
    if (on) localStorage.setItem(STORE_KEY, '1');
    else localStorage.removeItem(STORE_KEY);
  } catch { /* private mode: setting lasts for this visit only */ }
  listeners.forEach((f) => f());
}
export function subscribeShowBoth(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** Test hook: forget the memo so the next read goes to storage again. */
export function resetShowBothMemo(): void { showBothMemo = null; }

/** True when this call should render both languages. `dual: true` forces, `dual: false` (single) suppresses the key rule. */
export function shouldStack(key: string | undefined, dual?: boolean, showBoth: boolean = getShowBoth()): boolean {
  if (showBoth) return true;
  if (dual !== undefined) return dual;
  return key !== undefined && isDualKey(key);
}

export const otherLang = (l: Lang): Lang => (l === 'hi' ? 'en' : 'hi');

/** Latin digits in both languages: Devanagari digits are rewritten to 0-9. */
export function latinDigits(s: string): string {
  return s.replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}
