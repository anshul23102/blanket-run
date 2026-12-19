/**
 * The ONE place the web app reads item metadata from. It re-exports core's ITEM_META, so the labels,
 * groups, units and hold times here are the same ones the API and the Telegram bot use.
 * Screens never keep their own item lists: add or change an item in core/src/items.ts only.
 */
import { GROUP_LABELS, ITEM_GROUPS, ITEM_META, ITEM_TYPES, itemsInGroup, isItemType, type ItemGroup, type ItemType } from '@br/core';

export {
  ITEM_META, ITEM_GROUPS, ITEM_TYPES, GROUP_LABELS, POPULAR_ITEMS, itemsInGroup, isItemType,
  holdMinutesFor, maxClaimQty, MAX_CLAIM_QTY, MAX_SERVINGS_QTY,
} from '@br/core';
export type { ItemGroup, ItemMeta, ItemUnit } from '@br/core';

type Lang = 'hi' | 'en';

export const itemName = (item: ItemType, lang: Lang): string => ITEM_META[item][lang];
export const groupName = (g: ItemGroup, lang: Lang): string => GROUP_LABELS[g][lang];

/**
 * i18n keys that come from the catalogue instead of the string files: "item.<id>" and "group.<id>".
 * Returns null for any other key.
 */
export function catalogueText(key: string, lang: Lang): string | null {
  if (key.startsWith('item.')) { const id = key.slice(5); return isItemType(id) ? ITEM_META[id][lang] : null; }
  if (key.startsWith('group.')) { const g = key.slice(6) as ItemGroup; return (ITEM_GROUPS as readonly string[]).includes(g) ? GROUP_LABELS[g][lang] : null; }
  return null;
}

/** The "More items" part of the shelter screen: every item that is not popular, under its group heading. */
export function moreItemsByGroup(): { group: ItemGroup; items: ItemType[] }[] {
  return ITEM_GROUPS
    .map((group) => ({ group, items: itemsInGroup(group).filter((i) => !ITEM_META[i].popular) }))
    .filter((g) => g.items.length > 0);
}

/** Every item in display order: the catalogue order (the original six first). */
export const ALL_ITEMS: readonly ItemType[] = ITEM_TYPES;
