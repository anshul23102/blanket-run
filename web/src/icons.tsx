/**
 * Authored icons. Item pictures are filled and two-toned so they read as
 * objects to low-literacy users (research 07, rule 1); interface chrome uses a
 * consistent 2 px line. All decorative by default: the bilingual label beside
 * each icon carries the meaning for screen readers.
 */
import type { ReactElement, SVGProps } from 'react';
import { ITEM_META, type ItemGroup } from './items';
import type { ItemType } from './types';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, viewBox = '0 0 24 24', ...rest }: P & { viewBox?: string }) {
  return (
    <svg width={size} height={size} viewBox={viewBox} aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

/* ---------- item pictures (32 × 32, filled) ---------- */

export function Blanket(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M4 9.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5V22c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3V9.5Z" fill="#8E2C3A" />
      <path d="M4 12h24v2.6H4zM4 18h24v2.6H4z" fill="#F2B54A" />
      <path d="M4 9.5C4 8.1 5.1 7 6.5 7h19C26.9 7 28 8.1 28 9.5V11H4V9.5Z" fill="#B23B4B" />
      <path d="M7 25v1.6M11 25v1.6M15 25v1.6M19 25v1.6M23 25v1.6" stroke="#F2B54A" strokeWidth="1.4" strokeLinecap="round" />
    </Svg>
  );
}

export function GroundSheet(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M3 19h19v7H3z" fill="#2E7A6A" />
      <path d="M3 21.3h19M3 23.6h19" stroke="#9BD3C1" strokeWidth="1.1" />
      <ellipse cx="22" cy="14.5" rx="6.5" ry="6.5" fill="#3B9480" />
      <ellipse cx="22" cy="14.5" rx="3.6" ry="3.6" fill="#2E7A6A" />
      <ellipse cx="22" cy="14.5" rx="1.4" ry="1.4" fill="#1F574B" />
      <path d="M15.5 14.5V26H22v-5" fill="#3B9480" />
    </Svg>
  );
}

export function JacketAdult(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M11 4.5 16 7l5-2.5 6.2 3.3c.5.3.8.8.8 1.4V25c0 .6-.4 1-1 1h-3.5V15.5L23 27H9l-.5-11.5V26H5c-.6 0-1-.4-1-1V9.2c0-.6.3-1.1.8-1.4L11 4.5Z" fill="#2B5C9F" />
      <path d="M16 7v20" stroke="#BFD4F2" strokeWidth="1.4" />
      <path d="M11 4.5 16 7l-2.2 3.6L10 6.2zM21 4.5 16 7l2.2 3.6L22 6.2z" fill="#1E4277" />
      <circle cx="13.5" cy="15" r="0.9" fill="#BFD4F2" />
      <circle cx="13.5" cy="19.5" r="0.9" fill="#BFD4F2" />
    </Svg>
  );
}

export function JacketChild(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M8.5 10 12.5 8l2.5 1.6L17.5 8l4 2c.3.2.5.5.5.9v11.6c0 .4-.3.7-.7.7H19v-7l-.4 8.3h-7.2L11 17v7H8.7c-.4 0-.7-.3-.7-.7V10.9c0-.4.2-.7.5-.9Z" fill="#D9742B" />
      <path d="M15 9.6V24" stroke="#FFE1C2" strokeWidth="1.2" />
      <circle cx="25" cy="8" r="3.4" fill="#F2C9A0" />
      <path d="M20.2 17c0-2.7 2.1-4.6 4.8-4.6s4.8 1.9 4.8 4.6v1.2h-9.6V17Z" fill="#F2B54A" />
    </Svg>
  );
}

export function Socks(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M8 4h7v12.5l-3.6 7.3a4.2 4.2 0 0 1-7.6-3.6L8 13.5V4Z" fill="#C2463A" />
      <path d="M8 6.5h7M8 9h7" stroke="#F5D7C4" strokeWidth="1.4" />
      <path d="M17 6h7v12.5l-3.6 7.3a4.2 4.2 0 0 1-7.6-3.6L17 15.5V6Z" fill="#8F2F27" />
      <path d="M17 8.5h7M17 11h7" stroke="#F5D7C4" strokeWidth="1.4" />
    </Svg>
  );
}

export function Cap(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <circle cx="16" cy="6" r="3" fill="#F5E6C8" />
      <path d="M6 21c0-6.6 4.5-12 10-12s10 5.4 10 12H6Z" fill="#D49A2E" />
      <path d="M11 11.5v9.5M16 9v12M21 11.5v9.5" stroke="#B07A1C" strokeWidth="1.2" />
      <rect x="5" y="20" width="22" height="6" rx="2" fill="#B07A1C" />
      <path d="M8 23h16" stroke="#F5E6C8" strokeWidth="1.2" strokeDasharray="2 2" />
    </Svg>
  );
}

/**
 * TEMPORARY pictures for the items that have no drawing yet: one generic glyph per group, with the id
 * "item-generic-<group>" in data-icon so the design wave can find and replace them.
 */
function GenericWarmth(p: P) {
  return (
    <Svg viewBox="0 0 32 32" data-icon="item-generic-warmth" {...p}>
      <path d="M16 3c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.5.5 2 1.5 3 2.5 3.5C14.5 12 14 7 16 3Z" fill="#D9663A" />
      <path d="M16 15c.8 2 3 3 3 6a3 3 0 0 1-6 0c0-2 1.6-3 3-6Z" fill="#F5C26B" />
    </Svg>
  );
}
function GenericFood(p: P) {
  return (
    <Svg viewBox="0 0 32 32" data-icon="item-generic-food" {...p}>
      <path d="M7 14h16v6a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-6Z" fill="#C97B3C" />
      <path d="M23 15.5h2.5a3 3 0 0 1 0 6H23" fill="none" stroke="#C97B3C" strokeWidth="2.2" />
      <path d="M12 4c-1.5 2 1.5 3.5 0 6M17 4c-1.5 2 1.5 3.5 0 6" fill="none" stroke="#9A8F86" strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}
function GenericHygiene(p: P) {
  return (
    <Svg viewBox="0 0 32 32" data-icon="item-generic-hygiene" {...p}>
      <rect x="6" y="11" width="20" height="14" rx="4" fill="#4C8FA8" />
      <path d="M11 11V8.5A2.5 2.5 0 0 1 13.5 6h5A2.5 2.5 0 0 1 21 8.5V11" fill="none" stroke="#2F6F86" strokeWidth="2" />
      <path d="M16 14.5v7M12.5 18h7" stroke="#F4FAFC" strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}
function GenericChildren(p: P) {
  return (
    <Svg viewBox="0 0 32 32" data-icon="item-generic-children" {...p}>
      <circle cx="16" cy="9" r="4" fill="#E0A23A" />
      <path d="M16 15c-4 0-6.5 3-6.5 7V27h13v-5c0-4-2.5-7-6.5-7Z" fill="#E0A23A" />
    </Svg>
  );
}

const GENERIC_BY_GROUP: Record<ItemGroup, (p: P) => ReactElement> = {
  warmth: GenericWarmth, food: GenericFood, hygiene: GenericHygiene, children: GenericChildren,
};

/** The pictures drawn so far. Every other item falls back to its group's generic glyph. */
const DRAWN_ICONS: Partial<Record<ItemType, (p: P) => ReactElement>> = {
  blanket: Blanket, ground_sheet: GroundSheet, jacket_adult: JacketAdult, jacket_child: JacketChild, socks: Socks, cap: Cap,
};

/** The one place that decides which picture an item gets. The design wave swaps pictures here. */
export function iconFor(item: ItemType): (p: P) => ReactElement {
  return DRAWN_ICONS[item] ?? GENERIC_BY_GROUP[ITEM_META[item].group];
}
/** The icon id of an item: its own id when drawn, else "item-generic-<group>". */
export function iconIdFor(item: ItemType): string {
  return DRAWN_ICONS[item] ? item : `item-generic-${ITEM_META[item].group}`;
}
export function ItemIcon({ item, ...p }: P & { item: ItemType }) {
  const I = iconFor(item);
  return <I {...p} />;
}

/* ---------- people flags (filled) ---------- */

export function WomenChildren(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <circle cx="12" cy="7" r="3.6" fill="currentColor" />
      <path d="M12 11.5c-3.6 0-5.5 3-6 7.2L5 26h14l-1-7.3c-.5-4.2-2.4-7.2-6-7.2Z" fill="currentColor" />
      <circle cx="23.5" cy="14" r="2.6" fill="currentColor" opacity=".8" />
      <path d="M23.5 17.4c-2.4 0-3.8 1.9-3.8 4.4V26h7.6v-4.2c0-2.5-1.4-4.4-3.8-4.4Z" fill="currentColor" opacity=".8" />
    </Svg>
  );
}
export function Elderly(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <circle cx="14" cy="6.5" r="3.4" fill="currentColor" />
      <path d="M14.5 11c-3 0-5 2.4-5.2 5.6L9 21h3l-.6 6h3.2l.9-6h2.3l-.3-5c-.2-2.8-1-5-3-5Z" fill="currentColor" />
      <path d="M19.5 14.5c1.6 0 2.6 1 2.6 2.6V28" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </Svg>
  );
}
export function Wet(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <path d="M9 17a5 5 0 0 1 .6-10 7 7 0 0 1 13.2 2.2A4.4 4.4 0 0 1 22.6 17H9Z" fill="currentColor" />
      <path d="M10 21.5 8.6 24.5M16 21.5l-1.4 3M22 21.5l-1.4 3M13 26l-1 2M19 26l-1 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}
export function People(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <circle cx="11" cy="9" r="3.6" fill="currentColor" />
      <path d="M3.5 26c0-5 3.3-8.6 7.5-8.6s7.5 3.6 7.5 8.6h-15Z" fill="currentColor" />
      <circle cx="22" cy="10" r="3.1" fill="currentColor" opacity=".75" />
      <path d="M20 26c0-2.9-.8-5.4-2.2-7.1a6 6 0 0 1 4.2-1.7c3.6 0 6.5 3.4 6.5 8.8H20Z" fill="currentColor" opacity=".75" />
    </Svg>
  );
}

/* ---------- places ---------- */

export function Shelter(p: P) {
  return (
    <Svg {...p}>
      <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}
export function Point(p: P) {
  return (
    <Svg {...p}>
      <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M4 8.5 12 13l8-4.5M12 13v7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </Svg>
  );
}
export function Cluster(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="10" cy="10" r="1.3" fill="currentColor" />
      <circle cx="14" cy="10" r="1.3" fill="currentColor" />
      <circle cx="12" cy="13" r="1.3" fill="currentColor" />
    </Svg>
  );
}
export function Scooter(p: P) {
  return (
    <Svg {...p}>
      <circle cx="6" cy="17" r="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="18" cy="17" r="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8.6 17h6.8l2-7H15M17 6h2.5M8.5 17 7 11h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/* ---------- interface chrome (line) ---------- */

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const Phone = (p: P) => (
  <Svg {...p}><path {...line} d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z" /></Svg>
);
export const Back = (p: P) => (<Svg {...p}><path {...line} d="M15 5 8 12l7 7" /></Svg>);
export const Check = (p: P) => (<Svg {...p}><path {...line} d="m5 12.5 4.5 4.5L19 7.5" /></Svg>);
export const Sun = (p: P) => (
  <Svg {...p}><circle {...line} cx="12" cy="12" r="4" /><path {...line} d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></Svg>
);
export const Moon = (p: P) => (<Svg {...p}><path {...line} d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" /></Svg>);
export const Printer = (p: P) => (
  <Svg {...p}><path {...line} d="M7 9V3.5h10V9M7 17H4.5V10a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v7H17M7 14h10v6.5H7z" /></Svg>
);
export const Play = (p: P) => (<Svg {...p}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" /></Svg>);
export const Pause = (p: P) => (<Svg {...p}><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></Svg>);
export const Thermo = (p: P) => (
  <Svg {...p}><path {...line} d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" /><path {...line} d="M12 9v7.5" /></Svg>
);
export const FlameBan = (p: P) => (
  <Svg {...p}>
    <path d="M12 6.5c.5 2 2.8 3 2.8 5.8a2.8 2.8 0 0 1-5.6 0c0-1.3.6-2 1.3-2.8.2 1 .8 1.4 1.3 1.4 0-1.6-.4-2.8.2-4.4Z" fill="currentColor" />
    <circle {...line} cx="12" cy="12" r="9" />
    <path {...line} d="m5.6 5.6 12.8 12.8" />
  </Svg>
);
export const Alert = (p: P) => (<Svg {...p}><path {...line} d="M12 3.5 21.5 20h-19L12 3.5ZM12 10v4.5M12 17.2v.1" /></Svg>);
export const Clock = (p: P) => (<Svg {...p}><circle {...line} cx="12" cy="12" r="8.5" /><path {...line} d="M12 7.5V12l3 2" /></Svg>);
export const Sleep = (p: P) => (
  <Svg {...p}><path {...line} d="M4 17h16M6 17v-3.5a2.5 2.5 0 0 1 2.5-2.5H18a2 2 0 0 1 2 2V17" /><path {...line} d="M14 4h4l-4 4h4" /></Svg>
);
export const Eye = (p: P) => (<Svg {...p}><path {...line} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle {...line} cx="12" cy="12" r="2.8" /></Svg>);
export const CloudOff = (p: P) => (
  <Svg {...p}><path {...line} d="M8 18h9.5a3.5 3.5 0 0 0 .6-6.95A6 6 0 0 0 7.2 9.3 4.4 4.4 0 0 0 8 18ZM3.5 3.5l17 17" /></Svg>
);
export const MapIcon = (p: P) => (<Svg {...p}><path {...line} d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5l-6-2ZM9 4.5v13M15 6.5v13" /></Svg>);
export const ChevronDown = (p: P) => (<Svg {...p}><path {...line} d="m6 9 6 6 6-6" /></Svg>);
export const Arrow = (p: P) => (<Svg {...p}><path {...line} d="M4 12h15M13 6l6 6-6 6" /></Svg>);
export const Plus = (p: P) => (<Svg {...p}><path {...line} strokeWidth={2.6} d="M12 5v14M5 12h14" /></Svg>);
export const Minus = (p: P) => (<Svg {...p}><path {...line} strokeWidth={2.6} d="M5 12h14" /></Svg>);
export const Refresh = (p: P) => (<Svg {...p}><path {...line} d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" /></Svg>);

/** The mark: a folded blanket on an indicator-board slot. */
/* ---------- Wave 2 (line) ---------- */

/** Hospital: a building with a cross. */
export const Hospital = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M4.5 20.5V6.5l7.5-3 7.5 3v14M2.5 20.5h19" />
    <path {...line} d="M12 8.5v5M9.5 11h5" />
    <path {...line} d="M10 20.5v-3.5h4v3.5" />
  </Svg>
);
/** Station: a train front. */
export const Station = (p: P) => (
  <Svg {...p}>
    <rect {...line} x="5.5" y="3.5" width="13" height="13" rx="3" />
    <path {...line} d="M5.5 11h13M9 20.5l1.5-4M15 20.5l-1.5-4" />
    <circle cx="9" cy="13.8" r="0.9" fill="currentColor" />
    <circle cx="15" cy="13.8" r="0.9" fill="currentColor" />
  </Svg>
);
/** Market: a stall with an awning. */
export const Market = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M3.5 9.5 5 4.5h14l1.5 5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.2 0 2.7 2.7 0 0 1-5.3 0Z" />
    <path {...line} d="M5.5 12.5v8h13v-8M9.5 20.5v-4h5v4" />
  </Svg>
);
/** An ID card with a bar across it: no ID needed. */
export const NoId = (p: P) => (
  <Svg {...p}>
    <rect {...line} x="2.5" y="5.5" width="19" height="13" rx="2.2" />
    <circle {...line} cx="8.5" cy="10.8" r="1.8" />
    <path {...line} d="M5.5 15.5c.5-1.6 1.6-2.3 3-2.3s2.5.7 3 2.3M14 10h4.5M14 13h3" />
    <path {...line} stroke="var(--stop, #b3261e)" strokeWidth={2.4} d="M3.5 3.5l17 17" />
  </Svg>
);
/** A cup of hot tea with steam. */
export const Tea = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M4.5 10.5h12v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5v-4ZM16.5 11.5h1.8a2.2 2.2 0 0 1 0 4.4h-2M8 3.5c-1 1.2 1 2 0 3.3M12 3.5c-1 1.2 1 2 0 3.3" />
  </Svg>
);
/** Lungs: the TB referral card. */
export const Lungs = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M12 4v8M12 8.5c-1.2 1-1.8 2-3.8 2.5M12 8.5c1.2 1 1.8 2 3.8 2.5" />
    <path {...line} d="M10 8C6.5 8 4 13 3.5 17.5c-.2 1.8 1.2 2.7 2.6 2.4 1.7-.4 3.9-1.6 3.9-4.4V8ZM14 8c3.5 0 6 5 6.5 9.5.2 1.8-1.2 2.7-2.6 2.4-1.7-.4-3.9-1.6-3.9-4.4V8Z" />
  </Svg>
);
/** A rescue van. */
export const Van = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M2.5 16.5V7.5a1 1 0 0 1 1-1h10.5v10M14 9.5h4l3.5 3.5v3.5h-7.5" />
    <circle {...line} cx="7" cy="17.5" r="2" />
    <circle {...line} cx="17.5" cy="17.5" r="2" />
    <path {...line} d="M7.5 9v4M5.5 11h4" />
  </Svg>
);
/** A water drop: wash the blankets. */
export const Droplet = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M12 3.5c3 3.8 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 3-6.7 6-10.5Z" />
    <path {...line} d="M9 14.5a3 3 0 0 0 3 3" />
  </Svg>
);
/** A woman: person with a long-hair outline. */
export const WomanVolunteer = (p: P) => (
  <Svg {...p}>
    <circle {...line} cx="12" cy="6.5" r="3" />
    <path {...line} d="M12 9.5 7 20.5h10L12 9.5Z" />
  </Svg>
);
/** A printable page. */
export const Doc = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M6 3.5h8l4 4v13H6v-17ZM14 3.5v4h4M9 12h6M9 15.5h6" />
  </Svg>
);
/** A flag: report a sighting. */
export const Flag = (p: P) => (
  <Svg {...p}>
    <path {...line} d="M6 21V4M6 4.5h11l-2.2 3.5L17 11.5H6" />
  </Svg>
);

export function Mark(p: P) {
  return (
    <Svg viewBox="0 0 32 32" {...p}>
      <rect x="1" y="1" width="30" height="30" rx="6" fill="#0E1626" />
      <path d="M7 11c0-1.1.9-2 2-2h14c1.1 0 2 .9 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11Z" fill="#FFB23F" />
      <path d="M7 14h18v2H7zM7 18.5h18v2H7z" fill="#0E1626" opacity=".55" />
    </Svg>
  );
}
