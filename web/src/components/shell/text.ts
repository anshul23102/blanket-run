import en from '../../i18n/shell.en.json';
import hi from '../../i18n/shell.hi.json';
import type { Lang } from '../../i18n';

type Dict = Record<string, string>;
const D: Record<Lang, Dict> = { en, hi };

/** Shell strings (navigation, strip, language switch). A local lookup: i18n.tsx belongs to the language agent. */
export function st(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const s = D[lang][key] ?? D.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s;
}
