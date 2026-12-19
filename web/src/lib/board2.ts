// Local lookup for the board2 strings (next action strip, filters, share text, poster).
// Kept out of ui.ts so the coordinator wires nothing; same pattern as Tx in components/NearbyHelp.tsx.
import en from '../i18n/board2.en.json';
import hi from '../i18n/board2.hi.json';

export type L2 = 'hi' | 'en';
export type V2 = Record<string, string | number>;
export const DICT2: Record<L2, Record<string, string>> = { hi, en };

/** "<key>.one" is used when vars.n is exactly 1, as in i18n.tsx. */
export function b2(lang: L2, key: string, vars?: V2): string {
  const d = DICT2[lang];
  const one = vars && Number(vars.n) === 1 && `${key}.one` in d ? `${key}.one` : key;
  const tpl = d[one] ?? DICT2.en[one] ?? DICT2.en[key] ?? key;
  return tpl.replace(/\{(\w+)\}/g, (_, n: string) => (vars && n in vars ? String(vars[n]) : `{${n}}`));
}
