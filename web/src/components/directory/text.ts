import en from '../../i18n/directory.en.json';
import hi from '../../i18n/directory.hi.json';
import type { Lang } from '../../i18n';

type Dict = Record<string, string>;
const D: Record<Lang, Dict> = { en, hi };

/** Strings of the Directory pages (UI, categories, and per-entry services, notes and hours keyed by id). */
export function rt(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const s = D[lang][key] ?? D.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
}
export const hasKey = (key: string): boolean => key in D.en;
