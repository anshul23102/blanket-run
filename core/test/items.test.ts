import { describe, it, expect } from 'vitest';
import { ITEM_META, ITEM_TYPES, ITEM_GROUPS, GROUP_LABELS, POPULAR_ITEMS, holdMinutesFor, maxClaimQty, itemsInGroup, isItemType, CLAIM_HOLD_MINUTES, PERISHABLE_HOLD_MINUTES } from '../src/index.js';

describe('item catalogue', () => {
  it('has 17 items and keeps the original six ids first and unchanged', () => {
    expect(ITEM_TYPES).toHaveLength(17);
    expect(ITEM_TYPES.slice(0, 6)).toEqual(['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap']);
    expect(new Set(ITEM_TYPES).size).toBe(17);
  });
  it('derives ITEM_TYPES from ITEM_META', () => {
    expect([...ITEM_TYPES].sort()).toEqual(Object.keys(ITEM_META).sort());
  });
  it('covers all four groups and every item has a group, both labels and a unit', () => {
    expect(ITEM_GROUPS).toEqual(['warmth', 'food', 'hygiene', 'children']);
    for (const g of ITEM_GROUPS) {
      expect(itemsInGroup(g).length).toBeGreaterThan(0);
      expect(GROUP_LABELS[g].en.length).toBeGreaterThan(0);
      expect(GROUP_LABELS[g].hi).toMatch(/[\u0900-\u097F]/);
    }
    for (const id of ITEM_TYPES) {
      const m = ITEM_META[id];
      expect(ITEM_GROUPS).toContain(m.group);
      expect(m.en).toMatch(/^[A-Z]/); // sentence case: first letter capital
      expect(m.hi).toMatch(/^[\u0900-\u097F]/);
      expect(['pieces', 'servings', 'packs']).toContain(m.unit);
    }
    expect(ITEM_TYPES.reduce((n, i) => n + (itemsInGroup(ITEM_META[i].group).includes(i) ? 1 : 0), 0)).toBe(17);
  });
  it('perishables (hot tea, hot meal) hold 20 minutes and nothing else is perishable', () => {
    const perishable = ITEM_TYPES.filter((i) => ITEM_META[i].perishable).sort();
    expect(perishable).toEqual(['hot_meal', 'hot_tea']);
    for (const i of perishable) expect(holdMinutesFor(i)).toBe(PERISHABLE_HOLD_MINUTES);
    expect(PERISHABLE_HOLD_MINUTES).toBe(20);
  });
  it('non-perishables keep the existing hold (CLAIM_HOLD_MINUTES, default 45)', () => {
    for (const i of ITEM_TYPES.filter((x) => !ITEM_META[x].perishable)) expect(holdMinutesFor(i)).toBe(CLAIM_HOLD_MINUTES);
    expect(CLAIM_HOLD_MINUTES).toBe(45);
  });
  it('allows 200 servings for food and 50 for everything else', () => {
    expect(maxClaimQty('hot_tea')).toBe(200);
    expect(maxClaimQty('hot_meal')).toBe(200);
    for (const i of ITEM_TYPES.filter((x) => ITEM_META[x].unit !== 'servings')) expect(maxClaimQty(i)).toBe(50);
  });
  it('lists the popular items first on the shelter screen', () => {
    expect(POPULAR_ITEMS).toEqual(['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap', 'hot_tea']);
  });
  it('isItemType accepts ids only, not prototype keys', () => {
    expect(isItemType('hot_tea')).toBe(true);
    expect(isItemType('sofa')).toBe(false);
    expect(isItemType('constructor')).toBe(false);
  });
});
