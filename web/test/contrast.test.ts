import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Reads src/tokens.css and checks every foreground/background pair the UI uses.
 * Targets: 7:1 for night body text (volunteers outdoors), 4.5:1 for all other text, 3:1 for the focus ring
 * and for control borders. A token change that drops a pair below its target fails here.
 */
const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');

function block(selector: RegExp): Record<string, string> {
  const m = css.match(selector);
  if (!m) throw new Error(`no block ${selector}`);
  const out: Record<string, string> = {};
  for (const [, k, v] of m[1]!.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[k!] = v!;
  return out;
}
const root = block(/:root\s*\{([^}]*--slot:[^}]*)\}/);
const night = { ...root, ...block(/:root,\s*\[data-theme='night'\]\s*\{([^}]*)\}/) };
const day = { ...root, ...block(/\[data-theme='day'\]\s*\{([^}]*)\}/) };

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

/** Pairs that exist in both themes at 4.5:1. */
const common: Pair[] = [
  ['ink', 'bg', 4.5, 'body on page'], ['ink', 'surface', 4.5, 'body on card'], ['ink', 'surface-2', 4.5, 'body on raised'], ['ink', 'surface-3', 4.5, 'body on pressed'],
  ['ink-2', 'bg', 4.5, 'secondary on page'], ['ink-2', 'surface', 4.5, 'secondary on card'], ['ink-2', 'surface-2', 4.5, 'secondary on raised'], ['ink-2', 'surface-3', 4.5, 'secondary on pressed'],
  ['ink-3', 'surface', 4.5, 'placeholder'], ['ink-3', 'surface-2', 4.5, 'placeholder on raised'],
  ['primary-ink', 'primary', 4.5, 'primary button'], ['primary-ink', 'primary-hover', 4.5, 'primary hover'],
  ['go-ink', 'go', 4.5, 'go button'], ['stop-ink', 'stop', 4.5, 'danger button'],
  ['stop', 'stop-bg', 4.5, 'danger text on tint'], ['go', 'go-bg', 4.5, 'delivered chip'], ['warn', 'warn-bg', 4.5, 'claimed chip'], ['move', 'move-bg', 4.5, 'on-the-way chip'],
  ['idle', 'surface', 4.5, 'open chip'], ['idle', 'bg', 4.5, 'open chip on page'],
  ['ink', 'stop-bg', 4.5, 'body on danger tint'], ['ink', 'warn-bg', 4.5, 'body on warn tint'], ['ink', 'move-bg', 4.5, 'body on info tint'], ['ink', 'go-bg', 4.5, 'body on go tint'],
  ['ink-2', 'stop-bg', 4.5, 'secondary on danger tint'], ['ink-2', 'warn-bg', 4.5, 'secondary on warn tint'], ['ink-2', 'move-bg', 4.5, 'secondary on info tint'],
  ['primary', 'surface', 3, 'help icon on card'], ['focus', 'bg', 3, 'focus ring on page'], ['focus', 'surface', 3, 'focus ring on card'],
  ['line-strong', 'surface', 3, 'control border on card'], ['line-strong', 'bg', 3, 'control border on page'],
  ['slot-digit', 'slot', 7, 'amber digits'], ['slot-stop', 'slot', 4.5, 'red digits'], ['slot-clear', 'slot', 4.5, 'green digits'], ['slot-ink-2', 'slot', 4.5, 'slot caption'],
];
/** Night body text must clear 7:1 (outdoors, cold, tired eyes). */
const nightBody: Pair[] = [
  ['ink', 'bg', 7, 'night body on page'], ['ink', 'surface', 7, 'night body on card'], ['ink', 'surface-2', 7, 'night body on raised'], ['ink', 'surface-3', 7, 'night body on pressed'],
  ['ink-2', 'bg', 7, 'night secondary on page'], ['ink-2', 'surface', 7, 'night secondary on card'], ['ink-2', 'surface-2', 7, 'night secondary on raised'], ['ink-2', 'surface-3', 7, 'night secondary on pressed'],
  ['ink', 'stop-bg', 7, 'night body on danger tint'], ['ink', 'warn-bg', 7, 'night body on warn tint'], ['ink', 'move-bg', 7, 'night body on info tint'], ['ink', 'go-bg', 7, 'night body on go tint'],
];
const dayBody: Pair[] = [['ink', 'bg', 7, 'day body on page'], ['ink', 'surface', 7, 'day body on card'], ['ink-2', 'surface', 7, 'day secondary on card']];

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

check('night theme', night, [...common, ...nightBody]);
check('day theme', day, [...common, ...dayBody]);
