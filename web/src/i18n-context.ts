import { createContext } from 'react';

/** Kept in its own module so editing strings (hot reload) never creates a second context. */
export interface I18nValue {
  lang: 'hi' | 'en';
  other: 'hi' | 'en';
  setLang(l: 'hi' | 'en'): void;
  t(key: string, vars?: Record<string, string | number>): string;
  t2(key: string, vars?: Record<string, string | number>): string;
}
export const I18nCtx = createContext<I18nValue | null>(null);
