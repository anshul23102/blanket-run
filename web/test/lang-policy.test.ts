import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, beforeEach } from 'vitest';
import { I18nCtx } from '../src/i18n-context';
import { Bi, Stacked, translate, type Lang } from '../src/i18n';
import {
  DUAL_KEYS, DUAL_PREFIXES, isDualKey, resetShowBothMemo, setShowBoth, shouldStack, latinDigits,
} from '../src/lib/langPolicy';
import { Tx } from '../src/components/NearbyHelp';
import { SlipTx } from '../src/print/DeliverySlip';
import { Tx2 } from '../src/components/BoardPanels';
import { Vx } from '../src/components/RunFlow';
import enMain from '../src/i18n/en.json';
import hiMain from '../src/i18n/hi.json';
import helpEn from '../src/i18n/help.en.json';
import helpHi from '../src/i18n/help.hi.json';
import w2En from '../src/i18n/wave2.en.json';
import w2Hi from '../src/i18n/wave2.hi.json';
import uiEn from '../src/i18n/ui.en.json';
import uiHi from '../src/i18n/ui.hi.json';
import b2En from '../src/i18n/board2.en.json';
import b2Hi from '../src/i18n/board2.hi.json';
import nbEn from '../src/i18n/nearby2.en.json';
import nbHi from '../src/i18n/nearby2.hi.json';
import ntEn from '../src/i18n/notify.en.json';
import ntHi from '../src/i18n/notify.hi.json';
import pwEn from '../src/i18n/pwa.en.json';
import pwHi from '../src/i18n/pwa.hi.json';
import shEn from '../src/i18n/shelter2.en.json';
import shHi from '../src/i18n/shelter2.hi.json';
import siEn from '../src/i18n/signin.en.json';
import siHi from '../src/i18n/signin.hi.json';
import slEn from '../src/i18n/slip.en.json';
import slHi from '../src/i18n/slip.hi.json';
import v2En from '../src/i18n/volunteer2.en.json';
import v2Hi from '../src/i18n/volunteer2.hi.json';
import lsEn from '../src/i18n/listen.en.json';
import lsHi from '../src/i18n/listen.hi.json';

type Dict = Record<string, string>;
const PAIRS: Record<string, [Dict, Dict]> = {
  main: [enMain, hiMain], help: [helpEn, helpHi], wave2: [w2En, w2Hi], ui: [uiEn, uiHi], board2: [b2En, b2Hi], nearby2: [nbEn, nbHi],
  notify: [ntEn, ntHi], pwa: [pwEn, pwHi], shelter2: [shEn, shHi], signin: [siEn, siHi], slip: [slEn, slHi], volunteer2: [v2En, v2Hi], listen: [lsEn, lsHi],
};

function view(lang: Lang, node: ReturnType<typeof createElement>): string {
  const value = {
    lang, other: (lang === 'hi' ? 'en' : 'hi') as Lang, setLang: () => {},
    t: (k: string, v?: Record<string, string | number>) => translate(lang, k, v),
    t2: (k: string, v?: Record<string, string | number>) => translate(lang === 'hi' ? 'en' : 'hi', k, v),
  };
  return renderToStaticMarkup(createElement(I18nCtx.Provider, { value }, node));
}

beforeEach(() => {
  // node environment: no localStorage, so the memo is the store
  resetShowBothMemo();
  setShowBoth(false);
});

describe('policy table', () => {
  it('is single by default', () => {
    expect(shouldStack('home.title')).toBe(false);
    expect(shouldStack('need.send')).toBe(false);
    expect(shouldStack(undefined)).toBe(false);
  });
  it('stacks allow-listed safety keys', () => {
    for (const k of ['help.num.112', 'help.sit.hypothermia', 'help.esc.say', 'sos.title', 'safety.hypo_title', 'cards.id_title',
      'v2.hold_warn_title', 'v2.hold_expired', 'alert.source', 'alert.official', 'official.line', 'token.no_id', 'poster.title', 'ui.error_title']) {
      expect(isDualKey(k), k).toBe(true);
    }
  });
  it('does not stack ordinary chrome', () => {
    for (const k of ['board.title', 'gen.back', 'run.claim', 'b2.poster_print', 'nearby2.locate', 'slip.print', 'v2.take', 'help.page_title']) {
      expect(isDualKey(k), k).toBe(false);
    }
  });
  it('dual prop forces both, dual=false forces one, Show-both setting wins', () => {
    expect(shouldStack('board.title', true)).toBe(true);
    expect(shouldStack('help.num.112', false)).toBe(false);
    expect(shouldStack('board.title', false, true)).toBe(true);
  });
  it('allow-list stays small and has no duplicates', () => {
    expect(DUAL_PREFIXES.length).toBeLessThan(70);
    expect(new Set(DUAL_PREFIXES).size).toBe(DUAL_PREFIXES.length);
    expect(DUAL_KEYS.length).toBeLessThan(10);
  });
  it('Show both languages is stored and reversible', () => {
    setShowBoth(true);
    expect(shouldStack('board.title')).toBe(true);
    setShowBoth(false);
    expect(shouldStack('board.title')).toBe(false);
  });
  it('rewrites Devanagari digits to Latin', () => {
    expect(latinDigits('१२३ कंबल 4')).toBe('123 कंबल 4');
  });
});

describe('single versus dual rendering', () => {
  it('English mode: one English line for ordinary keys', () => {
    const html = view('en', createElement(Bi, { k: 'board.title' }));
    expect(html).toContain('lang="en"');
    expect(html).not.toContain('lang="hi"');
    expect(html).not.toContain('bi-2');
  });
  it('Hindi mode: one Hindi line for ordinary keys', () => {
    const html = view('hi', createElement(Bi, { k: 'board.title' }));
    expect(html).toContain('lang="hi"');
    expect(html).not.toContain('lang="en"');
  });
  it('allow-listed key stacks with the active language first', () => {
    const html = view('hi', createElement(Bi, { k: 'help.not_call' }));
    expect(html.indexOf('lang="hi"')).toBeGreaterThan(-1);
    expect(html.indexOf('lang="hi"')).toBeLessThan(html.indexOf('lang="en"'));
    expect(html).toContain('bi-2');
    const en = view('en', createElement(Bi, { k: 'help.not_call' }));
    expect(en.indexOf('lang="en"')).toBeLessThan(en.indexOf('lang="hi"'));
  });
  it('dual prop stacks an ordinary key', () => {
    expect(view('en', createElement(Bi, { k: 'board.title', dual: true }))).toContain('bi-2');
  });
  it('every local helper obeys the same policy', () => {
    const cases = [
      createElement(Tx, { k: 'nearby2.title' }), createElement(SlipTx, { k: 'slip.print' }),
      createElement(Tx2, { k: 'b2.poster_print' }), createElement(Vx, { k: 'v2.take' }),
    ];
    for (const c of cases) expect(view('en', c), String(c.props.k)).not.toContain('bi-2');
    const dual = [
      createElement(Tx, { k: 'nearby2.not_call' }), createElement(SlipTx, { k: 'slip.no80g' }),
      createElement(Vx, { k: 'v2.hold_warn_title' }), createElement(Tx2, { k: 'b2.poster_print', dual: true }),
    ];
    for (const c of dual) expect(view('en', c), String(c.props.k)).toContain('bi-2');
  });
  it('Stacked collapses identical lines', () => {
    expect(view('en', createElement(Stacked, { k: 'x', dual: true, text: () => '112' }))).not.toContain('bi-2');
  });
});

const DEVANAGARI = /[\u0900-\u097F]/;
/** The language toggle shows each language in its own script by design. */
const LANG_NAME_KEYS = new Set(['gen.lang_toggle', 'gen.lang_short']);
/** Brand names, acronyms and addresses that stay Latin in Hindi text. */
const BRAND = new Set(['WhatsApp', 'DUSIB', 'Himmat', 'Plus', 'SOS', 'Telegram', 'GPS', 'Google', 'Maps', 'Apple', 'NDMA', 'SACHET', 'AQI',
  'Open-Meteo', 'Goonj', 'NCR', 'goonj.org', 'UPI', 'NGO', 'ngodarpan.gov.in', 'PAN', 'DPDP', 'SMS', 'OpenStreetMap', 'ODbL', 'Blanket', 'Run',
  'NDMA', 'iPhone', 'Safari', 'Play', 'Store', 'PDF']);
describe('dictionaries', () => {
  for (const [name, [en, hi]] of Object.entries(PAIRS)) {
    it(`${name}: en and hi have the same keys`, () => {
      expect(Object.keys(hi).filter((k) => !(k in en)), 'only in hi').toEqual([]);
      expect(Object.keys(en).filter((k) => !(k in hi)), 'only in en').toEqual([]);
    });
    it(`${name}: no untranslated values (hi has Hindi, en has no Devanagari)`, () => {
      const enLeak = Object.entries(en).filter(([k, v]) => DEVANAGARI.test(v) && !LANG_NAME_KEYS.has(k)).map(([k]) => k);
      expect(enLeak, 'Devanagari in en').toEqual([]);
      const hiLeak = Object.entries(hi).flatMap(([k, v]) => {
        if (LANG_NAME_KEYS.has(k)) return [];
        const words = v.replace(/\{\w+\}/g, '').replace(/https?:\/\/\S+/g, '').match(/[A-Za-z][A-Za-z0-9.\-]{2,}/g) ?? [];
        const bad = words.filter((w) => !BRAND.has(w));
        return bad.length ? [`${k}: ${bad.join(' ')}`] : [];
      });
      expect(hiLeak, 'English words in hi beyond brand names').toEqual([]);
    });
    it(`${name}: Hindi values use Latin digits`, () => {
      expect(Object.entries(hi).filter(([, v]) => /[\u0966-\u096F]/.test(v)).map(([k]) => k)).toEqual([]);
    });
  }
});
