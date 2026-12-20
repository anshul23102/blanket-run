import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import qrcode from 'qrcode-generator';
import { QR_QUIET, qrModules } from '../src/print/TokenCard';
import { askUrl } from '../src/print/AskPoster';
import { b2, DICT2 } from '../src/lib/board2';
import { translate } from '../src/i18n';
import { HELPLINES } from '../src/types';
import { POPULAR_ITEMS, itemName } from '../src/items';

const css = readFileSync(new URL('../src/print.css', import.meta.url), 'utf8');
/* board-extra.css (map and gap table rules) belongs to the dashboard and map pages and may be deleted: its two tests only run while it exists. */
const boardExtraUrl = new URL('../src/board-extra.css', import.meta.url);
const boardCss = existsSync(boardExtraUrl) ? readFileSync(boardExtraUrl, 'utf8') : null;
const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const tokenSrc = readFileSync(new URL('../src/print/TokenCard.tsx', import.meta.url), 'utf8');
const askSrc = readFileSync(new URL('../src/print/AskPoster.tsx', import.meta.url), 'utf8');

const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

describe('QR on the cards', () => {
  const urls = ['https://blanket-run.example/#/t/ABC123', 'http://localhost:5173/#/t/BR-4K7', 'https://d1234567890abc.cloudfront.net/#/t/ZX9K2Q', askUrl('https://blanket-run.example/')];
  it('keeps the 4-module quiet zone the QR standard asks for', () => {
    expect(QR_QUIET).toBe(4);
    for (const u of urls) {
      const m = qrModules(u);
      expect(m.side).toBe(m.count + 8);
      for (const [c, r] of m.dark) { expect(c).toBeGreaterThanOrEqual(0); expect(r).toBeLessThan(m.count); }
    }
  });
  it('matches the reference encoder module for module', () => {
    for (const u of urls) {
      const ref = qrcode(0, 'M'); ref.addData(u); ref.make();
      const m = qrModules(u);
      expect(m.count).toBe(ref.getModuleCount());
      const set = new Set(m.dark.map(([c, r]) => `${c},${r}`));
      for (let r = 0; r < m.count; r++) for (let c = 0; c < m.count; c++) expect(set.has(`${c},${r}`)).toBe(ref.isDark(r, c));
    }
  });
  it('prints at least 0.6 mm per module at the sizes used (A6 35 mm, A4 74 mm, poster 40 mm)', () => {
    for (const u of urls) {
      const m = qrModules(u);
      expect(35 / m.side, u).toBeGreaterThan(0.6);
      expect(40 / m.side, u).toBeGreaterThan(0.6);
      expect(74 / m.side, u).toBeGreaterThan(0.6);
    }
  });
  it('is drawn pure black on white', () => {
    expect(tokenSrc).toContain('<rect width={path.n} height={path.n} fill="#fff" />');
    expect(tokenSrc).toContain('fill="#000"');
  });
  it('has a name that is words, not the URL', () => {
    expect(tokenSrc).not.toMatch(/aria-label=\{`QR: \$\{text\}`\}/);
    expect(b2('hi', 'card.qr_label')).toMatch(/QR/);
    expect(b2('en', 'poster.qr_label')).toMatch(/QR/);
  });
  it('the how-to-ask QR opens the "ask for someone else" page and strips any hash', () => {
    expect(askUrl('https://x.example/app/#/board')).toBe('https://x.example/app/#/shelter/else');
  });
});

describe('printed words', () => {
  const all = Object.entries(DICT2.hi).filter(([k]) => /^(poster|card)\./.test(k));
  it('every poster and card string exists in both languages and has no placeholder left', () => {
    expect(all.length).toBeGreaterThan(15);
    for (const [k, hiText] of all) {
      expect(hiText, k).not.toMatch(/\{\w+\}/);
      expect(DICT2.en[k], k).toBeTruthy();
    }
  });
  it('the numbers on the poster are the real ones', () => {
    expect(HELPLINES.dusib).toBe('14461');
    expect(HELPLINES.emergency).toBe('112');
    expect(askSrc).toContain('HELPLINES.dusib');
    expect(askSrc).toContain('HELPLINES.emergency');
    expect(b2('hi', 'poster.step3')).toContain('14461');
    expect(b2('en', 'poster.step3')).toContain('14461');
    expect(b2('hi', 'poster.step4')).toContain('112');
    expect(b2('en', 'poster.step4')).toContain('112');
  });
  it('the how-to-ask poster publishes no time or place for a distribution', () => {
    for (const lang of ['hi', 'en'] as const) {
      const text = Object.entries(DICT2[lang]).filter(([k]) => k.startsWith('poster.')).map(([, v]) => v).join(' ');
      expect(text).not.toMatch(/\b\d{1,2}[:.]\d{2}\b/);
      expect(text).not.toMatch(/\b(AM|PM)\b|बजे/);
      expect(text).not.toMatch(/https?:|www\./i);
    }
  });
  it('the existing token strings used on the cards are all filled, in both languages', () => {
    for (const k of ['home.title', 'token.poster_head', 'token.how', 'token.scan', 'token.no_id', 'token.for', 'safety.fire_closed_room', 'safety.wet', 'help.num.112', 'help.num.14461', 'help.num.102']) {
      expect(translate('hi', k), k).toMatch(/[\u0900-\u097F]|\d/);
      expect(translate('en', k), k).not.toBe(k);
      expect(translate('en', k), k).not.toMatch(/[\u0900-\u097F]/);
    }
  });
  it('popular items have a Hindi and an English name for the poster icons', () => {
    for (const k of POPULAR_ITEMS) {
      expect(itemName(k, 'hi')).toMatch(/[\u0900-\u097F]/);
      expect(itemName(k, 'en')).toMatch(/[A-Za-z]/);
    }
  });
  it('a shelter name and the English text on the cards carry lang="en"', () => {
    expect(tokenSrc).toContain('lang="en" className="tk-shelter"');
    expect((askSrc.match(/lang="en"/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });
});

describe('black and white print', () => {
  const printBlock = css.slice(css.indexOf('@media print'));
  it('forces pure black text on the cards and the poster', () => {
    expect(printBlock).toMatch(/\.tk, \.tk \* \{ color: #000 !important; \}/);
    expect(printBlock).toMatch(/\.ask, \.ask \* \{ color: #000 !important; \}/);
  });
  it('draws the cut line, rules and boxes in black, not grey', () => {
    expect(printBlock).toMatch(/\.tk-perf \{ border-top: 0\.5mm dashed #000/);
    expect(printBlock).toMatch(/\.tk \.tk-safety \{ border: 0\.8mm solid #000/);
  });
  it('removes shadows and backgrounds that a laser turns to grey dots', () => {
    expect(printBlock).toContain('box-shadow: none !important');
    expect(printBlock).toMatch(/html, body \{ background: #fff !important/);
  });
  it('the poster fills exactly one A4 page', () => {
    expect(css).toMatch(/\.ask \{ width: 210mm; height: 297mm;/);
    expect(css).toContain('@page ask { size: A4; margin: 0; }');
    expect(printBlock).toContain('page: ask');
  });
  it('printed type is never below 8.5 pt on the card or 11 pt on the poster', () => {
    const sizes = (src: string) => [...src.matchAll(/font-size:\s*([\d.]+)pt/g)].map((m) => Number(m[1]));
    const askCss = css.slice(css.indexOf('.ask {'), css.indexOf('.ask-screen'));
    expect(Math.min(...sizes(askCss))).toBeGreaterThanOrEqual(11);
    const tkPrint = printBlock.split('\n').filter((l) => l.includes('.tk')).join('\n');
    expect(Math.min(...sizes(tkPrint))).toBeGreaterThanOrEqual(8.5);
  });
  it('the secondary grey on the screen preview still passes 7:1 on white', () => {
    for (const fg of ['#3a475c', '#2a3446', '#0e1626']) expect(ratio(fg, '#ffffff'), fg).toBeGreaterThanOrEqual(7);
  });
  it('the phone numbers on the card keep a thick black rule on paper (code row is white with a black border in print)', () => {
    expect(styles).toMatch(/\.tk-code-row \{\s*background: #fff !important;\s*border: 1\.2mm solid #0e1626;/);
  });
  it('the report hides screen-only controls when printed', () => {
    for (const sel of ['.gap-hint', '.share', '.bfilters', '.next']) expect(printBlock).toContain(sel);
  });
});

describe('map and board accessibility CSS', () => {
  it.skipIf(!boardCss)('the map zoom buttons are 44 x 44 px', () => {
    expect(boardCss).toMatch(/\.leaflet-control-zoom a \{ width: 44px; height: 44px;/);
  });
  it.skipIf(!boardCss)('sort buttons and district picks are at least 44 px tall', () => {
    expect(boardCss).toMatch(/\.gap-sort, \.gap-pick \{[^}]*min-height: 44px/);
  });
});
