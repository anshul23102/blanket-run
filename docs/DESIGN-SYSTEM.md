# Blanket Run design system, v3 "Raat Patti" (रात पट्टी, the night strip)

Source of truth for tokens, type, primitives and rules. The reasoning, page map and migration plan are in `docs/DESIGN-V3.md`; the language rules are in `docs/LANGUAGE-POLICY.md`.
Files: `web/src/tokens.css` (tokens, both themes), `fonts.css` (@font-face), `styles.css` (base, buttons, type, ledger primitives, plus page-specific legacy rules that page owners are moving out), `a11y-extra.css` (reduced motion, forced colours), `components/ds.tsx` (primitives), `icons.tsx`, `ui.tsx` (app chrome, owned by the shell). Tests: `web/test/contrast.test.ts` (reads `tokens.css`), `web/test/ds-primitives.test.ts`.

One idea: every screen starts with a strip in tonight's IMD cold-level colour (the shell builds it); everything under it is quiet ruled rows on a flat ground with a thick spine in the status colour where a row needs attention. Not a dashboard of boxes.

## Rules (the reviewer checklist)

1. No card grids. Lists are ruled rows (`Ledger`). A grid of equal boxes is a bug unless it is the district `HeatStrip`.
2. One radius: 4 px (`--r`). No pills, no 12 or 16 px rounding, no shadows. Sheet top corners 8 px (`--r-sheet`). `--r-lg`, `--r-xl`, `--r-pill`, `--sh-*` are kept only as aliases (4 px, `none`) so old screens keep working.
3. Two weights only, 400 and 700, both real font files. Hierarchy by size, space and rules. `font-weight: 600` still resolves to the 700 face.
4. One language per string, chosen by the toggle. Both languages stacked only for the safety pair (helplines, emergency scripts, angithi/CO, hypothermia check): Hindi first at body size, English under it at 16 px in `--ink-2`.
5. Colour is rationed: the cold strip, status spines and tags, and the one primary button. The rest is ink on ground.
6. No gradients, no glow, no glassmorphism, no emoji, no decorative icons. An icon never stands alone (a word beside it, or an `aria-label`).
7. One filled primary button per screen (56 px). Everything else is outlined (2 px ink) or a quiet underlined link. `go` (helpline) and `danger` are filled by meaning.
8. At most four distinct sizes and at most three bordered or filled containers on one screen. A card is allowed only for: a sheet or modal, a printed artifact preview, a map popup, the active run, a blocking error.
9. Status is never colour alone: word, icon shape, spine position (and bar count for the cold level).
10. Every target is 48 px or more; the primary action and helpline calls 56 px; steppers 64 px.

## Tokens (`tokens.css`)

Default theme is night (`:root, [data-theme='night']`); `data-theme='day'` overrides. Hex values stay literal so the contrast test can read them.

### Type

One family, `BR Sans`: Noto Sans Devanagari 400/700 over `U+0900-0970`, IBM Plex Sans 400/700 over Latin. The browser picks the face per character, so a mixed line needs no markup. `BR Mono` is IBM Plex Mono 700 for numerals that are the hero.

| Token | px | Use |
|---|---|---|
| `--t-xs` | 14 | as-of, source line, caption, tag. The floor, Hindi too. |
| `--t-sm` | 16 | secondary line, table cell, tab |
| `--t-md` | 18 | body, row title, button |
| `--t-lg` | 22 | section heading, brand |
| `--t-xl` | 28 | page title (phone), secondary numeral |
| `--t-2xl` | 36 | page title (desktop) |
| `--t-3xl` | 48 | KPI numeral (phone) |
| `--t-4xl` | 72 | KPI numeral (desktop) only |

Line height: Latin 1.5 body, 1.2 headings; Hindi (`:lang(hi)`) 1.65 body (`--lh-hindi`), 1.35 headings (`--lh-head-hindi`). Letter spacing -0.01em on Latin headings from 22 px, always 0 for Hindi. Latin digits everywhere; numerals use `.num` or `Num` (Plex Mono 700, tabular, slashed zero). Legacy `--fs-1..7` map onto the new scale (13 became 14, 15 became 16, 20 and 24 became 22, 30 became 28, 38 became 36). Set `lang="hi"` or `lang="en"` on every text run.

### Space, layout, touch, motion

Space `--s1..--s9` = 4, 8, 12, 16, 24, 32, 48, 64, 96 px (legacy `--s-1..--s-8` are the same values). Layout `--nav-w` 248, `--bottom-h` 64, `--band-h` 44, `--content-max` 1240. Touch `--hit` 48, `--hit-primary` 56, `--hit-step` 64. Motion `--dur` 140 ms, `--ease` `cubic-bezier(.2,0,0,1)`, opacity and transform only; reduced motion removes all of it.

### Colour (computed contrast, WCAG 2.x, enforced by `contrast.test.ts`)

| Token | Day | Night | Role |
|---|---|---|---|
| `--bg` | `#E8EDF1` | `#101317` | ground (tube-light grey-blue; graphite) |
| `--paper` | `#FFFFFF` | `#181C21` | raised surface, printed paper (legacy `--surface`) |
| `--surface-2`, `--surface-3` | `#F1F4F7`, `#DDE4EB` | `#20262C`, `#272D34` | hover and pressed fills |
| `--ink` | `#0F1720` | `#EEF1F4` | text. 15.3 on bg (day), 16.4 (night) |
| `--ink-2` | `#3A4654` | `#B7C0CB` | secondary. 8.2 / 10.1 |
| `--ink-3` | `#566271` | `#A3AEBB` | captions, placeholders. 5.3 / 8.3 |
| `--primary` | `#0A4A96` | `#FFB547` | the one filled button, links, current tab. 7.3 / 10.6 as text |
| `--go`, `--stop`, `--warn` | `#14663A`, `#B3261E`, `#8F4A00` | `#52D28C`, `#FF8B7B`, `#FFB547` | status text and spines. day at least 5.5, night at least 7.5 |
| `--w-stop/go/warn/info` | `#FADDDA`, `#D6EEDF`, `#FBE9CC`, `#DAE6F7` | `#3B1914`, `#112D20`, `#3A2A0C`, `#12284A` | washes behind tags (legacy `--stop-bg` ...) |
| `--rule` | `#C5CEDA` | `#2E353E` | hairline, decorative only |
| `--rule-s` | `#7A8797` | `#6F7B89` | rule or border that carries meaning: 3.1 (day on bg), 4.3 (night) |
| `--focus` | `#0A4A96` | `#FFD38A` | 3 px focus ring, 2 px offset |

Buttons: `--on-primary` on `--primary` 8.6 (day), 10.6 (night); `--go-ink` on `--go` 7.0 / 9.6; `--stop-ink` on `--stop` 6.5 / 8.5.

Cold level (IMD scale, strip and heat strip): `--l0..--l3` with `--lN-ink`.

| Level | Day fill / text | Contrast | Night fill / text | Contrast |
|---|---|---|---|---|
| 0 normal, green | `#1E7B45` / `#FFFFFF` | 5.28 | `#3FBF7A` / `#101317` | 7.93 |
| 1 cold, yellow | `#F2C230` / `#0F1720` | 10.77 | `#F2C230` / `#101317` | 11.12 |
| 2 cold wave, orange | `#E8730C` / `#0F1720` | 5.92 | `#FF8A2B` / `#101317` | 7.91 |
| 3 severe, red | `#B3261E` / `#FFFFFF` | 6.54 | `#FF8272` / `#101317` | 7.71 |

Legacy colour aliases (`--surface`, `--line`, `--line-strong`, `--primary-ink`, `--stop-bg`, `--go-bg`, `--warn-bg`, `--move`, `--move-bg`, `--idle`, `--slot*`) still resolve; the test asserts each equals its new name. The old slot tile palette is now flat: `--slot` is paper, `--slot-digit` is ink.

Test targets: night text 7:1 (ink, ink-2, ink-3, primary, go, stop, warn on bg and paper), night washes 6.5 to 7:1, day text 4.5:1 (ink and ink-2 7:1), rules and focus 3:1, every button and level pair 4.5:1 (7:1 at night). 151 generated cases plus alias and scale checks.

## Primitives (`components/ds.tsx`)

Import from `../components/ds`. Page agents compose these and do not restyle them; ask V1 for a missing one or build a local component in your own folder.

| Primitive | Props that matter | Notes |
|---|---|---|
| `Button`, `LinkButton` | `variant` primary / secondary / quiet / danger / go, `size` sm / md / lg, `block`, `icon`, `labelKey`, `loading` | Secondary is the 2 px ink outline. Primary is the one filled button, 56 px. Quiet is underlined text. `labelKey` renders `Bi` (language policy applies). |
| `IconButton`, `IconLink` | `icon`, `label` (required) | 48 px square. |
| `CallRow`, `CallButton` | `number`, `tone` | A `tel:` link; the number is printed in Plex Mono. Never places a call itself. |
| `Ledger` | `as` ul / ol / div, `aria-label` | The ruled list. Use `ol` for ranked needs. |
| `LedgerRow` | `tone`, `rank`, `title`, `why`, `tag`, `meta`, `action`, `href` or `onSelect`, `current`, `density` dense / roomy, `titleAs` | Spine, rank, title, reason, tag, meta line, action. `href` makes the whole row a link, `onSelect` a button. Roomy is the caretaker density (24 px, 56 px targets). |
| `StatusSpine` | `tone` | Standalone 6 px bar; decorative. |
| `StatusTag` | `tone`, `icon`, children (the word) | Icon plus word, coloured by tone. Default icons: stop alert, warn clock, go check_circle, info info, idle help_circle. |
| `Kpi`, `Scoreboard` | `label`, `value`, `unit`, `sub`, `asOf`, `tone`, `unknown` | Scoreboard is one ruled band (2 by 2 on phone, 4 across on desktop). `value={null}` prints `unknown`, never 0; `0` is a real value. |
| `Num` | children | Plex Mono 700 tabular numeral. |
| `Meter` | `label`, `value`, `max`, `valueText`, `tone`, `partial` | Labelled bar; the value is always printed. `partial` hatches incomplete data. `role="meter"`. |
| `LevelBars` | `level` 0 to 3 | Stacked bars for the strip; the word always sits beside it. |
| `SectionHeader` | `title`, `count`, `more`, `level` | 22 px bold, 2 px ink rule. |
| `Field` | `label`, `hint`, `error`, `required`, render-prop children | Wires `id`, `aria-describedby`, `aria-invalid`. Errors carry an icon, a word and `role="alert"`. |
| `FilterTabs` | `items`, `value`, `onChange`, `label` | Buttons with `aria-pressed`; 4 px underline on the current one. Use real links with `aria-current` (class `tab`) for route tabs. |
| `DefList` | `items` | Term and detail pairs for detail panes. |
| `HeatStrip` | `items` (`id`, `name`, `value`, `level`, `href`, `sr`) | The one allowed grid: 11 districts. Number in every cell; level 2 and 3 hatched, 3 has a top bar. |
| `Card`, `Banner`, `Chip` | as before | Card only for the five allowed cases. Banner has a 6 px start rule. |
| `EmptyState`, `ErrorState`, `Skeleton` | as before | Left-aligned rows under a 2 px rule. Skeleton is a static bar. ErrorState always carries the 112 and 14461 call rows. |
| `Sheet`, `Modal`, `SheetHead` | as before | Focus trap, Esc, scroll lock, focus return. Scrim, no shadow. |
| `Tile` (retired) | `value`, `label` | Still works; renders a flat numeral. Use `Kpi`. |

CSS-only helpers (`styles.css`): `.num`, `.fine` (14 px caption in `--ink-3`), `.tbl` (ruled table, numbers right-aligned with `.r`), `.tabs` and `.tab`, `.pair` (the safety pair shape), `.badge` (count badge, digits only), `.stack-s/-m/-l` (vertical rhythm), `.sr-only`.

Class names that still exist for old screens: `.btn*`, `.chip*`, `.status*`, `.tag*`, `.card*`, `.banner*`, `.state*`, `.cell*` (flat numerals), `.slot-tile*`, `.sheet*`, `.toast*`, `.night*`, `.topbar*`, `.stepper*`, `.toggle*`, and all page rules in `styles.css`. They are restyled through the tokens; page owners replace them with primitives and delete the rule when the last use is gone. `.btn-quiet` is now the underlined text link; the volunteer quiet-mode counter keeps its large look through `.quiet .btn-quiet`.

## Layout and hierarchy

Phone under 1024 px: single column, 16 px sides, bottom navigation 64 px plus safe area, sticky action bar above it (paper, 2 px ink top rule), page title 28 px. Desktop: side navigation 248 px, content max 1240 px with 32 px gutters, 12-column grid with 48 px gap for two-column pages (7/5 on the dashboard, list plus 360 px detail on Needs), page title 36 px. Group with space (24 or 32 px) before a rule, a rule before a field, a field before a border. Number right-aligns in tables and left-aligns as the hero in a KPI. No centred body text. Size encodes importance in this order: KPI numeral, page title, row title, section heading, body, caption.

## Motion

120 to 160 ms, opacity and transform only. Allowed: sheet slide-up, a new row fading in without moving others, a KPI cross-fade, toast in and out. Not allowed: bounce, parallax, looping animation, shimmer, page transitions. `prefers-reduced-motion` sets every animation and transition to none (`a11y-extra.css`).

## Accessibility

Visible 3 px focus ring with 2 px offset; skip link; `scroll-padding-bottom: 160px` so focus never hides under sticky bars; `forced-colors` keeps spines, borders and the current tab visible; `lang` on every text run; targets and contrast as above.

## Fonts (`public/fonts/`)

| File | Content | Size |
|---|---|---|
| `noto-dev-400.woff2`, `noto-dev-700.woff2` | Noto Sans Devanagari, `U+0900-0970`, ZWJ/ZWNJ, dotted circle, with conjunct features | 34.9 KB, 37.8 KB |
| `plex-400.woff2`, `plex-700.woff2` | IBM Plex Sans Latin: ASCII, punctuation, degree, rupee, arrow, minus, with `tnum` | 7.7 KB, 7.9 KB |
| `plex-mono-700.woff2` | IBM Plex Mono 700: digits, capitals, signs (KPI, rank, temperature, helplines, token codes) | 4.7 KB |

Total 93.0 KB woff2 (budget 95 KB). `font-display: swap`; `BR Sans Fallback` and `BR Mono Fallback` carry `size-adjust` and ascent and descent overrides so the swap does not move the layout. `font-synthesis: none`. Subsetting commands are in DESIGN-V3.md section 2.6. Sources: `@fontsource/noto-sans-devanagari` and `@fontsource/ibm-plex-sans`.

Licences: Noto Sans Devanagari (c) The Noto Project Authors, IBM Plex Sans and IBM Plex Mono (c) IBM Corp., all SIL Open Font License 1.1. The full texts are shipped at `/fonts/OFL-Noto-Sans-Devanagari.txt`, `/fonts/OFL-IBM-Plex-Sans.txt` and `/fonts/OFL-IBM-Plex-Mono.txt`. Hind (the previous face) is no longer referenced by any stylesheet; its four files and `OFL-Hind.txt` stay in `public/fonts/` only until `index.html` stops preloading them (the shell owner changes the two preload links to `/fonts/noto-dev-400.woff2` and `/fonts/noto-dev-700.woff2`), then they are deleted.

## Icons

90 icons in `icons.tsx` (`Icon name=...`, `ICON_NAMES`): 24 px grid, 2 px stroke, round caps and joins. The 17 items (`iconFor(item)`) are line icons with a soft tint (class `t`, accent per item in `ACCENT`) so they read as objects. Everything is `aria-hidden` unless a `title` is passed. No emoji, no icon font, nothing fetched at run time. See `docs/icons.html` for every icon at 24 / 32 / 48 px with English and Hindi labels, light and night.

Licences for borrowed paths:

- Lucide: Copyright (c) for Lucide Contributors, ISC licence. Paths adapted: phone (Feather), life-buoy, help-circle, map-pin, navigation, languages, share, copy, undo, sliders (settings), clock, search, lock, download, wifi-off, flame, alert-triangle, info, octagon-alert, clipboard-check, package-check, route, shield, sun, moon, printer, refresh, cloud-rain, cloud-off.
- Feather: Copyright (c) 2013-2017 Cole Bemis, MIT licence (phone, share, copy, undo family).
- ISC and MIT permit use, copy, modification and distribution with the notice kept; the notice is this section.
- Custom drawings (this project): blanket, ground sheet, sleeping bag, shawl, child blanket, jackets, sweater, shirt, socks, cap, gloves, hot tea, hot meal, biscuits, sanitary pads, soap, mask, shelter, hospital, ambulance, women and children, elderly, no ID, eviction, sighting and the Mark.
