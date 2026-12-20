/** Strings for the Reports page (i18n/reports.*.json). A local lookup, same pattern as b2() and s2(). */
import en from '../i18n/reports.en.json';
import hi from '../i18n/reports.hi.json';

type Lang = 'hi' | 'en';
const DICT: Record<Lang, Record<string, string>> = { hi, en };

export function rp(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const tpl = DICT[lang][key] ?? DICT.en[key] ?? key;
  return vars ? tpl.replace(/\{(\w+)\}/g, (_, n: string) => (n in vars ? String(vars[n]) : `{${n}}`)) : tpl;
}
export const RP_KEYS = Object.keys(en);
export const RP_DICT = DICT;
