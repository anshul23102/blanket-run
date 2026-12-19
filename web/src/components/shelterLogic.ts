/**
 * Pure helpers for the shelter caretaker screen: search that works in Hindi and English, quick bundles,
 * the plain read-back sentence, "remember on this phone" storage and the press-and-hold schedule.
 * No React, so it is tested directly. Counts only: nothing here ever holds a name, phone or photo of a person.
 */
import { haversineKm } from '@br/core';
import { ITEM_META, isItemType, MAX_CLAIM_QTY, MAX_SERVINGS_QTY } from '../items';
import { ITEM_ORDER, type Counts, type ItemType, type NeedFlags } from '../types';

/* ---------- search: Hindi and English ---------- */

/** Hindi district names for the 11 DUSIB districts in data/shelters.json (standard Delhi district names). */
export const DISTRICT_HI: Record<string, string> = {
  Central: 'मध्य', East: 'पूर्व', 'New Delhi': 'नई दिल्ली', North: 'उत्तर', 'North East': 'उत्तर पूर्व',
  'North West': 'उत्तर पश्चिम', Shahdara: 'शाहदरा', South: 'दक्षिण', 'South East': 'दक्षिण पूर्व',
  'South West': 'दक्षिण पश्चिम', West: 'पश्चिम',
};

/** Devanagari consonant to a sound class shared with the Latin side ("C" = ch). Vowels, matras, halant and ह are dropped. */
const DEV: Record<string, string> = {
  'क': 'k', 'ख': 'k', 'ग': 'g', 'घ': 'g', 'ङ': 'n', 'च': 'C', 'छ': 'C', 'ज': 'j', 'झ': 'j', 'ञ': 'n', 'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n', 'प': 'p', 'फ': 'p', 'ब': 'b', 'भ': 'b', 'म': 'm', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v', 'श': 's', 'ष': 's', 'स': 's', 'ं': 'n', 'ँ': 'n', 'ऩ': 'n', 'ऱ': 'r',
};

const hasDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);

/** Collapse a word to its consonant skeleton so "Kabool", "Kabul" and "काबुल" meet: "kbl". Deliberately lossy. */
export function skeleton(word: string): string {
  let out = '';
  if (hasDevanagari(word)) {
    for (const ch of word.normalize('NFC').replace(/\u093C/g, '')) out += DEV[ch] ?? '';
  } else {
    let w = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    w = w.replace(/ch+/g, 'C').replace(/sh/g, 's').replace(/([kgtdbpj])h/g, '$1').replace(/ck/g, 'k')
      .replace(/f/g, 'p').replace(/[qc]/g, 'k').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j');
    out = w.replace(/[aeiouyh]/g, '');
  }
  return out.replace(/(.)\1+/g, '$1');
}

const words = (s: string) => s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

export interface SearchOption { id: string; name: string; district?: string; lat?: number | null; lon?: number | null }
export interface SearchArea { id: string; hi: string; en: string; lat: number; lon: number }
export interface Hit<T extends SearchOption> { option: T; /** Set when found by area: distance in km from the area centre. */ km?: number; area?: string }

/** Within this distance of an area centre a shelter counts as "in the area". About a 30 minute walk. */
export const AREA_RADIUS_KM = 2.5;

function tokenMatches(token: string, o: SearchOption): boolean {
  const district = o.district ?? '';
  const dhi = DISTRICT_HI[district] ?? '';
  if (hasDevanagari(token)) {
    if (dhi.includes(token)) return true;
    const sk = skeleton(token);
    return sk.length > 0 && [...words(o.name), ...words(district)].some((w) => skeleton(w).startsWith(sk));
  }
  const t = token.toLowerCase();
  if (`${o.name} ${district} ${o.id}`.toLowerCase().includes(t)) return true;
  const sk = skeleton(token);
  return sk.length > 1 && words(o.name).some((w) => skeleton(w).startsWith(sk));
}

export function matchArea(q: string, areas: readonly SearchArea[]): SearchArea | undefined {
  const query = q.trim();
  if (query.length < 2) return undefined;
  const toks = words(query);
  if (!toks.length) return undefined;
  return areas.find((a) =>
    toks.every((t) => {
      if (hasDevanagari(t)) return a.hi.includes(t) || words(a.hi).some((w) => skeleton(w).startsWith(skeleton(t)));
      return a.en.toLowerCase().includes(t.toLowerCase());
    }),
  );
}

/** Search by name, district (Hindi or English), id, or neighbourhood. Empty query returns everything in order. */
export function searchShelters<T extends SearchOption>(options: readonly T[], q: string, areas: readonly SearchArea[] = []): Hit<T>[] {
  const query = q.trim();
  if (!query) return options.map((option) => ({ option }));
  const toks = words(query);
  /* "उत्तर पूर्व" is a district, not two name fragments: when the words form a Hindi district name, list that district only. */
  if (hasDevanagari(query)) {
    const districts = Object.entries(DISTRICT_HI).filter(([, h]) => toks.every((t) => h.includes(t))).map(([d]) => d);
    if (districts.length) return options.filter((o) => districts.includes(o.district ?? '')).map((option) => ({ option }));
  }
  const byName = options.filter((o) => toks.length > 0 && toks.every((t) => tokenMatches(t, o))).map((option) => ({ option }));
  const area = matchArea(query, areas);
  if (!area) return byName;
  const near: Hit<T>[] = [];
  for (const o of options) {
    if (typeof o.lat !== 'number' || typeof o.lon !== 'number') continue;
    const km = haversineKm({ lat: area.lat, lon: area.lon }, { lat: o.lat, lon: o.lon });
    if (km <= AREA_RADIUS_KM) near.push({ option: o, km, area: area.id });
  }
  near.sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  const seen = new Set(near.map((h) => h.option.id));
  return [...near, ...byName.filter((h) => !seen.has(h.option.id))];
}

/* ---------- quick bundles ---------- */

export interface Preset { id: string; counts: Counts }
/**
 * One-tap bundles. They are shortcuts for typing numbers, not claims about what a shelter needs. Every id is a real
 * ITEM_META key and every quantity is within the per-claim limit (checked in tests).
 */
export const PRESETS: readonly Preset[] = [
  { id: 'b10', counts: { blanket: 10 } },
  { id: 'b30', counts: { blanket: 30 } },
  { id: 'b30k8', counts: { blanket: 30, jacket_child: 8 } },
  { id: 'tea50', counts: { hot_tea: 50 } },
];

export const maxFor = (item: ItemType): number => (ITEM_META[item].unit === 'servings' ? MAX_SERVINGS_QTY : MAX_CLAIM_QTY);

/** "30 कंबल, 8 बच्चों की जैकेट" in one language, in catalogue order. */
export function itemsPhrase(lang: 'hi' | 'en', counts: Counts): string {
  return ITEM_ORDER.filter((k) => (counts[k] ?? 0) > 0).map((k) => `${counts[k]} ${ITEM_META[k][lang]}`).join(', ');
}
export const totalOf = (counts: Counts): number => ITEM_ORDER.reduce((s, k) => s + (counts[k] ?? 0), 0);

/** Drop zero and unknown entries so only real counts are sent and stored. */
export function cleanCounts(counts: Counts): Counts {
  const out: Counts = {};
  for (const k of ITEM_ORDER) {
    const n = Math.floor(Number(counts[k] ?? 0));
    if (n > 0 && isItemType(k)) out[k] = Math.min(n, maxFor(k));
  }
  return out;
}

/* ---------- remembered on this phone (counts and ids only) ---------- */

export const KEY_SHELTER = 'br-my-shelter';
export const KEY_RECENT = 'br-recent-shelters';
export const KEY_LAST = 'br-last-need';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const store = (s?: Store | null): Store | null => {
  if (s !== undefined) return s;
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

export function readRecent(s?: Store | null): string[] {
  try {
    const v = JSON.parse(store(s)?.getItem(KEY_RECENT) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 3) : [];
  } catch { return []; }
}
export function pushRecent(id: string, s?: Store | null): string[] {
  const next = [id, ...readRecent(s).filter((x) => x !== id)].slice(0, 3);
  try { store(s)?.setItem(KEY_RECENT, JSON.stringify(next)); } catch { /* private mode: nothing remembered */ }
  return next;
}

export interface LastNeed {
  shelterId: string;
  /** ISO time the caretaker confirmed the send. */
  at: string;
  counts: Counts;
  people: number;
  flags: NeedFlags;
  state: 'sent' | 'queued' | 'rejected';
}
export function readLast(s?: Store | null): LastNeed | null {
  try {
    const v = JSON.parse(store(s)?.getItem(KEY_LAST) ?? 'null') as Partial<LastNeed> | null;
    if (!v || typeof v.shelterId !== 'string' || typeof v.at !== 'string' || typeof v.counts !== 'object' || !v.counts) return null;
    const state = v.state === 'queued' || v.state === 'rejected' ? v.state : 'sent';
    return { shelterId: v.shelterId, at: v.at, counts: cleanCounts(v.counts), people: Math.max(0, Number(v.people) || 0), flags: { womenChildren: false, elderly: false, wetNight: false, ...(v.flags ?? {}) } as NeedFlags, state };
  } catch { return null; }
}
export function writeLast(v: LastNeed, s?: Store | null): void {
  try { store(s)?.setItem(KEY_LAST, JSON.stringify({ ...v, counts: cleanCounts(v.counts) })); } catch { /* private mode */ }
}

/* ---------- press and hold ---------- */

/** First repeat after 450 ms, then every 140 ms; after 2 s of holding each repeat jumps by 5, after 4 s by 10. */
export const HOLD_FIRST_MS = 450;
export const HOLD_EVERY_MS = 140;
export function holdStep(heldMs: number): number {
  return heldMs >= 4000 ? 10 : heldMs >= 2000 ? 5 : 1;
}
/** Apply one step of `dir` (+1/-1) to `value`, clamped. */
export function stepValue(value: number, dir: 1 | -1, amount: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value + dir * amount));
}
