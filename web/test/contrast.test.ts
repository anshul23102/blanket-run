import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Reads src/tokens.css ("Raat Patti") and checks every foreground/background pair the UI uses.
 * Targets: 7:1 for night text (volunteers outdoors, cold, tired eyes), 4.5:1 for day text, 3:1 for the focus ring,
 * control borders and rules that carry meaning. A token change that drops a pair below its target fails here.
 */
const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');

/** Merge every block whose selector list matches (the theme blocks appear twice: values, then legacy aliases). */
function blocks(selector: RegExp): Record<string, string> {
  const out: Record<string, string> = {};
  let found = false;
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!selector.test(m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').trim())) continue;
    found = true;
    for (const [, k, v] of m[2]!.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[k!] = v!;
  }
  if (!found) throw new Error(`no block ${selector}`);
  return out;
}
const night = blocks(/^:root,\s*\[data-theme='night'\]$/);
const day = blocks(/^\[data-theme='day'\]$/);

const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
export const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

type Pair = [fg: string, bg: string, min: number, what: string];

const GROUNDS = ['bg', 'paper'];
const TEXT = ['ink', 'ink-2', 'ink-3', 'primary', 'go', 'stop', 'warn'];
const WASH: [string, string][] = [['stop', 'w-stop'], ['go', 'w-go'], ['warn', 'w-warn'], ['move', 'w-info'], ['primary', 'w-info']];

/** Text roles on the ground and on paper, at the per-theme target. */
const textPairs = (min: number): Pair[] => TEXT.flatMap((fg) => GROUNDS.map((bg): Pair => [fg, bg, min, `${fg} text on ${bg}`]));

/** Pairs that must clear 4.5:1 in both themes. */
const common: Pair[] = [
  ...['w-stop', 'w-go', 'w-warn', 'w-info'].flatMap((w) => ['ink', 'ink-2'].map((fg): Pair => [fg, w, 4.5, `${fg} on ${w}`])),
  ...WASH.map(([fg, w]): Pair => [fg, w, 4.5, `${fg} tag on ${w}`]),
  ['ink', 'surface-2', 4.5, 'ink on raised'], ['ink', 'surface-3', 4.5, 'ink on pressed'],
  ['ink-2', 'surface-2', 4.5, 'secondary on raised'], ['ink-2', 'surface-3', 4.5, 'secondary on pressed'],
  ['ink-3', 'surface-2', 4.5, 'caption on raised'], ['ink-3', 'surface-3', 4.5, 'caption on pressed'],
  ['on-primary', 'primary', 4.5, 'primary button'], ['on-primary', 'primary-hover', 4.5, 'primary button hover'],
  ['go-ink', 'go', 4.5, 'helpline / go button'], ['stop-ink', 'stop', 4.5, 'danger button'], ['badge-ink', 'stop', 4.5, 'count badge'],
  ['l0-ink', 'l0', 4.5, 'cold level 0'], ['l1-ink', 'l1', 4.5, 'cold level 1'], ['l2-ink', 'l2', 4.5, 'cold level 2'], ['l3-ink', 'l3', 4.5, 'cold level 3'],
  ['idle', 'paper', 4.5, 'open status'], ['idle', 'bg', 4.5, 'open status on ground'],
  ['slot-digit', 'slot', 4.5, 'numeral'], ['slot-stop', 'slot', 4.5, 'red numeral'], ['slot-clear', 'slot', 4.5, 'green numeral'], ['slot-ink-2', 'slot', 4.5, 'numeral caption'],
  ['rule-s', 'bg', 3, 'rule that carries meaning on ground'], ['rule-s', 'paper', 3, 'control border on paper'],
  ['focus', 'bg', 3, 'focus ring on ground'], ['focus', 'paper', 3, 'focus ring on paper'], ['focus', 'surface-3', 3, 'focus ring on pressed'],
];
/** Night: all text 7:1, level text 7:1, washes 6.5:1 (tags). */
const nightOnly: Pair[] = [
  ...textPairs(7),
  ['ink', 'surface-2', 7, 'night ink on raised'], ['ink', 'surface-3', 7, 'night ink on pressed'], ['ink-2', 'surface-3', 7, 'night secondary on pressed'],
  ...['w-stop', 'w-go', 'w-warn', 'w-info'].flatMap((w) => ['ink', 'ink-2'].map((fg): Pair => [fg, w, 7, `night ${fg} on ${w}`])),
  ...WASH.map(([fg, w]): Pair => [fg, w, 6.5, `night ${fg} tag on ${w}`]),
  ['l0-ink', 'l0', 7, 'night level 0'], ['l1-ink', 'l1', 7, 'night level 1'], ['l2-ink', 'l2', 7, 'night level 2'], ['l3-ink', 'l3', 7, 'night level 3'],
  ['on-primary', 'primary', 7, 'night primary button'], ['go-ink', 'go', 7, 'night helpline button'], ['stop-ink', 'stop', 7, 'night danger button'],
];
/** Day: text 4.5:1, ink and ink-2 at 7:1 for body. */
const dayOnly: Pair[] = [
  ...textPairs(4.5),
  ['ink', 'bg', 7, 'day body on ground'], ['ink', 'paper', 7, 'day body on paper'], ['ink-2', 'bg', 7, 'day secondary on ground'], ['ink-2', 'paper', 7, 'day secondary on paper'],
];

function check(name: string, theme: Record<string, string>, pairs: Pair[]) {
  describe(name, () => {
    for (const [fg, bg, min, what] of pairs) {
      it(`${what}: ${fg} on ${bg} >= ${min}:1`, () => {
        expect(theme[fg], `--${fg} missing`).toBeTruthy();
        expect(theme[bg], `--${bg} missing`).toBeTruthy();
        expect(ratio(theme[fg]!, theme[bg]!)).toBeGreaterThanOrEqual(min);
      });
    }
  });
}

check('night theme', night, [...common, ...nightOnly]);
check('day theme', day, [...common, ...dayOnly]);

describe('legacy aliases still equal their new names', () => {
  const alias: [string, string][] = [['surface', 'paper'], ['line', 'rule'], ['line-strong', 'rule-s'], ['primary-ink', 'on-primary'], ['stop-bg', 'w-stop'], ['go-bg', 'w-go'], ['warn-bg', 'w-warn'], ['move-bg', 'w-info']];
  for (const [name, theme] of [['night', night], ['day', day]] as const) {
    for (const [a, b] of alias) {
      it(`${name}: --${a} = --${b}`, () => expect(theme[a]).toBe(theme[b]));
    }
  }
});

describe('fonts and scale', () => {
  it('declares eight sizes with a 14 px floor and a Hindi line height of 1.65', () => {
    for (const t of ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']) expect(css).toMatch(new RegExp(`--t-${t}:`));
    expect(css).toMatch(/--t-xs:\s*0\.875rem/);
    expect(css).toMatch(/--lh-hindi:\s*1\.65/);
  });
  it('uses one 4 px radius and no shadows', () => {
    expect(css).toMatch(/--r:\s*4px/);
    expect(css).toMatch(/--r-pill:\s*var\(--r\)/);
    expect(css).toMatch(/--shadow:\s*none/);
  });
});
