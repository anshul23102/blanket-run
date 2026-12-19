/**
 * The icon set. One grid (24 px), one stroke (2 px, round caps and joins), one metaphor per idea.
 *
 * - UI and place icons are line icons. Many paths come from Lucide (ISC licence) and Feather (MIT);
 *   the notices are in docs/DESIGN-SYSTEM.md. Where no good metaphor exists (blanket, ground sheet,
 *   sleeping bag, shawl, thali, ...) the icon is drawn here.
 * - Item icons are the same line icons plus a soft tint (class "t") so they read as objects for low
 *   literacy users (research 07, rule 1). The tint is a fill at low opacity, never the only cue.
 * - Everything is decorative by default (aria-hidden): the bilingual label beside an icon carries the
 *   meaning. Pass `title` to make an icon stand alone.
 * - No emoji, no icon font, nothing fetched at run time.
 */
import type { CSSProperties, ReactElement, ReactNode, SVGProps } from 'react';
import { ITEM_META } from './items';
import type { ItemType } from './types';

type P = Omit<SVGProps<SVGSVGElement>, 'name'> & { size?: number; title?: string };

/* Each entry is the inside of a 24 x 24 svg. Shapes with className "t" get the soft tint. */
const L = {
  /* ---------- items ---------- */
  blanket: (
    <>
      <rect className="t" x="2.5" y="3.5" width="19" height="14" rx="2" />
      <path d="M2.5 8.5h19M2.5 12.8h19" />
      <path d="M6 17.5v3M10 17.5v3M14 17.5v3M18 17.5v3" />
    </>
  ),
  ground_sheet: (
    <>
      <path className="t" d="M7.500 4.500h14.500l-4.500 14.500H2.500l5-14.500Z" />
      <circle cx="8.800" cy="7.500" r="1" fill="currentColor" stroke="none" />
      <circle cx="19" cy="7.500" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.600" cy="16" r="1" fill="currentColor" stroke="none" />
      <circle cx="5.600" cy="16" r="1" fill="currentColor" stroke="none" />
      <path d="M3 21.500h18" opacity=".45" />
    </>
  ),
  sleeping_bag: (
    <>
      <path className="t" d="M12 2.500c-3 0-5 2-5 5v11a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3v-11c0-3-2-5-5-5Z" />
      <path d="M12 9v12.500M8 7.500h8" />
      <path d="M13.800 12.500h.01" strokeWidth="2.600" />
    </>
  ),
  shawl: (
    <>
      <path className="t" d="M3 5.5c5 3 13 3 18 0l-1.5 12c-5 2.2-10 2.2-15 0L3 5.5Z" />
      <path d="M6 19.2v2.3M10 20v2M14 20v2M18 19.2v2.3" />
    </>
  ),
  child_blanket: (
    <>
      <rect className="t" x="3" y="8.5" width="15" height="10" rx="2" />
      <path d="M3 12.5h15M3 16h15" />
      <path d="M20.5 3.8l.8 1.6 1.7.3-1.3 1.2.3 1.7-1.5-.8-1.5.8.3-1.7-1.3-1.2 1.7-.3.8-1.6Z" fill="currentColor" strokeWidth="1.2" />
    </>
  ),
  jacket_adult: (
    <>
      <path className="t" d="M9 3 4.5 5.5 2.5 11.5 5.5 13V21h13v-8l3-1.5-2-6L15 3l-3 3-3-3Z" />
      <path d="M12 6v15" />
      <path d="M15.5 14.5h.01" strokeWidth="2.6" />
    </>
  ),
  jacket_child: (
    <>
      <path className="t" d="M9.5 9.5 5.5 11.5 4.3 15.8l2.4 1.2V21h10.6v-4l2.4-1.2-1.2-4.3-4-2" />
      <path d="M9.5 9.5c0-2.4 1.1-4 2.5-4s2.5 1.6 2.5 4" />
      <path d="M12 12v9" />
      <path d="M20.5 2.8l.7 1.5 1.6.3-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.3.7-1.5Z" fill="currentColor" strokeWidth="1.1" />
    </>
  ),
  sweater: (
    <>
      <path className="t" d="M8.5 3.5 4.5 6 2 15.5l3.5 1.2L7.5 11V20h9v-9l2 5.7 3.5-1.2L19.5 6l-4-2.5c-.6 1.6-1.9 2.5-3.5 2.5s-2.9-.9-3.5-2.5Z" />
      <path d="M7.5 17h9" />
    </>
  ),
  shirt: (
    <>
      <path className="t" d="M8.5 3.5 3 6.5l2.2 4 2.3-1V20h9V9.5l2.3 1 2.2-4-5.5-3c-.6 1.6-1.9 2.5-3.5 2.5s-2.9-.9-3.5-2.5Z" />
    </>
  ),
  socks: (
    <>
      <path className="t" d="M8 3h7v9.5l5.3 3.4a3.1 3.1 0 0 1-1.7 5.7H9.6A2.6 2.6 0 0 1 8 19.3V3Z" />
      <path d="M8 7h7" />
    </>
  ),
  cap: (
    <>
      <path className="t" d="M4.5 16.5a7.5 7.5 0 0 1 15 0" />
      <rect x="3" y="16.5" width="18" height="4" rx="1.6" />
      <path d="M9.5 16.5c0-3.6 1-6 2.5-8M14.5 16.5c0-3.6-1-6-2.5-8" />
      <circle cx="12" cy="6.2" r="2" fill="currentColor" />
    </>
  ),
  gloves: (
    <>
      <path className="t" d="M7 21V11.5C7 7 8.6 3.5 12 3.5s5 3.5 5 8V21H7Z" />
      <path d="M7 12.5 4.3 10a1.6 1.6 0 0 0-2.3 2.2L7 17.5" />
      <path d="M7 17.5h10" />
    </>
  ),
  hot_tea: (
    <>
      <path className="t" d="M4.5 10h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V10Z" />
      <path d="M15.5 11.2h1.7a2.4 2.4 0 0 1 0 4.8h-2.1" />
      <path d="M7.5 3.2c-1 1.3 1 2.1 0 3.6M11.5 3.2c-1 1.3 1 2.1 0 3.6" />
    </>
  ),
  hot_meal: (
    <>
      <circle className="t" cx="12" cy="15" r="7.500" />
      <circle cx="12" cy="12" r="1.900" />
      <circle cx="9" cy="16.600" r="1.900" />
      <circle cx="15" cy="16.600" r="1.900" />
      <path d="M9 2.500c-1 1.200 1 2 0 3.400M15 2.500c-1 1.200 1 2 0 3.400" />
    </>
  ),
  biscuits: (
    <>
      <rect className="t" x="2.500" y="6.500" width="19" height="11" rx="2" />
      <path d="M5.500 6.500v11M18.500 6.500v11" />
      <circle cx="10.500" cy="12" r="2.300" />
      <circle cx="15" cy="12" r="1.500" />
    </>
  ),
  sanitary_pads: (
    <>
      <path className="t" d="M7.5 4h9A2.5 2.5 0 0 1 19 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5v-11A2.5 2.5 0 0 1 7.5 4Z" />
      <path d="M5 8h14" />
      <path d="M12 17c-2.2-1.5-3-2.6-3-3.7 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.9.4-.6.9-.9 1.5-.9.8 0 1.5.6 1.5 1.5 0 1.1-.8 2.2-3 3.7Z" strokeWidth="1.5" />
    </>
  ),
  soap: (
    <>
      <rect className="t" x="3" y="10" width="14" height="9" rx="2.8" />
      <path d="M6.5 14h6" />
      <circle cx="17.5" cy="6.5" r="2.5" />
      <circle cx="12.8" cy="5.2" r="1.5" />
      <circle cx="20.3" cy="12.2" r="1.3" />
    </>
  ),
  mask: (
    <>
      <path className="t" d="M5 8.5c0-1 .8-1.8 1.8-1.8h10.4c1 0 1.8.8 1.8 1.8v4.2c0 3.2-2.3 5.3-5 5.3h-4c-2.7 0-5-2.1-5-5.3V8.5Z" />
      <path d="M5 9.5H2.5M19 9.5h2.5" />
      <path d="M8 11h8M8.5 14h7" />
    </>
  ),

  /* ---------- run steps and status ---------- */
  claim: (
    <>
      <rect x="8" y="2.5" width="8" height="4" rx="1" />
      <path d="M16 4.5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2.2 2.2L15.5 12" />
    </>
  ),
  picked_up: (
    <>
      <path d="M20.5 12.5v4.8l-8.5 4.2-8.5-4.2v-4.8" />
      <path d="M3.5 12.5 12 16.5l8.5-4" />
      <path d="M12 12.5V2.5M8.5 6 12 2.5 15.5 6" />
    </>
  ),
  delivered: (
    <>
      <path d="M21 10V8a2 2 0 0 0-1-1.700l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.700l7 4a2 2 0 0 0 2 0l2-1.100" />
      <path d="M7.500 4.300l9 5.100M3.300 7 12 12l8.700-5M12 22V12M16 16l2 2 4-4" />
    </>
  ),
  open: <circle cx="12" cy="12" r="8.5" />,
  hold: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.5V12l3.5 2" />
    </>
  ),
  on_way: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 12h8.5M12.5 8l4 4-4 4" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="19" r="2.8" />
      <circle cx="18" cy="5" r="2.8" />
      <path d="M8.8 19h8.2a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.2" />
    </>
  ),
  check_circle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.3 2.8 2.8L16.5 9.2" />
    </>
  ),

  /* ---------- ui ---------- */
  phone: <path d="M21 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 4.2 2 2 0 0 1 3.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2Z" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="3.8" />
      <path d="m4.9 4.9 4.4 4.4M14.7 9.3l4.4-4.4M14.7 14.7l4.4 4.4M9.3 14.7l-4.4 4.4" />
    </>
  ),
  help_circle: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9.1 9.2a3 3 0 0 1 5.8.9c0 2-3 3-3 3M12 17h.01" />
    </>
  ),
  back: <path d="m15 5-7 7 7 7" />,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  chevron_right: <path d="m9 5 7 7-7 7" />,
  chevron_down: <path d="m6 9 6 6 6-6" />,
  check: <path d="M20 6 9 17l-5-5" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  refresh: <path d="M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8M21 3v5h-5" />,
  undo: <path d="M3 7v6h6M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />,
  copy: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  share: (
    <>
      <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />
    </>
  ),
  settings: <path d="M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3" />,
  language: <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />,
  pin: (
    <>
      <path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.200 4 15 4 10a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  navigate: <path d="m3 11 19-9-9 19-2-8-8-2Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.5V12l3.5 2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 15v2.5" />
    </>
  ),
  download: <path d="M12 3v12M7 10.5l5 5 5-5M4 20h16" />,
  wifi_off: (
    <>
      <path d="m2 2 20 20M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.7M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M15 10.3a10 10 0 0 1 4 2.6M12 20h.01" />
    </>
  ),
  cloud_off: (
    <>
      <path d="M8 18h9.5a3.5 3.5 0 0 0 .6-6.9A6 6 0 0 0 7.2 9.3 4.4 4.4 0 0 0 8 18Z" />
      <path d="m3.5 3.5 17 17" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />,
  printer: (
    <>
      <path d="M6.5 9V3.5h11V9M6.5 17H4.5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" />
      <rect x="6.5" y="14" width="11" height="7" />
    </>
  ),
  play: <path d="M7 4.5v15l12.5-7.500L7 4.500Z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  map: <path d="M9 4.5 3 6.5v13l6-2 6 2 6-2v-13l-6 2-6-2ZM9 4.500v13M15 6.500v13" />,
  doc: (
    <>
      <path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5.500Z" />
      <path d="M14 2.5V8h5M9 13h6M9 17h6" />
    </>
  ),
  flag: <path d="M5 21V4M5 4.500h12l-2.500 4 2.500 4H5" />,
  droplet: <path d="M12 3c3.200 4 6 6.900 6 10.500a6 6 0 0 1-12 0C6 9.900 8.800 7 12 3Z" />,
  thermo: (
    <>
      <path d="M14 14.800V4.500a2 2 0 0 0-4 0v10.300a4.500 4.500 0 1 0 4 0Z" />
      <path d="M12 9v8" />
    </>
  ),
  alert: (
    <>
      <path d="M10.300 3.900 1.800 18a2 2 0 0 0 1.700 3h17a2 2 0 0 0 1.700-3L13.700 3.900a2 2 0 0 0-3.400 0Z" />
      <path d="M12 9.500v4M12 17.500h.01" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 14 6 9Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 16.500v-5M12 7.500h.01" />
    </>
  ),
  danger: (
    <>
      <path d="M8.700 2.500h6.600L21.500 8.700v6.600l-6.200 6.200H8.700L2.500 15.300V8.700L8.700 2.500Z" />
      <path d="M12 7.500v5M12 16.500h.01" />
    </>
  ),
  eye: (
    <>
      <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" />
      <circle cx="12" cy="12" r="2.800" />
    </>
  ),
  sleep: (
    <>
      <path d="M3 18.500V6M3 14h18v4.500M21 14v-2.500a3 3 0 0 0-3-3h-7V14" />
      <circle cx="7" cy="10.500" r="1.800" />
    </>
  ),

  /* ---------- places ---------- */
  shelter: (
    <>
      <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9Z" />
      <path d="M14.500 11.800a3.200 3.200 0 1 1-3.800 3.800 2.600 2.600 0 0 0 3.800-3.800Z" fill="currentColor" strokeWidth="1.200" />
    </>
  ),
  hospital: (
    <>
      <path d="M4.500 21V6.500L12 3l7.500 3.500V21M2.500 21h19" />
      <path d="M12 8v5M9.500 10.500h5" />
      <path d="M10 21v-3.500h4V21" />
    </>
  ),
  police: (
    <>
      <path d="M20 13c0 5-3.500 7.500-7.700 9a1 1 0 0 1-.7 0C7.500 20.500 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.500-1.200 6.200-2.700a1.200 1.200 0 0 1 1.500 0C14.500 3.800 17 5 19 5a1 1 0 0 1 1 1v7Z" />
      <path d="m12 8.500 1 2 2.200.3-1.600 1.500.4 2.200-2-1.100-2 1.100.4-2.200-1.600-1.500 2.200-.3 1-2Z" strokeWidth="1.500" />
    </>
  ),
  ambulance: (
    <>
      <path d="M2.500 16.500V7a1 1 0 0 1 1-1H14v10.500M14 9.500h3.500l4 4v3H14" />
      <circle cx="7" cy="18" r="1.900" />
      <circle cx="17.500" cy="18" r="1.900" />
      <path d="M8.200 8.500v5M5.700 11h5" strokeWidth="2.400" />
    </>
  ),
  point: (
    <>
      <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  street_cluster: (
    <>
      <path d="M20 10c0 5-5.500 10.200-7.400 11.800a1 1 0 0 1-1.200 0C9.500 20.200 4 15 4 10a8 8 0 0 1 16 0Z" />
      <circle cx="9.500" cy="9.500" r="1.400" fill="currentColor" stroke="none" />
      <circle cx="14.500" cy="9.500" r="1.400" fill="currentColor" stroke="none" />
      <circle cx="12" cy="13" r="1.400" fill="currentColor" stroke="none" />
    </>
  ),
  hospital_cluster: (
    <>
      <path d="M20 10c0 5-5.500 10.200-7.400 11.800a1 1 0 0 1-1.200 0C9.500 20.200 4 15 4 10a8 8 0 0 1 16 0Z" />
      <path d="M12 6.500v7M8.500 10h7" />
    </>
  ),
  station: (
    <>
      <rect x="5.500" y="3" width="13" height="13.500" rx="3" />
      <path d="M5.500 11h13M9 21l1.500-4.500M15 21l-1.500-4.500" />
      <circle cx="9" cy="13.800" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="13.800" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  market: (
    <>
      <path d="M3.500 9.500 5 4.500h14l1.500 5a2.700 2.700 0 0 1-5.300 0 2.700 2.700 0 0 1-5.200 0 2.700 2.700 0 0 1-5.300 0Z" />
      <path d="M5.500 12.500v8h13v-8M9.500 20.500v-4h5v4" />
    </>
  ),
  van: (
    <>
      <path d="M2.500 16.500v-9a1 1 0 0 1 1-1H14v10M14 9.500h4l3.500 3.500v3.500H14" />
      <circle cx="7" cy="17.500" r="2" />
      <circle cx="17.500" cy="17.500" r="2" />
    </>
  ),
  scooter: (
    <>
      <circle cx="6" cy="17" r="2.800" />
      <circle cx="18" cy="17" r="2.800" />
      <path d="M8.800 17h6.400l2.300-7.500H15M17 5.500h2.500M8.500 17 7 11h5" />
    </>
  ),

  /* ---------- people and conditions ---------- */
  women_children: (
    <>
      <circle cx="9" cy="5.500" r="2.500" />
      <path d="M9 9.500 5 19.500h8L9 9.500Z" />
      <circle cx="18" cy="12.500" r="2" />
      <path d="M18 15.500c-1.600 0-2.700 1.200-2.700 3V21h5.400v-2.500c0-1.800-1.100-3-2.700-3Z" />
    </>
  ),
  elderly: (
    <>
      <circle cx="10.500" cy="4.500" r="2.200" />
      <path d="M10.500 8.500c-2 0-3.300 1.600-3.500 3.600L6.500 17M10.500 8.500c1.800 0 2.800 1.300 3 3l.3 3-2.300 1.500.5 5M7.500 21l1-4" />
      <path d="M17 11.500c1.300 0 2.200.9 2.200 2.200V21" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="7.500" r="3" />
      <path d="M3 20c0-3.500 2.600-6 6-6s6 2.500 6 6" />
      <path d="M16 4.800a3 3 0 0 1 0 5.400M18 14.300c2 .6 3 2.700 3 5.700" />
    </>
  ),
  woman: (
    <>
      <circle cx="12" cy="5" r="2.500" />
      <path d="M12 9 7 20h10L12 9Z" />
    </>
  ),
  wet: (
    <>
      <path d="M4 14.900A7 7 0 1 1 15.700 8h1.800a4.500 4.500 0 0 1 2.500 8.200" />
      <path d="M8 14v6M12 16v6M16 14v6" />
    </>
  ),
  sighting: (
    <>
      <path d="M2.500 11.500S6 5 12 5s9.500 6.500 9.500 6.500" />
      <circle cx="12" cy="11.500" r="2.800" />
      <path d="M12 16v5M9 21h6" />
    </>
  ),
  eviction: (
    <>
      <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9Z" />
      <path d="m9 11.500 6 6M15 11.500l-6 6" />
    </>
  ),
  no_id: (
    <>
      <rect x="2.500" y="5.500" width="19" height="13" rx="2.200" />
      <circle cx="8.500" cy="10.800" r="1.800" />
      <path d="M5.500 15.500c.5-1.600 1.600-2.300 3-2.300s2.500.7 3 2.300M14 10h4.500M14 13h3" />
      <path d="M3.500 3.500l17 17" style={{ stroke: 'var(--stop)' }} strokeWidth="2.400" />
    </>
  ),
  flame: <path d="M8.500 14.500A2.500 2.500 0 0 0 11 12c0-1.400-.5-2-1-3-1.100-2.100-.2-4.100 2-6 .5 2.500 2 4.900 4 6.500 2 1.600 3 3.500 3 5.500a7 7 0 1 1-14 0c0-1.200.4-2.300 1-3a2.500 2.500 0 0 0 2.500 2.500Z" />,
  fire_ban: (
    <>
      <path d="M12 6.500c.5 2 2.800 3 2.800 5.800a2.800 2.800 0 0 1-5.600 0c0-1.300.6-2 1.300-2.800.2 1 .8 1.400 1.300 1.400 0-1.600-.4-2.800.2-4.400Z" />
      <circle cx="12" cy="12" r="9.500" />
      <path d="m5.300 5.300 13.400 13.400" />
    </>
  ),
  co: (
    <>
      <path d="M3 8h9.500a2.500 2.500 0 1 0-2.500-2.500M3 12h14.500a3 3 0 1 1-3 3M3 16h6.500a2.500 2.500 0 1 1-2.500 2.500" />
    </>
  ),
  cough: (
    <>
      <path d="M12 3.500v9M12 9c-1.200 1-2 1.800-4 2.300M12 9c1.200 1 2 1.800 4 2.300" />
      <path d="M10.200 7.500C6.700 7.500 4.200 12.500 3.700 17c-.2 1.800 1.200 2.700 2.600 2.400 1.700-.4 3.900-1.600 3.900-4.400V7.500ZM13.800 7.500c3.500 0 6 5 6.500 9.500.2 1.800-1.200 2.700-2.600 2.400-1.700-.4-3.900-1.600-3.900-4.400V7.500Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="7.500" r="3.500" />
      <path d="M4.500 21c0-4.200 3.200-7 7.500-7s7.500 2.800 7.500 7" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof L;

/** The accent tint of each item icon. Chosen to differ from each other, never to carry meaning alone. */
const ACCENT: Record<ItemType, string> = {
  blanket: '#d9485b', ground_sheet: '#2fa88a', jacket_adult: '#3f7fd6', jacket_child: '#e8832e', socks: '#c8493c',
  cap: '#d49a2e', shawl: '#9a5bd1', gloves: '#e0702f', sleeping_bag: '#3f9a5c', sweater: '#4a7fc0',
  hot_tea: '#c97b3c', hot_meal: '#d6a02e', biscuits: '#b8803c', mask: '#4aa3c0', sanitary_pads: '#d65f9a',
  soap: '#3fb0b8', child_blanket: '#e47ba0',
} as unknown as Record<ItemType, string>;

const isItemIcon = (n: string): n is ItemType => Object.hasOwn(ACCENT, n);

export function Icon({ name, size = 24, title, className, style, ...rest }: P & { name: IconName }) {
  const accent = isItemIcon(name) ? ({ '--ic-a': ACCENT[name], ...style } as CSSProperties) : style;
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      className={`ic${className ? ` ${className}` : ''}`}
      style={accent}
      data-icon={name}
      {...a11y}
      {...rest}
    >
      {title && <title>{title}</title>}
      {L[name]}
    </svg>
  );
}

/** Every icon name, for the contact sheet and for tests. */
export const ICON_NAMES = Object.keys(L) as IconName[];

/* ---------- items ---------- */

/** The one place that decides which picture an item gets. All 17 items are drawn. */
export function iconFor(item: ItemType): (p: P) => ReactElement {
  const Comp = (p: P) => <Icon name={item as IconName} {...p} />;
  return Comp;
}
/** The icon id of an item: its own id. */
export function iconIdFor(item: ItemType): string {
  return item;
}
export function ItemIcon({ item, ...p }: P & { item: ItemType }) {
  return <Icon name={item as IconName} {...p} />;
}
export const ITEM_ICON_IDS = Object.keys(ITEM_META) as ItemType[];

/* ---------- named exports (kept so every screen keeps working) ---------- */

const mk = (name: IconName) => {
  const C = (p: P) => <Icon name={name} {...p} />;
  C.displayName = `Icon(${name})`;
  return C;
};

export const Phone = mk('phone');
export const Back = mk('back');
export const Check = mk('check');
export const Sun = mk('sun');
export const Moon = mk('moon');
export const Printer = mk('printer');
export const Play = mk('play');
export const Pause = mk('pause');
export const Thermo = mk('thermo');
export const FlameBan = mk('fire_ban');
export const Alert = mk('alert');
export const Bell = mk('bell');
export const Clock = mk('clock');
export const Sleep = mk('sleep');
export const Eye = mk('eye');
export const CloudOff = mk('cloud_off');
export const MapIcon = mk('map');
export const ChevronDown = mk('chevron_down');
export const Arrow = mk('arrow');
export const Plus = mk('plus');
export const Minus = mk('minus');
export const Refresh = mk('refresh');
export const Hospital = mk('hospital');
export const Station = mk('station');
export const Market = mk('market');
export const NoId = mk('no_id');
export const Tea = mk('hot_tea');
export const Lungs = mk('cough');
export const Van = mk('van');
export const Droplet = mk('droplet');
export const WomanVolunteer = mk('woman');
export const Doc = mk('doc');
export const Flag = mk('flag');
export const Shelter = mk('shelter');
export const Point = mk('point');
export const Cluster = mk('street_cluster');
export const Scooter = mk('scooter');
export const WomenChildren = mk('women_children');
export const Elderly = mk('elderly');
export const Wet = mk('wet');
export const People = mk('people');
export const Help = mk('help');
export const Lock = mk('lock');
export const Search = mk('search');
export const Close = mk('x');

/** Item pictures by their old names. */
export const Blanket = mk('blanket');
export const GroundSheet = mk('ground_sheet');
export const JacketAdult = mk('jacket_adult');
export const JacketChild = mk('jacket_child');
export const Socks = mk('socks');
export const Cap = mk('cap');

/**
 * The mark: a folded blanket (folded corner, stripe, fringe) on an indicator-board slot.
 * Drawn with a corner fold and fringe so it cannot be read as a menu.
 */
export function Mark({ size = 32, ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" {...p}>
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7" fill="#070c16" stroke="#2c3d5f" strokeWidth="1.5" />
      <path d="M7 10.500C7 9.700 7.700 9 8.500 9H19.500L25 14.500V21.500C25 22.300 24.300 23 23.500 23H8.500C7.700 23 7 22.300 7 21.500V10.500Z" fill="#ffb23f" />
      <path d="M19.500 9v4a1.500 1.500 0 0 0 1.500 1.500h4L19.500 9Z" fill="#b8730a" />
      <path d="M7 17.500h18" stroke="#070c16" strokeWidth="1.800" opacity=".55" />
      <path d="M10.500 23v2.500M14.500 23v2.500M18.500 23v2.500M22.500 23v2.500" stroke="#ffb23f" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  );
}
