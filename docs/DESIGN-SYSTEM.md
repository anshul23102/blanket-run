# Blanket Run design system

Direction: a railway departure board. After dark (volunteers, coordinators) it is an ink-blue board with amber slot digits; by day (caretakers, print) it is high-contrast chart paper. Live numbers always sit in a slot tile (dark slot, amber Plex Mono digits, split-flap seam). Everything else is flat, calm and aligned to a 4/8 px grid. Hindi first; English is the small second line.

Files: `web/src/tokens.css` (tokens, both themes), `fonts.css` (@font-face), `styles.css` (base and components), `components/ds.tsx` (primitives), `icons.tsx`, `ui.tsx` (re-exports ds and holds the app chrome: TopBar, Toast, Stepper, NightBanner ...), `docs/icons.html` (icon contact sheet; regenerate with `npx tsx --tsconfig web/tsconfig.json web/scripts/gen-icon-sheet.tsx`).

## Tokens

| Group | Tokens |
|---|---|
| Type scale (rem, 16 px root) | `--fs-1` 13, `--fs-2` 15, `--fs-3` 18 (body), `--fs-4` 20, `--fs-5` 24, `--fs-6` 30, `--fs-7` 38. Line height 1.5 Latin, `--lh-hindi` 1.6 for every `:lang(hi)`. No letter-spacing and no uppercase on Hindi. |
| Space (4 px base) | `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32, `--s-7` 48, `--s-8` 64 |
| Radius | `--r-1` 4 (tiles, tags), `--r` 8, `--r-lg` 12 (buttons, cards), `--r-xl` 16 (sheets), `--r-pill` |
| Elevation | `--sh-1` (cards), `--sh-2` (toast, sheet, hero card); layers `--z-bar` 20, `--z-sheet` 50, `--z-toast` 70 |
| Touch | `--hit` 48, `--hit-primary` 56, `--hit-step` 64 |
| Surfaces | `--bg` < `--surface` < `--surface-2` < `--surface-3` (hover, pressed); `--line` hairline, `--line-strong` control border (3:1) |
| Text | `--ink`, `--ink-2` (secondary), `--ink-3` (placeholder) |
| Meaning | `--primary` (+`-ink`, `-hover`), `--go`, `--stop`, `--warn`, `--move`, `--idle`, each with `-bg` tints; `--focus` |
| Slot | `--slot`, `--slot-edge`, `--slot-digit`, `--slot-stop`, `--slot-clear` (same in both themes) |
| Fonts | `--font` Hind then metric-matched fallback; `--digits` Plex Mono 700 |

Theme: `data-theme="night"` or `"day"` on `<html>`. One remembered choice for the whole app (`localStorage br-theme`); the screen only supplies the first-visit default (`useTheme(scope, fallback)`).

Contrast is enforced by `web/test/contrast.test.ts`, which reads `tokens.css`: night body text 7:1, everything else 4.5:1, focus ring and control borders 3:1. Colour never carries meaning alone: status uses icon shape + word + colour.

## Components (`components/ds.tsx`, re-exported by `ui.tsx`)

| Component | API |
|---|---|
| `Button` | `variant` primary / secondary / quiet / danger / go; `size` sm 48, md 56, lg 64; `block`; `icon`; `labelKey` or children; `loading`; disabled. Primary is the amber/blue block. |
| `LinkButton` | same look on an `<a>` |
| `IconButton`, `IconLink` | `icon`, required `label` (aria-label and tooltip), 48 px |
| `CallRow`, `CallButton` | `number`, `tone`; prints the number big in a slot tile with the agency name (`help.num.<digits>`); always a `tel:` link |
| `Card` | `tone` default / raised / info / warn / danger / go |
| `Chip` | `selected` (aria-pressed), `icon`, `tone` |
| `Tile` | `value`, `label`, `tone`, `size`, `hint`: the slot tile with caption |
| `Banner` | `tone` info / warn / danger: icon + word + text |
| `EmptyState`, `ErrorState`, `Skeleton` | ErrorState always carries a retry and the 112 and 14461 call rows |
| `Sheet`, `Modal`, `SheetHead` | focus trap, Esc, scroll lock, focus return, drag handle on phones |
| `StatusTag` | open (dashed circle), claimed (clock), on the way (arrow in circle), delivered (check in circle), problem (triangle) |
| `Stepper` | 64 px - and +, slot value, +5 / +10 chips |
| `Toast` + `useToast` | bottom sheet above the safe area and the sticky action bar (`--toast-lift`, 96 px), Undo for 6 s |
| `TopBar` | one sticky row: back, title, Help link. Language ("हिन्दी" / "English") and theme sit in a quiet row under it on phones and join the row from 640 px. Help is a neutral life-ring link, never a green phone. |
| `ShelterPicker` | searchable list, names wrap, never truncate |
| `NearbyHelp` | the "help near you" slot; pass `items` when the data wave has them |

## Fonts

Self-hosted from `web/public/fonts/` (no CDN, no request to Google; precached by the service worker).

| File | Content | Size |
|---|---|---|
| `hind-devanagari-400.woff2`, `-600` | Devanagari block (U+0900-097F minus rare Vedic marks), ZWJ/ZWNJ, with conjunct shaping features | 35.6 KB, 35.0 KB |
| `hind-latin-400.woff2`, `-600` | ASCII + common punctuation | 4.8 KB, 4.9 KB |
| `plex-mono-700.woff2` | digits, capitals, signs for the slot tiles and token codes | 4.7 KB |

Total 84.96 KB (under the 85 KB budget). `font-display: swap`; only the two Devanagari Hind files are preloaded; `Hind Fallback` (Roboto/Arial with `size-adjust: 97%` and ascent/descent overrides) keeps the layout from jumping. Hind 400 and 600 only; `font-synthesis: none`, so a 700 is never faked. Source: `@fontsource/hind` and `@fontsource/ibm-plex-mono` (devDependencies), subset with `pyftsubset` (fonttools in a throw-away venv).

Licences: Hind (c) 2014 Indian Type Foundry, IBM Plex Mono (c) 2017 IBM Corp., both SIL Open Font License 1.1. The full texts are shipped at `/fonts/OFL-Hind.txt` and `/fonts/OFL-IBM-Plex-Mono.txt`.

## Icons

90 icons in `icons.tsx` (`Icon name=...`, `ICON_NAMES`): 24 px grid, 2 px stroke, round caps and joins. The 17 items (`iconFor(item)`) are line icons with a soft tint (class `t`, accent per item in `ACCENT`) so they read as objects. Everything is `aria-hidden` unless a `title` is passed. No emoji, no icon font, nothing fetched at run time. See `docs/icons.html` for every icon at 24 / 32 / 48 px with English and Hindi labels, light and night.

Licences for borrowed paths:

- Lucide: Copyright (c) for Lucide Contributors, ISC licence. Paths adapted: phone (Feather), life-buoy, help-circle, map-pin, navigation, languages, share, copy, undo, sliders (settings), clock, search, lock, download, wifi-off, flame, alert-triangle, info, octagon-alert, clipboard-check, package-check, route, shield, sun, moon, printer, refresh, cloud-rain, cloud-off.
- Feather: Copyright (c) 2013-2017 Cole Bemis, MIT licence (phone, share, copy, undo family).
- ISC and MIT permit use, copy, modification and distribution with the notice kept; the notice is this section.
- Custom drawings (this project): blanket, ground sheet, sleeping bag, shawl, child blanket, jackets, sweater, shirt, socks, cap, gloves, hot tea, hot meal, biscuits, sanitary pads, soap, mask, shelter, hospital, ambulance, women and children, elderly, no ID, eviction, sighting and the Mark.
