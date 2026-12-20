import { useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { getShowBoth, shouldStack, subscribeShowBoth } from './lib/langPolicy';
import { I18nCtx as Ctx, type I18nValue } from './i18n-context';
import hi from './i18n/hi.json';
import en from './i18n/en.json';
import helpHi from './i18n/help.hi.json';
import helpEn from './i18n/help.en.json';
import wave2Hi from './i18n/wave2.hi.json';
import wave2En from './i18n/wave2.en.json';
import type { ItemType } from '@br/core';
import { catalogueText, isItemType } from './items';
import { uiHi, uiEn } from './i18n/ui';

export type Lang = 'hi' | 'en';
type Dict = Record<string, string>;
const DICTS: Record<Lang, Dict> = { hi: { ...hi, ...helpHi, ...wave2Hi, ...uiHi }, en: { ...en, ...helpEn, ...wave2En, ...uiEn } };
export type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/**
 * English plural: 1 takes `one`, everything else `other`. Hindi has no plural s ("1 कंबल", "20 कंबल"), so it
 * always returns `one` (the same noun). Hindi wording that really differs for 1 uses a "<key>.one" string instead.
 */
export function plural(n: number, one: string, other: string, lang: Lang = 'en'): string {
  return lang === 'hi' || n === 1 ? one : other;
}

/** "20 blankets", "1 pair of socks", "20 कंबल", "5 जोड़ी मोज़े": a count with its item name, for use inside a sentence. */
const QTY_EN: Record<ItemType, [string, string]> = {
  blanket: ['blanket', 'blankets'], ground_sheet: ['ground sheet', 'ground sheets'], jacket_adult: ['adult jacket', 'adult jackets'],
  jacket_child: ["child's jacket", "children's jackets"], socks: ['pair of socks', 'pairs of socks'], cap: ['woollen cap', 'woollen caps'],
  shawl: ['shawl or chadar', 'shawls or chadars'], gloves: ['pair of gloves', 'pairs of gloves'], sleeping_bag: ['sleeping bag', 'sleeping bags'],
  sweater: ['sweater', 'sweaters'], hot_tea: ['cup of hot tea', 'cups of hot tea'], hot_meal: ['hot meal', 'hot meals'],
  biscuits: ['pack of biscuits', 'packs of biscuits'], mask: ['pack of masks', 'packs of masks'],
  sanitary_pads: ['pack of sanitary pads', 'packs of sanitary pads'], soap: ['bar of soap', 'bars of soap'],
  child_blanket: ["child's blanket", "children's blankets"],
};
const QTY_HI: Record<ItemType, string> = {
  blanket: 'कंबल', ground_sheet: 'दरी', jacket_adult: 'बड़ों की जैकेट', jacket_child: 'बच्चों की जैकेट', socks: 'जोड़ी मोज़े', cap: 'टोपी',
  shawl: 'शॉल या चादर', gloves: 'जोड़ी दस्ताने', sleeping_bag: 'स्लीपिंग बैग', sweater: 'स्वेटर', hot_tea: 'कप गरम चाय', hot_meal: 'थाली गरम खाना',
  biscuits: 'पैकेट बिस्कुट', mask: 'पैकेट मास्क', sanitary_pads: 'पैकेट सैनिटरी पैड', soap: 'साबुन', child_blanket: 'बच्चों के कंबल',
};
export function itemQty(item: ItemType, n: number, lang: Lang): string {
  if (lang === 'hi') return `${n} ${QTY_HI[item]}`;
  const [one, other] = QTY_EN[item];
  return `${n} ${plural(n, one, other)}`;
}

/* ---------- times and dates: one format per language, everywhere ---------- */

type When = string | number | Date;
const HI_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** English "9:00 PM"; Hindi "रात 9:00 बजे" (सुबह, दोपहर, शाम or रात first). Latin digits in both. Never "3:26 PM बजे". */
export function formatTime(lang: Lang, when: When): string {
  const d = new Date(when);
  const h = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const h12 = ((h + 11) % 12) + 1;
  if (lang === 'en') return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h >= 4 && h < 12 ? 'सुबह' : h >= 12 && h < 16 ? 'दोपहर' : h >= 16 && h < 19 ? 'शाम' : 'रात';
  return `${part} ${h12}:${mm} बजे`;
}

/** English "18 Dec"; Hindi "18 दिसंबर". */
export function formatDate(lang: Lang, when: When): string {
  const d = new Date(when);
  return `${d.getDate()} ${(lang === 'hi' ? HI_MONTHS : EN_MONTHS)[d.getMonth()]}`;
}

/** "10:01 AM, 18 Dec" / "सुबह 10:01 बजे, 18 दिसंबर". */
export function formatDateTime(lang: Lang, when: When): string {
  return `${formatTime(lang, when)}, ${formatDate(lang, when)}`;
}

/** Keys: "item.<id>" and "group.<id>" (catalogue); "itemq.<id>.<n>" (a counted item, "20 blankets"); otherwise the string files. */
function lookup(lang: Lang, key: string, vars?: Vars): string {
  const cat = catalogueText(key, lang);
  if (cat !== null) return cat;
  if (key.startsWith('itemq.')) {
    const [, id, n] = key.split('.');
    if (id && isItemType(id)) return itemQty(id, Number(n), lang);
  }
  // "<key>.one" is used when vars.n is exactly 1 ("1 person covered").
  if (vars && Number(vars.n) === 1 && vars.n !== '' && `${key}.one` in DICTS[lang]) return DICTS[lang][`${key}.one`]!;
  return DICTS[lang][key] ?? DICTS.en[key] ?? key;
}

export function translate(lang: Lang, key: string, vars?: Vars): string {
  return fill(lookup(lang, key, vars), vars);
}

type I18n = I18nValue;
const KEY = 'br-lang';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem(KEY) as Lang) || 'hi');
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo<I18n>(() => {
    const other: Lang = lang === 'hi' ? 'en' : 'hi';
    return {
      lang,
      other,
      setLang(l) {
        localStorage.setItem(KEY, l);
        setLangState(l);
      },
      t: (k, v) => translate(lang, k, v),
      t2: (k, v) => translate(other, k, v),
    };
  }, [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('I18nProvider missing');
  return v;
}

/** Reactive "Show both languages" setting (localStorage `br-dual`); see lib/langPolicy.ts. */
export function useShowBoth(): boolean {
  return useSyncExternalStore(subscribeShowBoth, getShowBoth, () => false);
}

/**
 * The one place that decides single versus stacked. Every local helper (Tx, Tx2, Sx, Vx, SlipTx, ...) renders through this.
 * `text(l)` returns the line in language l. Single: only the active language. Stacked (policy): active first, the
 * other secondary (class bi-2), each line with its own lang attribute so screen readers switch voice.
 */
export function Stacked({ k, text, dual, inline, className }: {
  k?: string; text: (l: Lang) => ReactNode; dual?: boolean; inline?: boolean; className?: string;
}) {
  const { lang, other } = useI18n();
  const showBoth = useShowBoth();
  const stack = shouldStack(k, dual, showBoth);
  const cls = `bi${inline ? ' bi-inline' : ''}${stack ? '' : ' bi-single'}${className ? ` ${className}` : ''}`;
  const first = text(lang);
  if (!stack) return <span className={cls}><span lang={lang} className="bi-1">{first}</span></span>;
  const second = text(other);
  const same = typeof first === 'string' && first === second;
  return (
    <span className={cls}>
      <span lang={lang} className="bi-1">{first}</span>
      {!same && (
        <>
          <span className="sr-only"> / </span>
          <span lang={other} className="bi-2">{second}</span>
        </>
      )}
    </span>
  );
}

/**
 * A label: the active language only, unless `dual` is passed or the key is on the safety allow-list (lib/langPolicy.ts).
 * When stacked, the other language is the smaller second line.
 */
export function Bi({ k, vars, keyVars, timeVars, dateVars, inline, className, dual }: {
  k: string; vars?: Vars; keyVars?: Record<string, string>; timeVars?: Record<string, When>; dateVars?: Record<string, When>; inline?: boolean; className?: string; dual?: boolean;
}) {
  /**
   * keyVars are themselves string keys, translated into each line's own language.
   * timeVars and dateVars are moments, formatted for each line's own language ("9:00 PM" / "रात 9:00 बजे").
   */
  const varsFor = (l: Lang): Vars | undefined => {
    if (!keyVars && !timeVars && !dateVars) return vars;
    const out: Vars = { ...vars };
    for (const [name, key] of Object.entries(keyVars ?? {})) out[name] = translate(l, key);
    for (const [name, w] of Object.entries(timeVars ?? {})) out[name] = formatTime(l, w);
    for (const [name, w] of Object.entries(dateVars ?? {})) out[name] = formatDate(l, w);
    return out;
  };
  return <Stacked k={k} dual={dual} inline={inline} className={className} text={(l) => translate(l, k, varsFor(l))} />;
}
