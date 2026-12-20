/**
 * Directory data and filters. Pure, tested directly. Source: data/directory.json (built from docs/research/18-directory.md).
 * Rules kept here: the 12 ranked entries come first; entries the research says to hide stay hidden until verified, behind
 * a toggle; conflicts are shown honestly (102 only, with the conflict noted); no caretaker phones are ever stored.
 */
import directoryJson from '../../../../data/directory.json';
import { rt } from './text';

export type Status = 'verified' | 'secondary' | 'unverified';
export type Category = 'emergency' | 'shelter' | 'food' | 'health' | 'police' | 'women' | 'ngo' | 'official';
export type HiddenReason = 'unverified' | 'conflict' | 'offtopic';

export interface Entry {
  id: string; nameEn: string; nameHi: string; category: Category;
  /** Numbers exactly as published; dial with telHref. */
  phones: string[];
  /** Digits with country code, for wa.me. Official channels only. */
  whatsapp: string | null;
  whatsappNote?: boolean; missedCall?: boolean;
  /** Entry id whose number to call (a team reached through a control room). */
  via?: string;
  /** Key in directory.*.json: `h.*` or `hr.<id>`. */
  hours: string;
  /** DUSIB district slugs, or `all`. */
  districts: string[];
  sourceUrl: string; status: Status; checkedOn: string;
  rank: number | null; hidden: HiddenReason | null; conflict: boolean;
}
interface DirFile { meta: { checkedOn: string }; entries: Entry[] }
const FILE = directoryJson as unknown as DirFile;

export const ENTRIES: Entry[] = FILE.entries;
export const CHECKED_ON = FILE.meta.checkedOn;
export const CATEGORIES: Category[] = ['emergency', 'shelter', 'food', 'health', 'police', 'women', 'ngo', 'official'];
const byId = new Map(ENTRIES.map((e) => [e.id, e]));
export const getEntry = (id: string): Entry | undefined => byId.get(id);

/** `tel:` only. The app never places a call; the person taps. Keeps digits and a leading plus. */
export function telHref(n: string): string {
  return `tel:${n.replace(/[^\d+]/g, '')}`;
}
/** `https://wa.me/<digits>` only. */
export function waHref(digits: string): string {
  return `https://wa.me/${digits.replace(/\D/g, '')}`;
}
/** Number of an entry that another entry points to (`via`). */
export function viaNumber(e: Entry): string | null {
  const v = e.via ? getEntry(e.via) : undefined;
  return v?.phones[0] ?? null;
}

const STATUS_ORDER: Record<Status, number> = { verified: 0, secondary: 1, unverified: 2 };

/** The twelve entries that are always on top, in the research order (docs/research/18-directory.md). */
export function rankedEntries(list: readonly Entry[] = ENTRIES): Entry[] {
  return list.filter((e) => e.rank !== null).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
}
export const visibleEntries = (showHidden: boolean, list: readonly Entry[] = ENTRIES): Entry[] => list.filter((e) => showHidden || !e.hidden);

export function countsByStatus(list: readonly Entry[]): Record<Status, number> {
  const c: Record<Status, number> = { verified: 0, secondary: 0, unverified: 0 };
  for (const e of list) c[e.status] += 1;
  return c;
}

/** Entries for everyone (`all`) match any district; otherwise the slug must be listed. */
export const matchesDistrict = (e: Entry, district: string): boolean => district === 'all' || e.districts.includes('all') || e.districts.includes(district);

/** Lower-case haystack in both languages plus digits of the numbers, so "112", "ambulance" and "एम्बुलेंस" all find things. */
export function haystack(e: Entry): string {
  return [e.nameEn, e.nameHi, rt('en', `sv.${e.id}`), rt('hi', `sv.${e.id}`), ...e.phones, e.phones.join('').replace(/\D/g, '')].join(' ').toLowerCase();
}

export interface DirFilter { q: string; category: Category | 'all'; district: string; showHidden: boolean }
export const NO_DIR_FILTER: DirFilter = { q: '', category: 'all', district: 'all', showHidden: false };

export function filterEntries(list: readonly Entry[], f: DirFilter): Entry[] {
  const toks = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return visibleEntries(f.showHidden, list)
    .filter((e) => (f.category === 'all' || e.category === f.category) && matchesDistrict(e, f.district) && toks.every((t) => haystack(e).includes(t)))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

/** Group by category in display order; empty groups are dropped. */
export function groupByCategory(list: readonly Entry[]): { category: Category; entries: Entry[] }[] {
  return CATEGORIES.map((category) => ({ category, entries: list.filter((e) => e.category === category) })).filter((g) => g.entries.length > 0);
}

/** Hostname of a source link for display ("delhipolice.gov.in"). */
export function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}
