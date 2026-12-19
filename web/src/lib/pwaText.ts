import hi from '../i18n/pwa.hi.json';
import en from '../i18n/pwa.en.json';

const dict = { hi, en } as Record<'hi' | 'en', Record<string, string>>;

/** Self-contained strings for the PWA pieces (works before the coordinator merges pwa.*.json into ui.ts). Hindi falls back to nothing blank. */
export function tp(lang: 'hi' | 'en', key: string, vars?: Record<string, string | number>): string {
  let s = dict[lang][key] ?? dict.hi[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
export function queueKey(n: number): string {
  return n === 0 ? 'pwa.off_queue_zero' : n === 1 ? 'pwa.off_queue_one' : 'pwa.off_queue_many';
}
