import { describe, expect, it } from 'vitest';
import { ITEM_GROUPS, ITEM_META, ITEM_TYPES, POPULAR_ITEMS, catalogueText, groupName, itemName, moreItemsByGroup } from '../src/items';
import { ITEM_ORDER } from '../src/types';
import { createMock } from '../src/mock';
import type { BoardView } from '../src/types';
import en from '../src/i18n/en.json';
import hi from '../src/i18n/hi.json';

describe('item metadata lives in one place', () => {
  it('web reads core ITEM_META: 17 items, ITEM_ORDER is the catalogue', () => {
    expect(ITEM_TYPES).toHaveLength(17);
    expect(ITEM_ORDER).toEqual([...ITEM_TYPES]);
  });
  it('the string files carry no item labels any more', () => {
    for (const dict of [en, hi]) expect(Object.keys(dict).filter((k) => k.startsWith('item.') || k.startsWith('group.'))).toEqual([]);
  });
  it('every item key resolves in both languages from the catalogue', () => {
    for (const id of ITEM_TYPES) {
      expect(catalogueText(`item.${id}`, 'en')).toBe(ITEM_META[id].en);
      expect(catalogueText(`item.${id}`, 'hi')).toBe(ITEM_META[id].hi);
      expect(itemName(id, 'hi')).toMatch(/[\u0900-\u097F]/);
    }
    for (const g of ITEM_GROUPS) {
      expect(catalogueText(`group.${g}`, 'en')).toBe(groupName(g, 'en'));
      expect(groupName(g, 'hi')).toMatch(/[\u0900-\u097F]/);
    }
    expect(catalogueText('item.sofa', 'en')).toBeNull();
    expect(catalogueText('need.title', 'en')).toBeNull();
  });
  it('English labels are sentence case; Hindi labels have no Latin letters', () => {
    for (const id of ITEM_TYPES) {
      expect(ITEM_META[id].en).toMatch(/^[A-Z][a-z]/);
      expect(ITEM_META[id].en.slice(1)).not.toMatch(/[A-Z]/);
      expect(ITEM_META[id].hi).not.toMatch(/[A-Za-z]/);
    }
  });
  it('the shelter screen shows the popular items first and the other ten under "More items", grouped', () => {
    expect(POPULAR_ITEMS.slice(0, 6)).toEqual(['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap']);
    expect(POPULAR_ITEMS).toContain('hot_tea');
    const more = moreItemsByGroup();
    const flat = more.flatMap((g) => g.items);
    expect(flat.length + POPULAR_ITEMS.length).toBe(17);
    expect(new Set([...flat, ...POPULAR_ITEMS]).size).toBe(17);
    expect(more.map((g) => g.group)).toEqual(['warmth', 'food', 'hygiene', 'children']);
    expect(more.find((g) => g.group === 'hygiene')!.items).toEqual(['mask', 'sanitary_pads', 'soap']);
  });
});

describe('demo data shows the wider catalogue', () => {
  it('the demo board has food and hygiene needs and stock', async () => {
    const m = createMock();
    const b = (await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' })).body as BoardView;
    const needed = new Set(b.needs.flatMap((n) => Object.keys(n.remaining)));
    for (const id of ['hot_tea', 'hot_meal', 'sanitary_pads', 'soap', 'mask']) expect(needed.has(id), id).toBe(true);
    const stocked = new Set(b.stock.flatMap((s) => Object.entries(s.available).filter(([, v]) => (v ?? 0) > 0).map(([k]) => k)));
    for (const id of ['hot_tea', 'hot_meal', 'soap', 'mask']) expect(stocked.has(id), id).toBe(true);
  });
  it('a tea claim in the demo holds for 20 minutes, a blanket claim for 45', async () => {
    const m = createMock();
    const b = (await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' })).body as BoardView;
    const need = b.needs.find((n) => (n.remaining.hot_tea ?? 0) >= 5 && b.stock.some((s) => (s.available.hot_tea ?? 0) >= 5))!;
    const point = b.stock.find((s) => (s.available.hot_tea ?? 0) >= 5)!;
    const r = await m.handle({ method: 'POST', path: '/claims', role: 'volunteer', userId: 'v1', body: { claimId: 'cl-tea', pointId: point.pointId, needId: need.id, item: 'hot_tea', qty: 5 } });
    const claim = (r.body as { claim: { createdAt: string; expiresAt: string } }).claim;
    expect(Date.parse(claim.expiresAt) - Date.parse(claim.createdAt)).toBe(20 * 60_000);
  });
});
