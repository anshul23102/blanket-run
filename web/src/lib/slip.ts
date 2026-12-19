// Delivery slip: pure helpers. Counts only. No names, phones, photos or ID numbers are ever put on or stored for a slip.
import type { ItemType } from '@br/core';
import { ITEM_TYPES } from '../items';
import hi from '../i18n/slip.hi.json';
import en from '../i18n/slip.en.json';

export const SLIP_DICT: Record<'hi' | 'en', Record<string, string>> = { hi, en };

export function slipText(lang: 'hi' | 'en', k: string, v?: Record<string, string | number>): string {
  return (SLIP_DICT[lang][k] ?? SLIP_DICT.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => (v && n in v ? String(v[n]) : `{${n}}`));
}

export interface SlipInput {
  items: Partial<Record<ItemType, number>>;
  /** Collection point name (a place, not a person). */
  from: string;
  /** Shelter name. */
  to: string;
  /** ISO time of delivery; omit for a blank date line to fill by hand. */
  at?: string;
  simulated?: boolean;
}

export interface SlipRow { item: ItemType; count: number }

/** Whole, positive counts only; anything else (NaN, negative, fractions, unknown item) is dropped. */
export function slipRows(items: SlipInput['items']): SlipRow[] {
  const rows: SlipRow[] = [];
  for (const item of ITEM_TYPES) {
    const n = items[item];
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) rows.push({ item, count: Math.floor(n) });
  }
  return rows.filter((r) => r.count > 0);
}

export const slipTotal = (rows: SlipRow[]): number => rows.reduce((s, r) => s + r.count, 0);

/** "19/12/2026" and "21:40" in India time, independent of the device zone. Empty strings when no valid time. */
export function slipWhen(at?: string): { date: string; time: string } {
  if (!at) return { date: '', time: '' };
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const hh = g('hour') === '24' ? '00' : g('hour');
  return { date: `${g('day')}/${g('month')}/${g('year')}`, time: `${hh}:${g('minute')}` };
}

/** Number of blank rows added so a hand-filled slip always has room. Total rows never exceed this. */
export const SLIP_MIN_ROWS = 6;
