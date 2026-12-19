/**
 * The item catalogue: the ONE place that says what can be asked for and delivered.
 * 17 winter-survival items in four groups (see docs/ITEMS.md for why each is here and what is not).
 * API schemas, the Telegram bot, the web screens and the ranking all derive from ITEM_META.
 * Never add free-text items (privacy and abuse); add a row here instead.
 *
 * The first six ids are the original ones and must not change: the live database stores them.
 */

export type ItemGroup = 'warmth' | 'food' | 'hygiene' | 'children';
export type ItemUnit = 'pieces' | 'servings' | 'packs';

/**
 * How long a claim holds stock, for items that do not spoil. Env CLAIM_HOLD_MINUTES overrides it
 * (server side; tests of expiry). Perishable items (hot tea, hot meal) ignore the override and always
 * hold PERISHABLE_HOLD_MINUTES, because tea that waited 45 minutes is not tea.
 */
export const CLAIM_HOLD_MINUTES: number = (() => {
  const raw = typeof process !== 'undefined' ? Number(process.env?.CLAIM_HOLD_MINUTES) : NaN;
  return Number.isFinite(raw) && raw > 0 ? raw : 45;
})();
export const PERISHABLE_HOLD_MINUTES = 20;
/** A perishable run is never ranked when its collection point is further than this from the shelter. */
export const PERISHABLE_MAX_KM = 5;
/** Most units in one claim: 50 pieces or packs, 200 servings (a bhandara-sized pot of tea). */
export const MAX_CLAIM_QTY = 50;
export const MAX_SERVINGS_QTY = 200;

export interface ItemMeta {
  group: ItemGroup;
  perishable: boolean;
  /** Minutes a claim holds stock. */
  holdMinutes: number;
  unit: ItemUnit;
  /** Shown first on the shelter screen; the rest sit under "More items". */
  popular: boolean;
  en: string;
  hi: string;
}

const warm = (en: string, hi: string, popular = false, group: ItemGroup = 'warmth'): ItemMeta =>
  ({ group, perishable: false, holdMinutes: CLAIM_HOLD_MINUTES, unit: 'pieces', popular, en, hi });
const fresh = (en: string, hi: string, popular = false): ItemMeta =>
  ({ group: 'food', perishable: true, holdMinutes: PERISHABLE_HOLD_MINUTES, unit: 'servings', popular, en, hi });

export const ITEM_META = {
  // The original six, in their original order.
  blanket: warm('Blanket', 'कंबल', true),
  ground_sheet: warm('Ground sheet', 'दरी', true),
  jacket_adult: warm('Adult jacket', 'बड़ों की जैकेट', true),
  jacket_child: warm("Child's jacket", 'बच्चों की जैकेट', true, 'children'),
  socks: warm('Socks', 'मोज़े', true),
  cap: warm('Woollen cap', 'टोपी', true),
  // Warmth
  shawl: warm('Shawl or chadar', 'शॉल या चादर'),
  gloves: warm('Gloves', 'दस्ताने'),
  sleeping_bag: warm('Sleeping bag', 'स्लीपिंग बैग'),
  sweater: warm('Sweater', 'स्वेटर'),
  // Food and drink
  hot_tea: fresh('Hot tea', 'गरम चाय', true),
  hot_meal: fresh('Hot meal', 'गरम खाना'),
  biscuits: { group: 'food', perishable: false, holdMinutes: CLAIM_HOLD_MINUTES, unit: 'packs', popular: false, en: 'Biscuits', hi: 'बिस्कुट' },
  // Hygiene and health supplies (no medicines)
  mask: { group: 'hygiene', perishable: false, holdMinutes: CLAIM_HOLD_MINUTES, unit: 'packs', popular: false, en: 'Mask', hi: 'मास्क' },
  sanitary_pads: { group: 'hygiene', perishable: false, holdMinutes: CLAIM_HOLD_MINUTES, unit: 'packs', popular: false, en: 'Sanitary pads', hi: 'सैनिटरी पैड' },
  soap: warm('Soap', 'साबुन', false, 'hygiene'),
  // Children
  child_blanket: warm("Child's blanket", 'बच्चों का कंबल', false, 'children'),
} as const satisfies Record<string, ItemMeta>;

export type ItemType = keyof typeof ITEM_META;

/** Display order of the groups. */
export const ITEM_GROUPS: readonly ItemGroup[] = ['warmth', 'food', 'hygiene', 'children'];

export const GROUP_LABELS: Record<ItemGroup, { en: string; hi: string }> = {
  warmth: { en: 'Warmth', hi: 'गर्माहट' },
  food: { en: 'Food and drink', hi: 'खाना-पीना' },
  hygiene: { en: 'Hygiene and health', hi: 'सफ़ाई और सेहत' },
  children: { en: 'For children', hi: 'बच्चों के लिए' },
};

/** Every item id, derived from ITEM_META (original six first). */
export const ITEM_TYPES = Object.keys(ITEM_META) as ItemType[];

const META: Record<ItemType, ItemMeta> = ITEM_META;

export const isItemType = (s: string): s is ItemType => Object.hasOwn(ITEM_META, s);
export const itemsInGroup = (g: ItemGroup): ItemType[] => ITEM_TYPES.filter((i) => META[i].group === g);
export const POPULAR_ITEMS: readonly ItemType[] = ITEM_TYPES.filter((i) => META[i].popular);

/** How long a claim on this item holds stock, in minutes. */
export const holdMinutesFor = (item: ItemType): number => META[item].holdMinutes;
/** Most units one claim of this item may take. */
export const maxClaimQty = (item: ItemType): number => (META[item].unit === 'servings' ? MAX_SERVINGS_QTY : MAX_CLAIM_QTY);
