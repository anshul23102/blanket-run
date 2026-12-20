# Blanket Run design v3: "Raat Patti" (रात पट्टी, the night strip)

Author: DD (design director), Sat 19 Dec 2026, revised Sun 20 Dec. Status: proposal for the Phase-2 agents; nothing in `web/src` has been changed.
Open the mocks in a browser (no server needed): `docs/design-v3/mock-dashboard.html`, `docs/design-v3/mock-board.html`, `docs/design-v3/type-test.html`. Each mock has a language switch (हिन्दी / English), a day/night switch, and works at 375 px (bottom navigation) and at 1280 px (side navigation). Add `?lang=en&theme=night` to the URL to open them directly in English or night.

## 0. What is wrong today (measured, not guessed)

I ran the app (Vite, port 5184, since stopped) and measured every route at 375 and 1280 px in headless Chromium with Hindi as the language. Screenshots were taken of all 10 routes in both sizes. Numbers below come from `getComputedStyle` over everything inside `<main>`.

| Symptom | Evidence |
|---|---|
| One long page for everything | Mobile page heights: Board 11,238 px, Help 15,774 px, Volunteer 4,948 px, Point 4,593 px. The Board holds the urgent list, the KPIs, the alerts, three columns (needs, on the way, stock), an "all good" fold, the map, the gap table, quality strip, print links and share status. |
| Boxes inside boxes | Board: 63 elements with a border, 105 with a shadow. Help: 132 bordered, 42 shadowed. Point: 98 bordered. Desktop Board top-left is an amber-bordered box ("What to do first") that contains two bordered boxes that each contain a bordered button; below it four more bordered KPI tiles. |
| Every box looks the same | The four home role cards are identical bordered 12 px rounded boxes with identical chevrons and three stacked lines each. The same card is used for a role, a need, a stock row, a helpline and a warning, so nothing says what matters. |
| Too many radii | Board uses 12, 999, 4, 50%, 16, 8 and 2 px radii at once. There is no rule for which shape means what. |
| Hierarchy by weight is fake | 113 text nodes on Board ask for weight 700, but the shipped Hind files are 400 and 600 only and `font-synthesis: none`, so 700 silently renders as 600. Real hierarchy is size and weight 400 vs 600 only, and Board uses 20 different font sizes. |
| Stacked bilingual lines | Every string is Hindi plus English directly below (Home role cards, Board "What to do first", KPI tiles: Hindi caption, English caption, Hindi hint, English hint, Hindi "as of", English "as of"). The page is twice as long and neither language gets a clear hierarchy. This is the main reason it reads as a template. |
| Same thing twice | Caretaker screen at 375 px shows the 14461 call button twice in a row, then a third time in the header. |
| Dark-blue plus amber "departure board" | A familiar dashboard look (navy field, glowing amber digits in tiles). It is coherent but is exactly what a generic generator produces for "night, urgent, logistics". |
| Tiny type | Captions at 13 px and token card names at 11 px on screen; most low-literacy users are on cheap phones outdoors. |

What is good and must be kept: night/day themes with tested contrast, 48/56/64 px targets, status by icon plus word plus colour, Latin digits, offline-first, the self-hosted font approach, and the principle that code (not a model) ranks need.

## 1. Visual direction

**Name: Raat Patti.** *Patti* (पट्टी) means a strip or band: the painted band on a wall sign, the colour band on a bus or metro line, a ruled line in a register.

**One memorable idea: the Night Strip.** Every screen starts with one full-width strip in tonight's cold-level colour (IMD's four-colour warning scheme: green, yellow, orange, red) that carries the level in words, a 0 to 3 bar gauge and the temperature in big mono digits. It is the only large field of saturated colour on the page. Everything under it is quiet ruled rows on a flat ground, with a thick spine in the status colour where a row needs attention. The cold decides priority, and the interface shows why, on every page, without a card.

References (real, public Indian information design, not SaaS):

- Highway and city road signs: one idea per sign, large place name, Devanagari and Latin set at equal size on the same sign, flat colour fields with no decoration.
- Indian Railways reservation chart and platform indicators: ruled rows, tabular numerals, the number is the hero. (We keep Plex Mono digits for numerals; the day theme now looks like a printed chart, not a lit board.)
- IMD colour-coded cold-wave warnings: the four colours already mean "how bad" to every district officer. Reusing them means no legend lesson.
- Delhi Metro line-colour bands on signage: a colour band plus a station name plus the line number, never colour alone.
- Painted ward and street boards and government notice boards: text-led, ruled, one primary line.

What changes in feel: from "lit instrument panel with glossy tiles" to "a well-printed public notice you can read at arm's length at night". Less chrome, more type and rules.

### Anti-AI-slop rules for this system (the checklist for reviewers)

1. No card grids. Lists are ruled rows. A grid of equal boxes is a bug unless it is a district strip (section 9).
2. One radius: 4 px for controls. No pills, no 12 or 16 px rounding, no shadows on the page (sheets get a scrim, not a shadow).
3. Two weights only (400 and 700, both real files). Hierarchy by size, space and rules.
4. Never both languages stacked, except the safety pair (section 3).
5. Colour is rationed: the strip, status spines, tags and the one primary button. The rest is ink on ground.
6. No gradients, no glow, no glassmorphism, no emoji, no decorative icons.

## 2. Type system

### 2.1 The pairing (free, self-hostable, SIL OFL 1.1)

| Role | Font | Why |
|---|---|---|
| Hindi, all text | **Noto Sans Devanagari** 400 and 700 | Widest conjunct and matra coverage of any free face, so rare conjuncts (क्ष, ज्ञ, श्र, द्वा, ऑ, nukta forms) never fall back to a different font. Even stroke, open counters, holds up at 14 px on low-density cheap screens. Lightest of the good options: 34.9 KB (400) and 37.8 KB (700) after subsetting, against 93 to 105 KB per weight for Mukta. Licence: SIL OFL 1.1 (Noto Project Authors). |
| Latin, all text | **IBM Plex Sans** 400 and 700 | A humanist grotesque with real character (squared curves, distinct "1", "I", "l"), engineered for legibility in dense, numeric, public-information settings. Not on the over-used list. Digits are clear and have tabular forms. It is the same superfamily as the Plex Mono already shipped for numerals, so Latin text, tabular numbers and KPI digits match in colour. 7.7 KB (400) and 7.9 KB (700) subset. Licence: SIL OFL 1.1 (IBM Corp.). |
| Numerals that are the hero | **IBM Plex Mono** 700 (already shipped, 4.7 KB) | KPI numbers, rank, priority score, temperature, helpline numbers. Tabular so columns line up. |

One CSS family, `BR Sans`, is declared four times (Noto Devanagari 400/700 over `U+0900-0970`, Plex Sans 400/700 over Latin ranges), so the browser picks the right face per character and a mixed line like "रैन बसेरा, Sarai Kale Khan" needs no markup. Total new payload: 34.9 + 37.8 + 7.7 + 7.9 + 4.7 = **93.0 KB** woff2 (today 85.0 KB, so +8 KB), all precached by the service worker, `font-display: swap`. Subsetting commands are in section 2.6. Files for the mocks: `docs/design-v3/fonts/final/`.

### 2.2 What I tested and rejected (rendered side by side in `type-test.html`, Hindi and English, same strings)

| Candidate | Verdict |
|---|---|
| Hind 400/600 (current) | Fine Hindi, but only two weights, Latin side is narrow and generic, and "700" is faked. Replace. |
| Mukta | Good Hindi texture and signage feel, but 93 to 105 KB per weight even subset: too heavy for 2G and 3 weights. |
| Anek Devanagari | Distinctive, but the paired Latin has odd spacing around the middle dot and the digits drift from Hindi; weights 94 KB each. |
| Baloo 2 | Rounded and heavy; reads as a children's app at body size. |
| Tiro Devanagari Hindi (serif) | Beautiful but one weight only (no bold) and 99 KB; thin hairlines break up on cheap screens at night. |
| Fraunces (Latin serif) | Only in the comparison. Rejected as a final face: display serif does not suit a night task UI and is on the over-used list. |
| Inter | Only in the comparison. Rejected as a final face: over-used, generic. |
| Noto Sans Devanagari + Plex Sans | **Chosen.** Light, complete, calm; the pair's x-heights and stroke weights sit together (checked on rows 7 and 8 of the test page). |

Fallback stack: `'BR Sans','Noto Sans Devanagari','Nirmala UI','Kohinoor Devanagari',system-ui,sans-serif`. Add metric-matched fallbacks (`size-adjust`, `ascent-override`) as `fonts.css` does today for Hind.

### 2.3 Scale (modular, ratio 1.25 from an 18 px body, rounded to whole pixels)

| Token | px / rem | Use |
|---|---|---|
| `--t-xs` | 14 / 0.875 | As-of time, source line, caption, tag. **The floor, for Hindi too.** Never below. |
| `--t-sm` | 16 / 1 | Secondary line under a row title, table cells, tabs |
| `--t-md` | 18 / 1.125 | Body, row titles, buttons |
| `--t-lg` | 22 / 1.375 | Section heading, brand |
| `--t-xl` | 28 / 1.75 | Page title (phone), secondary numerals |
| `--t-2xl` | 36 / 2.25 | Page title (desktop) |
| `--t-3xl` | 48 / 3 | KPI numeral (phone), "pending" counts on caretaker screen |
| `--t-4xl` | 72 / 4.5 | KPI numeral (desktop) only |

Eight sizes, down from twenty on Board. Rule: at most four distinct sizes on any one screen.

### 2.4 Weights, line height, Hindi versus Latin

| | Latin | Hindi (Devanagari) |
|---|---|---|
| Body line height | 1.5 | **1.65** (matras above and below the line need room) |
| Heading line height | 1.2 | **1.35** |
| Letter spacing | -0.01em on headings 22 px and up; 0 elsewhere | **always 0**; no uppercase, no tracking on Hindi |
| Weights | 400 body, 700 title or emphasis | same two weights; never use italics or underline for Hindi emphasis |
| Size | same token | same token (Noto Devanagari at the same px reads as large as Plex Sans, so no per-script scaling) |
| Max line length | 70 characters | **55 characters** (wider glyphs, longer words) |
| Wrapping | normal | `overflow-wrap:anywhere` only on proper names and tokens; Hindi never truncated with an ellipsis |

Numerals: Latin digits everywhere (`0-9`), per PRODUCT.md. KPI and rank numerals use Plex Mono 700 with `font-variant-numeric: tabular-nums`. Text numerals (inside sentences, tables) use Plex Sans tabular figures. Thousands use a comma (6,606) as DUSIB's own tables do. `lang="hi"` or `lang="en"` goes on every text run, so a screen reader and the font picker agree.

### 2.5 The language rule in the design

Part of why the old UI reads as a template is that every line is twice. The design assumes the language policy from L1:

- One language per string, chosen by the toggle. The toggle lives in the shell (side navigation footer on desktop; Help and a top-right text button on phones), not as two extra pills in every header.
- **The safety pair** is the only stacked bilingual component: helplines (14461, 011-23378789, 112, 102), emergency "what to say" scripts, angithi/CO warnings, hypothermia check. Hindi first at body size, English underneath at `--t-sm` in `--ink-2`. Marked in the mocks by class `.pair`.
- Proper nouns keep their own script (Sarai Kale Khan stays Latin in a Hindi sentence; the `lang` attribute handles font and screen reader).
- Role names and the language toggle itself are always written in their own language (हिन्दी, English).

### 2.6 Subsetting (reproducible)

```
pyftsubset noto-sans-devanagari-devanagari-400-normal.woff2 --unicodes="U+0900-0970,U+200C-200D,U+25CC,U+20B9" \
  --flavor=woff2 --no-hinting --desubroutinize \
  --layout-features='akhn,blwf,half,haln,locl,nukt,pref,pres,pstf,psts,rphf,vatu,abvs,blws,dist,kern,mark,mkmk,ccmp,rkrf,cjct,calt,liga,rclt'
pyftsubset ibm-plex-sans-latin-400-normal.woff2 --unicodes="U+0020-007E,U+00A0,U+00B0,U+00D7,U+2013-2014,U+2018-201D,U+2022,U+2026,U+2192,U+2212,U+20B9" \
  --flavor=woff2 --no-hinting --layout-features='kern,liga,tnum,lnum,case'
```
Sources: `@fontsource/noto-sans-devanagari` and `@fontsource/ibm-plex-sans` (devDependencies). Ship `OFL-Noto-Sans-Devanagari.txt` and `OFL-IBM-Plex-Sans.txt` in `public/fonts/` next to the existing OFL texts (the copies come with the npm packages). Check on a real Android Go phone that the Devanagari conjuncts `क्ष त्र ज्ञ श्र द्य द्व` shape correctly after subsetting; the mocks render them correctly in Chromium.

## 3. Hierarchy rules

1. **One primary action per screen.** One filled button (`--primary`, 56 px). Everything else is outlined (2 px ink border) or a text link with underline. On phones the primary lives in a sticky action bar above the bottom navigation.
2. **Fewer boxes: use space, rules and type first.**
   - Group with whitespace (24 or 32 px) before a rule, a rule before a field, a field before a border.
   - Section heading = 22 px bold with a 2 px ink rule under it. Items inside = 1 px hairlines.
   - A **ledger row** (spine, rank, title, reason, action) replaces the card: see `.row` in `v3.css`.
   - Status = tag with icon and word, plus a 6 px spine in the status colour. Not a coloured box.
3. **When a card (a bordered, filled container) is allowed:** (a) the sheet or modal that is literally on top of the page; (b) a printed artifact preview (token card, delivery slip, poster) where the border is the object; (c) a map popup; (d) the one hero "active run" panel for a volunteer who is mid-run (the single thing that must not be missed); (e) an error that blocks the task. Nowhere else. If you reach for a card, first try a row, a rule or a colour field.
4. **Size encodes importance**, in this order: KPI numeral, page title, row title, section heading, body, caption. Colour encodes status only.
5. **Alignment**: one left edge per screen. Numbers right-align in tables, left-align as the hero in KPIs. No centred body text.
6. **Density by user** (same components, different spacing): the caretaker screen uses 24 px row padding and 56 px targets with no table; the coordinator desktop uses 16 px row padding and tables.
7. **Empty, loading, error** are rows too: an icon, one sentence, one action. ErrorState always carries 112 and 14461 call rows (existing rule, keep).
8. **Copy hierarchy**: the title says what (Hindi: noun or short verb phrase, 3 to 6 words), the second line says why in at most 14 words, the tag says how urgent in one word (तुरंत / आज रात / जाँचें, Now / Tonight / Check).

## 4. Layout

- **Grid**: 4 px base, 8 px rhythm. Spacing tokens `--s1…--s9` = 4, 8, 12, 16, 24, 32, 48, 64, 96.
- **Phone (under 1024 px)**: single column, 16 px side padding. Bottom navigation 64 px (plus safe-area inset). Sticky action bar sits above it. Page title 28 px.
- **Desktop (1024 px and up)**: side navigation 248 px fixed (sticky, full height), content max-width 1240 px with 32 px gutters, a 12-column grid with 48 px column gap for two-column pages (7/5 on the dashboard, list + 360 px detail on Needs). Page title 36 px. The action bar becomes an inline button group inside the detail pane.
- **Tablet (640 to 1023 px)**: phone layout, but the two-column pages stack and the heat strip shows 6 across.
- **Navigation by role** (the role is remembered; role switch is in Help):
  - Coordinator, desktop: side nav of eight items (section 8) with open-count badges; helpline 14461 and the language and theme switches sit in the sidebar foot so they are on every page without cluttering a header.
  - Coordinator, phone: bottom nav of Dashboard, Needs, Runs, Map, More; More opens a list page with Stock, Districts and shelters, Directory, Reports, Help.
  - Volunteer, phone: bottom nav of Runs, Map, Directory (the call list), Help; the active run is pinned above the nav.
  - Shelter caretaker: no bottom nav. Two big targets only: "Tonight's need" and "Help", plus the 14461 call row. Light theme by default.
  - Collection point: no nav; the stock page is the home.
- **Sticky**: Night Strip is not sticky (it is information, not chrome). Bottom nav and action bar are sticky. Add `scroll-padding-bottom: 160px` so focus never hides under them (A11Y audit item 6).
- **Safe areas**: `padding-bottom: max(env(safe-area-inset-bottom), 0px)` on the bottom nav.

## 5. Colour and contrast

### 5.1 Why not cream

An earlier draft used a warm cream ground. That is a known generic-generator tell, so the ground is now chosen from the context of use:

- **Day ground `#E8EDF1` ("tube-light white")**: a cool, slightly blue-grey, because the caretaker reads indoors under fluorescent tube lights, and printed sheets (token cards, slips, posters) are pure white, so the app ground and the printed paper (`#FFFFFF`, the raised surface) read as two different materials. It lets the amber and IMD orange bands pop without warm-on-warm mud.
- **Night ground `#101317` ("graphite")**: a neutral near-black with the faintest cool cast, not navy, to leave the "blue board + amber glow" look behind while keeping the sodium-lamp amber `#FFB547` as the one accent, which is what the volunteer actually sees on a street at night. Surfaces step up in lightness (`#181C21`), they do not glow.

### 5.2 Tokens and computed contrast (WCAG 2.x relative luminance, computed with a script)

Text roles on ground (`--bg`) and on raised (`--paper`):

| Token | Day value | Day on bg / paper | Night value | Night on bg / paper |
|---|---|---|---|---|
| `--bg`, `--paper` | `#E8EDF1`, `#FFFFFF` | | `#101317`, `#181C21` | |
| `--ink` | `#0F1720` | 15.31 / 18.05 | `#EEF1F4` | 16.43 / 15.10 |
| `--ink-2` | `#3A4654` | 8.16 / 9.62 | `#B7C0CB` | 10.12 / 9.30 |
| `--ink-3` (captions, placeholders) | `#566271` | 5.27 / 6.21 | `#A3AEBB` | 8.27 / 7.60 |
| `--primary` (as text/link) | `#0A4A96` | 7.32 / 8.63 | `#FFB547` | 10.60 / 9.74 |
| `--go` | `#14663A` | 5.96 / 7.02 | `#52D28C` | 9.72 / 8.93 |
| `--stop` | `#B3261E` | 5.55 / 6.54 | `#FF8B7B` | 8.19 / 7.52 |
| `--warn` | `#8F4A00` | 5.66 / 6.67 | `#FFB547` | 10.60 / 9.74 |

Targets met: night text 7:1 or better everywhere (lowest 7.52); day body text 4.5:1 or better (lowest 5.27; `--ink`, `--ink-2` far above). Primary button text: white on `#0A4A96` 8.63 (day), `#1A1204` on `#FFB547` 10.56 (night). Tags on washes (`--w-stop`, `--w-go`, `--w-warn`): day 5.11, 5.73, 5.60; night 6.91, 7.72, 7.88. Control borders and rules that carry meaning use `--rule-s`: day 3.10 on bg and 3.66 on paper, night 4.32 and 3.97 (target 3:1). Hairlines `--rule` are decorative only. The helpline button: white on `#14663A` 7.02 (day), `#06180D` on `#52D28C` 9.58 (night). Count badge: white on `#B3261E` 6.54, `#1A0805` on `#FF8B7B` 8.54.

### 5.3 The cold-level colours (IMD scale, used for the Night Strip and the district heat strip)

| Level | Core name | Day fill / text | Contrast | Night fill / text | Contrast |
|---|---|---|---|---|---|
| 0 normal | हरा, green | `#1E7B45` / `#FFFFFF` | 5.28 | `#3FBF7A` / `#101317` | 7.93 |
| 1 cold | पीला, yellow | `#F2C230` / `#0F1720` | 10.77 | `#F2C230` / `#101317` | 11.12 |
| 2 cold wave | नारंगी, orange | `#E8730C` / `#0F1720` | 5.92 | `#FF8A2B` / `#101317` | 7.91 |
| 3 severe | लाल, red | `#B3261E` / `#FFFFFF` | 6.54 | `#FF8272` / `#101317` | 7.71 |

All four pass as text. The fills against the ground are not the readable part (yellow on day ground is only 1.42:1 as a shape), which is exactly why **colour never carries the level alone** (next).

### 5.4 Status never by colour alone

Every status has four channels: **word, icon shape, position/spine and (for the strip) bar count**.

| Status | Word (Hindi / English) | Icon | Extra cue |
|---|---|---|---|
| Needs action now | तुरंत / Now | triangle | red spine |
| Needs action tonight | आज रात / Tonight | clock or box | amber spine |
| Check | जाँचें / Check | circle with check | blue spine |
| Open / claimed / on the way / delivered / problem | existing `StatusTag` words | dashed circle / clock / arrow / check / triangle | spine |
| Cold level 0 to 3 | words from `COLD_POINTS` levels | thermometer | **0 to 3 stacked bars** in the strip |
| District gap | the number is printed in every cell | none | high levels get diagonal hatch, top bar for the worst level |

Test in grayscale and with a colour-blindness simulation before sign-off; the mocks are designed so each status is still distinguishable in grayscale.

## 6. Iconography

- Keep the existing 90-icon set (24 px grid, 2 px stroke, round caps and joins, Lucide/Feather ISC/MIT plus custom). The mocks use a small compatible sprite.
- Rules: an icon never stands alone (always a word beside it, or an `aria-label` for icon-only buttons); one icon style, outline only; 20 px inside a 16 to 18 px line of text, 24 px in navigation, 18 px inside a tag.
- Item icons carry the item (blanket, ground sheet, jacket, child blanket...) and are always paired with a number; in the Hindi UI the word is also available (screen reader and long-press) and used on first use.
- Illustrations: none. Photography: none of people. A single flat pictogram is allowed in an empty state.
- Hindi page names are written, not iconised, for low-literacy users; icons support the word, never replace it.
- Retire the glossy "slot tile" digit boxes; numerals sit directly on the ground in Plex Mono.

## 7. Motion

- Motion informs, never decorates. 120 to 160 ms, `cubic-bezier(.2,0,0,1)`, opacity and transform only.
- Allowed: sheet slide-up 160 ms; row appearing when a new need arrives (fade, 140 ms, and the row keeps its position so nobody mis-taps); number change in a KPI (cross-fade, not odometer); toast in/out; focus ring (instant).
- Not allowed: bouncing, parallax, looping animation, skeleton shimmer longer than 1.2 s (use a static grey bar and a "loading" word), page transitions on cheap phones.
- `prefers-reduced-motion`: all transitions to 0. Haptics (where the wrapper allows): one short pulse on claim, a longer pulse on "problem".
- A new urgent need announces itself with the strip and a toast (`role=status`), never with sound by default.

## 8. Page map

Every page has its own route (hash routes today, so the PWA keeps working offline and on static hosting; keep `#/path` and make the route table one file). "Moved off" says what leaves the long Board or other screens.

| # | Page | Route | Primary user | Purpose | On it | Moved off |
|---|---|---|---|---|---|---|
| 0 | Start | `#/` | everyone, first visit | Choose a role once, then remember it; show tonight's strip and the single next step | Night Strip; four role choices as ruled rows (coordinator, volunteer, shelter caretaker, collection point); "Try the demo" as the single primary; one-line privacy promise | the 4 identical cards, the NDMA alert (to Dashboard and Help), Replay and token links (to Reports) |
| 1 | Dashboard | `#/dashboard` | coordinator | One look: how bad is tonight and what to do first | KPI scoreboard, needs-attention queue, district heat strip, tonight-so-far and DUSIB head-count trend, stock cover, data freshness (section 9) | "What to do first", the 4 KPI tiles, night strip, gap table summary, quality strip, share status |
| 2 | Needs | `#/needs`, `#/needs/:needId` | coordinator, volunteer (read) | Every open request, ranked, with why | Filter tabs (all, women and children, elderly, wet night, needs review), ranked ledger, detail pane with priority breakdown, nearest stock, "Create a run" | the "needs now" column, filters, NextBest |
| 3 | Runs | `#/runs`, `#/runs/:claimId` | volunteer, coordinator | Claim, pick up, deliver, redirect; coordinator sees all in flight | Volunteer: ranked runs with distance, active run panel, Quiet-mode count, undo. Coordinator: on-the-way list with hold clocks and expiring-soon | the "on the way" column, all of Volunteer.tsx |
| 4 | Stock and collection points | `#/stock`, `#/stock/:pointId` | collection point, coordinator | What is where, nights of cover, log intake | Points as a table (blankets, ground sheets, jackets, ...), nights of cover, "Log stock" with the + / − stepper | the stock column, all of Point.tsx |
| 5 | Map | `#/map` | volunteer, coordinator | Where to go; where the gaps are | Map with shelters, points, street spots (landmarks only), sensitive spots blurred; list alternative for screen readers; "Navigate" deep links | the map section at the bottom of Board |
| 6 | Districts and shelters | `#/districts`, `#/districts/:id`, `#/shelters`, `#/shelters/:id` | coordinator | All 11 districts and the ground reality behind each | District list (heat strip order), per-district: shelters by type, capacity versus last reported head count, reporting rate, vulnerable clusters (landmarks only), nearby hospitals and food points, collection points; shelter page: purpose, capacity, last report time, today's need, nearest stock | the gap table, shelter picker, hotspot lists |
| 7 | Directory of organisations and helplines | `#/directory`, `#/directory/:id` | everyone | Who to call, for what, in Hindi and English | Categories (emergency, shelter and outreach, food, health, police and legal, NGOs, official), search, district filter, call and WhatsApp buttons, hours, source and last-checked date (from `data/directory.draft.json`) | `EveryRunHelplines`, Goonj list, nearby lists, rescue routes |
| 8 | Reports and print | `#/reports`, `#/reports/night/:date`, `#/reports/print` | coordinator, leadership | Printable night report, season trend, token cards, posters, delivery slips, replay | Night report (A4), season scatter, token card and poster builder, slip, "Recorded night" replay | `report`, `token`, `slip`, `replay` as separate routes (kept as deep links), print links |
| 9 | Help | `#/help` | everyone | Safety first: what to say, who to call | Safety pairs (angithi/CO, hypothermia check), SOS builder, field cards (ID, food, TB), situations, donate, role switch and language/theme, install hint | the long help accordion split: directory stuff to page 7, alerts to page 1 |
| T | Caretaker flow | `#/shelter`, `#/shelter/else`, `#/t/:code` | shelter caretaker | Post tonight's need in one tap and confirm delivery | Unchanged task flow (stepper, confirm), restyled; no bottom nav | none |

Old routes stay as redirects: `#/board` goes to `#/dashboard`; `#/volunteer` to `#/runs`; `#/point` to `#/stock`; `#/report` to `#/reports`; `#/replay`, `#/token`, `#/slip` stay.

## 9. Dashboard design (`#/dashboard`)

Purpose: in ten seconds a coordinator knows how bad tonight is, what is failing, and what to do next. Mock: `docs/design-v3/mock-dashboard.html` (real DUSIB shelter names and district counts; occupancy series from the DUSIB report; unmet counts are demo values and labelled so).

Order top to bottom (left to right on desktop):

1. **Night Strip** (from `BoardView.night`): `level` (normal, cold, cold_wave, severe_cold_wave), `minTempC`, `wet`, `departureC`. Words, bars, temperature.
2. **Scoreboard** (four numbers on one ruled band, not four boxes):

   | KPI | Field and rule | Colour logic |
   |---|---|---|
   | Still short now | sum over open needs of `max(0, remaining[i])` (`unmetUnits` in `lib/board.ts`); sub-line: undelivered = sum of `requested` minus delivered; as-of time | red when above the 9 PM value |
   | Street spots covered before 11 PM | `outcomes.clustersCoveredBefore11` / `outcomes.clustersTotal`; null shows "unknown", never 0 | red after 10:30 PM on a cold-wave night if under 50% (`outcomes.coldWaveNight`) |
   | Requests met in 24 h | `outcomes.needsMetWithin24h.met` / `.total`; "11 in progress" not failures | none |
   | Holds expiring in 10 minutes | count of `activeClaims` with `status` held and `expiresAt` within 10 minutes (`CLAIM_HOLD_MINUTES` 45, 20 for perishable) | amber when above 0 |

3. **Needs attention queue** (ranked ledger, five rows maximum, "see all" to Needs). Each row = rank, title, one-line reason, tag, one action. Derived by code, not by a model (existing principle). Sources:
   - Most urgent need: `priority(need, shelter, night)` from `core/src/rank.ts` (cold points 10/25/40/55 + unmet up to 20 + women-children 10 + elderly 8 + wet 7, capped at 100), plus `needsReview` flagged needs.
   - Holds about to expire: `Claim.expiresAt`.
   - Stock out: `Stock.available[item] === 0` with open needs that item.
   - Stale: needs whose `updatedAt` is older than 6 hours (metric M27 in research/10).
   - Unconfirmed deliveries older than 12 hours (M15), worded "not yet confirmed", never "missing".
   - Sightings: eviction or moved (`Sighting.kind`), landmarks only.
   - Data gaps: `dataQuality.shelterReporting.reporting` below half of `.total`, or `dataQuality.officialAsOf` older than 24 h.
4. **Tonight so far**: `snapshots.nine` then `snapshots.eleven` then now (units short). Three big numbers with arrows, no chart.
5. **Shelter head-count by night** (trend): DUSIB occupancy report, one bar per night, labelled directly, with "shelters reporting of 383" under each bar and the partial night drawn dashed. Real series from `research/data/dusib_occupancy_2026-12-18.csv`: nights 12 to 17 Dec = 6,606; 6,801; 6,650; 6,510; 6,282; 4,810 (partial) and reporting 292, 282, 268, 257, 245, 195. The fall in reporting is itself a finding and is shown, not hidden. Source line: delhishelterboard.in/occupancy-report, self-reported.
6. **District heat strip** (the one allowed grid): 11 cells, one per district, in a fixed order; each cell: district name, unmet units (number), level fill + hatch + top bar for the worst. The 11 districts and real shelter counts from `research/data/dusib_shelters_live_2026-12-19.csv` (revenue district): New Delhi 96, Central 82, South East 43, North West 35, East 29, North East 20, West 19, Shahdara 16, South 16, South West 15, North 10; capacity sums New Delhi 2,566, Central 7,770, South East 2,283, North West 1,715, East 1,336, North East 770, West 1,010, Shahdara 710, South 550, South West 1,210, North 940 (total 383 shelters, 20,900). Unmet per district = sum of `remaining` for needs whose shelter maps to the district via `districtOfSpot()`. On phones the strip is two columns. Cell tap goes to `#/districts/:id`.
7. **Stock: nights of cover**: per collection point: blankets, ground sheets, nights of cover = stock divided by the mean nightly outflow of the last 3 nights (M19); "not moving" instead of a huge number.
8. **Data freshness line** (one line, bottom): official report time, shelters reporting x of 383, needs older than 6 h.

Not on the dashboard, by design: per-volunteer metrics or leaderboards (safety), individual locations of people (privacy), anything that implies precision the data does not have (`approxCount` is shown as "≈").

Analytics that belong on Reports (not here): season scatter of minimum temperature against spots covered before 11 PM (M24), small multiples by district, cost per person (M29), funder impact view.

## 10. Platforms: PWA, web, native wrapper

| Concern | PWA on a phone (primary) | Web (desktop, coordinator) | Future native wrapper (Capacitor or TWA) |
|---|---|---|---|
| Layout | bottom nav, sticky action bar, single column | side nav, two-column pages, tables | same bundle, no layout change |
| Install | `display: standalone`; `theme-color` follows the Night Strip level (set via `<meta name=theme-color>` on level change); maskable icon | not installed | store icon from the same Mark |
| Safe areas | `env(safe-area-inset-*)` on bottom nav and action bar | n/a | required (notch, gesture bar) |
| Back | in-app back arrow in page header for sub-routes; hardware back works because routes are in the hash | browser back | Android hardware back handled by router |
| Offline | IndexedDB outbox, fonts precached | same | same; add native secure storage later |
| Input | 48/56 px targets, +/- steppers, no keyboards in the caretaker flow | keyboard shortcuts on Needs (j/k move, Enter open) later | native share and call via `tel:` and `geo:` deep links already used |
| Print | n/a | A4 print CSS for reports, tokens, slips | share-to-PDF |
| Notifications | existing notify.ts | same | native push replaces web push |
| Theme | one remembered choice (`br-theme`), default night after 18:00 for volunteers and day for caretakers | day | follows OS then remembered |

Design tokens are CSS variables only (no build-time theme), so a wrapper needs no change. Avoid `100vh` (use `100dvh`), avoid hover-only affordances, and keep every tap target at least 48 px.

## 11. Migration plan: Phase-2 file ownership

Rule: each file has exactly one owner. Shared files are edited only by their owner; others send a request or wait. A new file is owned by the agent that creates it. Phase-2a lands first (V1 and S1), then page agents work in parallel.

| Agent | Owns (may edit or create) | Reads only |
|---|---|---|
| **V1 visual system** | `web/src/tokens.css`, `fonts.css`, `styles.css` (base, buttons, typography, utilities only; page-specific rules move to the page agent's css), `a11y-extra.css`, `components/ds.tsx`, `icons.tsx`, `public/fonts/*` (add Noto Sans Devanagari and Plex Sans subsets, OFL texts), `web/test/contrast.test.ts`, `docs/DESIGN-SYSTEM.md` (rewrite from this file) | everything else |
| **S1 shell and navigation** | `App.tsx` (route table, shell), `main.tsx`, `paths.ts`, `ui.tsx` (TopBar, Toast, NightBanner, Stepper stay), new `components/shell/*` (SideNav, BottomNav, NightStrip, PageHeader, RoleGate), new `shell.css`, `routes/Home.tsx` (Start), `routes/Onboarding.tsx`, `components/InstallHint.tsx`, `components/AppStatus.tsx`, `components/ErrorFallback.tsx` | `ds.tsx` |
| **D1 dashboard** | new `routes/Dashboard.tsx`, `components/dashboard/*`, `dashboard.css`, new `lib/attention.ts`; moves `OutcomeTiles`, `NightStrip` (data strip), `GapTable`, `DataQualityStrip`, `ShareStatus` out of `components/BoardPanels.tsx` into `components/dashboard/`; deletes `BoardPanels.tsx` and `board-extra.css` last; `components/AlertBanner.tsx`, `AlertCentre.tsx` (alerts move to dashboard) | `lib/board.ts`, `lib/board-next.ts`, `core/src/rank.ts`, `data.ts` |
| **P1 needs, runs, stock, map** | `routes/Board.tsx` (retired into `routes/Needs.tsx`, new), `routes/Volunteer.tsx` (to `routes/Runs.tsx`), `routes/Point.tsx` (to `routes/Stock.tsx`), `routes/BoardMap.tsx` (to `routes/MapPage.tsx`), `components/RunFlow.tsx`, `NavigateButton.tsx`, `Sightings.tsx`, `ShelterStepper.tsx`(shared with caretaker: P1 owns), new `components/needs/*` (copy `BoardFilters`, `NextBest`, `StockCells` from BoardPanels, never edit BoardPanels), `volunteer2.css`, `lib/board-next.ts`, `lib/board.ts` | `ds.tsx` |
| **P2 districts, shelters, directory** | new `routes/Districts.tsx`, `Shelters.tsx`, `Directory.tsx`, `components/directory/*`, `components/districts/*`, `data.ts` (R4 district data wiring), `data/directory*.json`, `components/ShelterPicker.tsx`, `NearbyHelp.tsx`, `GoonjList.tsx`, `shelterLogic.ts`, `lib/clusters.ts`, `lib/feeds.ts`, `shelter2.css` | `ds.tsx` |
| **P3 reports, print, help, caretaker** | `routes/Report.tsx` (to `Reports.tsx`), `Token.tsx`, `SlipPage.tsx`, `Replay.tsx`, `Help.tsx`, `Shelter.tsx` (caretaker flow, restyle only), `print/*`, `slip.css`, `help.css`, `listen.css`, `signin.css`, `components/FieldCards.tsx`, `EmergencySheet.tsx`, `SosBuilder.tsx`, `DonatePanel.tsx`, `ListenButton.tsx`, `GoonjList` is P2's | `ds.tsx` |
| **L1 language** | `i18n.tsx`, `i18n-context.ts`, `lib/langPolicy.ts`, `lib/pwaText.ts`, existing `i18n/*.json` (key clean-up); page agents add only new files `i18n/<page>.hi.json` and `.en.json` and register them in `i18n.tsx` through a one-line request to L1 | |

Sequence and collision control:

1. **2a (first, parallel, disjoint files):** V1 (tokens, fonts, ds) and S1 (shell, routes table with placeholder pages that render a heading and a TODO).
2. **2b (parallel, after 2a merges):** D1, P1, P2, P3, L1. Each plugs into the S1 route table through one line in `App.tsx`, owned by S1; page agents hand S1 the import line, they do not edit `App.tsx`.
3. **Shared hot files** and how to avoid collisions: `App.tsx` (S1 only), `styles.css` (V1 only; page css in the page's own file), `BoardPanels.tsx` (D1 deletes at the end; P1 copies, never edits), `ui.tsx` (S1 only), `i18n.tsx` (L1 only), `ds.tsx` (V1 only; page agents ask V1 for a new primitive or build a local component in their own folder).
4. **2c:** E2E and accessibility re-audit, Hindi review, docs; update `web/PRODUCT.md` (font line: system fonts only for Devanagari no longer holds; the first load budget of 200 KB JS gzip is unaffected, fonts are +8 KB).
5. **Gates for every agent:** `cd web && npx vitest run`, `npx tsc -p web/tsconfig.json --noEmit`, `npm run build -w web`, plus a screenshot at 375 and 1280 in Hindi and English, day and night, before reporting.

## 12. Acceptance checklist for reviewers

- No bordered box is used where a ledger row works; at most three bordered or filled containers per screen.
- One filled button per screen. One radius (4 px) except the sheet top corners (8 px) and the map.
- Four sizes or fewer per screen, all from the scale; two weights; Hindi line height 1.65.
- English mode shows no Hindi except the language toggle and the safety pair; Hindi mode shows no English except proper nouns, units like °C and the safety pair.
- Every status shows word, icon and spine; grayscale screenshot still readable.
- Contrast: night text at least 7:1, day text at least 4.5:1, borders that matter at least 3:1 (test reads `tokens.css`).
- Page weight: fonts total at most 95 KB; no layout shift when fonts swap.
- Keyboard: skip link, visible 3 px focus, no focus hidden behind sticky bars.

## Files delivered

- `docs/DESIGN-V3.md` (this file)
- `docs/design-v3/mock-dashboard.html` and `docs/design-v3/mock-board.html` (static, open directly)
- `docs/design-v3/v3.css` (the proposed tokens and shell the mocks use; a starting point for V1, not production CSS)
- `docs/design-v3/type-test.html` (nine Hindi plus English pairings side by side)
- `docs/design-v3/fonts/final/` (the four chosen subsets plus Plex Mono) and `docs/design-v3/fonts/candidates/` (comparison only; delete after review to save 1.6 MB)
