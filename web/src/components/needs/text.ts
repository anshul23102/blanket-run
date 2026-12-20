import en from '../../i18n/needs.en.json';
import hi from '../../i18n/needs.hi.json';
import mapEn from '../../i18n/map.en.json';
import mapHi from '../../i18n/map.hi.json';
import type { Lang } from '../../i18n';

type Dict = Record<string, string>;
const D: Record<Lang, Dict> = { en: { ...en, ...mapEn }, hi: { ...hi, ...mapHi } };

/**
 * Strings for the Needs and Map pages (needs.*.json, map.*.json). A local lookup: i18n.tsx belongs to the language agent.
 * "<key>.one" is used when vars.n is exactly 1. Falls back to English, then to the key.
 */
export function nt(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const d = D[lang];
  const k = vars && Number(vars.n) === 1 && `${key}.one` in d ? `${key}.one` : key;
  const s = d[k] ?? D.en[k] ?? D.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n: string) => (n in vars ? String(vars[n]) : `{${n}}`)) : s;
}

/** A DUSIB district label in the active language ("North East" becomes "उत्तर-पूर्वी दिल्ली"). Unknown labels pass through. */
export function districtName(lang: Lang, label: string): string {
  return D[lang][`d.${label}`] ?? D.en[`d.${label}`] ?? label;
}
