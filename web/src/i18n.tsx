import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nCtx as Ctx, type I18nValue } from './i18n-context';
import hi from './i18n/hi.json';
import en from './i18n/en.json';
import helpHi from './i18n/help.hi.json';
import helpEn from './i18n/help.en.json';
import wave2Hi from './i18n/wave2.hi.json';
import wave2En from './i18n/wave2.en.json';
import { catalogueText } from './items';

export type Lang = 'hi' | 'en';
type Dict = Record<string, string>;
const DICTS: Record<Lang, Dict> = { hi: { ...hi, ...helpHi, ...wave2Hi }, en: { ...en, ...helpEn, ...wave2En } };
export type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function translate(lang: Lang, key: string, vars?: Vars): string {
  return fill(catalogueText(key, lang) ?? DICTS[lang][key] ?? DICTS.en[key] ?? key, vars);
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

/**
 * A bilingual label: the chosen language first, the other one smaller below.
 * Each line carries its own lang attribute so screen readers switch voice.
 */
export function Bi({ k, vars, keyVars, inline, className }: { k: string; vars?: Vars; keyVars?: Record<string, string>; inline?: boolean; className?: string }) {
  const { lang, other } = useI18n();
  /** keyVars are themselves string keys, translated into each line's own language. */
  const varsFor = (l: Lang): Vars | undefined => {
    if (!keyVars) return vars;
    const out: Vars = { ...vars };
    for (const [name, key] of Object.entries(keyVars)) out[name] = translate(l, key);
    return out;
  };
  const first = translate(lang, k, varsFor(lang));
  const second = translate(other, k, varsFor(other));
  return (
    <span className={`bi${inline ? ' bi-inline' : ''}${className ? ` ${className}` : ''}`}>
      <span lang={lang} className="bi-1">{first}</span>
      {second !== first && (
        <span lang={other} className="bi-2">{second}</span>
      )}
    </span>
  );
}
