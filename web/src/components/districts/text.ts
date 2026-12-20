import en from '../../i18n/districts.en.json';
import hi from '../../i18n/districts.hi.json';
import type { Lang } from '../../i18n';

type Dict = Record<string, string>;
const D: Record<Lang, Dict> = { en, hi };

/** Strings of the Districts and Shelters pages. A local lookup: i18n.tsx belongs to the language agent. */
export function dt(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const s = D[lang][key] ?? D.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
}

/** Latin digits with thousands separators, the same in both languages. */
export const num = (n: number): string => n.toLocaleString('en-US');

/** "2026-12-17" as "17 Dec 2026" or "17 दिसंबर 2026". Latin digits. */
const MONTH: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
};
export function dateText(lang: Lang, iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return '';
  return `${Number(m[3])} ${MONTH[lang][Number(m[2]) - 1]} ${m[1]}`;
}
