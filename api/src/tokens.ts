// Token cards: a short code printed on a shelter's card and posters (e.g. BR-4K7Q).
// Shared by the HTTP API (GET /tokens/{code}) and the Telegram bot (/start <code>).
import { createHash } from 'node:crypto';
import type { Shelter } from '../../core/src/types.js';

// No 0/O/1/I: the code is read aloud and copied by hand.
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TOKEN_RE = /^BR-[A-Z0-9]{3,6}$/;

/** Deterministic short code printed on a shelter's token card, e.g. BR-4K7Q. */
export function tokenForShelter(shelterId: string): string {
  const h = createHash('sha256').update(`blanket-run:${shelterId}`).digest();
  let code = '';
  for (let i = 0; i < 4; i++) code += TOKEN_ALPHABET[h[i]! % TOKEN_ALPHABET.length];
  return `BR-${code}`;
}

/** Normalises user input ("br-4k7q ", "BR4K7Q") to the printed form, or null. */
export function normaliseToken(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/^BR-?/, 'BR-');
  return TOKEN_RE.test(s) ? s : null;
}

/** code -> shelter id lookup over the bundled shelter list (built once). */
export function createTokenResolver(shelters: Pick<Shelter, 'id'>[]): (raw: string) => string | null {
  const byCode = new Map(shelters.map((s) => [tokenForShelter(s.id), s.id]));
  return (raw) => {
    const code = normaliseToken(raw);
    return code ? (byCode.get(code) ?? null) : null;
  };
}
