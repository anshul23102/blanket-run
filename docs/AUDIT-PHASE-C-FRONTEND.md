# Phase C frontend audit: speed, map, usability, robustness (2026-12-20)

Scope: `web/`. Nothing committed, pushed or deployed; no AWS or Telegram calls. Measurements are headless Chromium on a laptop (CPU throttled 4x and Slow 4G via CDP for the "throttled" rows): indicative only, not field data. Screenshots are under the session scratchpad (`.../scratchpad/shots`), none in the repo.

Gates at the end: `tsc --noEmit` clean; root `npx vitest run` 87 files passed, 1 skipped, 1,262 tests passed (7 new, `web/test/phase-c-robustness.test.ts`); `npm run build -w web` ok; full Playwright suite 92 passed, 38 skipped (the skips are by design in the specs), `web/e2e/results.json` is untracked so nothing to restore.

## 1. Performance

| Measure (375 px, 4x CPU, Slow 4G) | Before | After |
|---|---|---|
| Start `#/`: entry JS, live (API configured, no demo) | 523 KB raw, 142 KB gzip | 405 KB raw, 126 KB gzip |
| Start `#/`: LCP / CLS | 2.0 s / 0.101 | 1.9 s / 0.000 (demo build, same network) |
| Needs: CLS | 0.132 | 0.002 |
| Dashboard: CLS | 0.129 | 0.027 |
| Runs: CLS | 0.164 | 0.063 |
| TBT (all routes, throttled) | 0 to 29 ms | unchanged (map 29 ms) |
| Unthrottled LCP, all routes | 204 to 348 ms | 204 to 344 ms |

Route first-load JS after (demo build, raw / gzip KB, includes the entry): Start 526/144, Dashboard 589/163, Needs 582/161, Map 735/206, Shelters 612/171, Directory 650/179, Runs 626/176. CSS 74 to 95 KB raw (16 to 24 gzip). Fonts 91 KB total for the Hindi first view.

Findings and changes:
- Entry chunk composition (sourcemap build): react-dom 201 KB, own code about 106 KB, the shelter data and the whole in-browser demo backend (`mock.ts`) were also inside it, even for a visitor who never taps "Try the demo". **Fixed**: `api.ts` now loads `mock.ts` on demand (`loadMock()`, `peekMock()`); `Home.tsx` and `useStock.ts` use them. In the demo build nothing changes (the demo backend is needed at once); in the live build the Start page no longer downloads it.
- CLS: the Night Strip placeholder was 44 px and the loaded strip is 74 to 131 px (language and width dependent), so everything under it jumped. **Fixed**: placeholder heights now match the measured loaded heights at 320 to 1280 px in both languages (`shell.css`). Needs page: the "updated at" line appeared with the data and pushed the filters down 35 px. **Fixed**: the line is always rendered (blank until the first answer). Remaining: Dashboard 0.027 and Runs 0.063 (a section below the fold settles after data); not fixed, below 0.1. When the night request fails the strip is removed by design, which is also a shift (seen at 0.16 in a build pointed at a dead host).
- Route splitting: every page is already a lazy chunk; Leaflet (157 KB, 46 KB gzip) is only in the Map chunk. No change needed.
- Fonts: Devanagari 400 and 700 are preloaded, all four faces use `font-display: swap`, self-hosted, precached. English-only first visits fetch Plex on demand (7.7 KB each); not worth a preload that Hindi users would pay for.
- Live polling (`live.ts`): 20 s with +-25 % jitter, pauses while the tab is hidden, exponential backoff to 120 s, 0 to 5 s spread after reconnect, unsubscribes on unmount, results dropped after unmount. Already right; no change. (It does not abort the in-flight request on unmount; the result is ignored. Acceptable.)
- Big lists: Needs, Shelters and the Map list are already paginated at 40 rows, Directory has 48 entries, so DOM stays small and virtualising was not needed. Ranking cost with 2,000 needs (Node, bench not kept): `rankNeeds` 1.1 ms, `tabCounts` 4.3 ms, about 12 ms per data refresh for the seven passes in Needs.tsx (about 50 ms at 4x slower). Fine.
- Not done: brotli/gzip is the host's job (Amplify); the numbers above compute gzip locally.

## 2. Map (`#/map`)

Baseline with 183 located shelters, 6 collection points, 11 street spots (194 SVG paths, 6 DOM markers): at 4x CPU, pan plus 6 zoom steps gave p50 16.6 ms, p95 18.3 ms, max 31 ms, 0 frames over 50 ms; 5 route round trips left one `.leaflet-container` and the DOM node count flat (1417 to 1420), so `map.remove` on unmount works. Rendering was therefore not janky and was **not changed**: a canvas renderer would drop the CSS blur that hides the exact position of women-and-children spots (`.mp-blur`), which is a privacy feature.

Fixed or added (`MapCanvas.tsx`, `MapPage.tsx`, `map.css`, `map.*.json`):
- Phones: one finger now scrolls the page, two fingers move and zoom the map (a 380 px map used to trap the scroll). A one-finger drag shows a 2.5 s hint. Verified with synthetic touch events (dragging off, on for two touches, off at touchend); real-finger behaviour is unverified.
- Mouse: wheel zoom is off until the map is clicked and off again when the pointer leaves (verified).
- Tiles: `crossOrigin="anonymous"` on the tile layer. Before, tiles were opaque cross-origin images, which the service worker's CacheFirst rule does not store, so the "7 days, 300 tiles" cache never filled. With CORS responses seen tiles can load offline (the attribute is verified; the actual offline cache hit is unverified, I made no real OSM requests).
- Offline: after three failed tiles with none loaded a plate says the pictures could not load and the list has every place (both languages, `m.tiles_failed`); the markers and the list keep working (verified with tiles blocked).
- Choosing a pin on a phone scrolls the details panel (under the map) into view.
- `ResizeObserver` calls `invalidateSize` when the map block changes size without a window resize.
- Already fine: keyboard flow (markers out of the Tab order, list rows open the tooltip), 44 px zoom buttons, focus ring, tooltip on list focus.

## 3. Usability pass

Crawl: 13 routes x (375, 320, 1280 px) x (Hindi, English) x (day, night) in demo mode, 5 combinations at 320. Checks: horizontal overflow, text under 14 px, interactive targets under 44 px, missing h1, page errors, demo label, every `#/` link target. Result: no horizontal scroll, no text under 14 px, no page errors, demo/simulated label present on every route except Start and More (neither shows data), 0 dead `#/` links (unknown paths fall back to Start by design). I looked at 6 screenshots (Needs, Map and Shelter, Hindi night phone and English day desktop): no clipped Devanagari, strip and Demo tag visible.

Fixed: segment tabs ("A to Z" 42 px, "नाम से" 37 px wide) and small buttons ("Refresh" 40 px) were under 44 px wide: `.tab` and `.btn-sm` now have `min-width: 44px` (`styles.css`). The Directory "show unverified" checkbox reported 24 px but sits in a 48 px label, so it is fine.

Not changed, for your call: DESIGN rule "no left-edge accent borders" is broken by existing CSS: `.mp-panel`, `.nd-detail-empty`, `.nd-empty-state`, a needs note, `.rn-leg`, `.sit-*` (help) use `border-inline-start: 6px solid`, and the side-nav active item has a 6 px left bar (`shell.css`). I added none. Removing them changes the look across pages, so I left it.

## 4. Robustness

- **Route error boundary**: the boundary around each page already existed and keeps 112 and 14461, but once it tripped it stayed tripped for every later route until reload. **Fixed**: `Crash` takes `resetKey` (the hash path), so moving to another page recovers. Also added an outermost `Crash` in `main.tsx` so an exception in the shell itself (nav, header) shows the helplines instead of a blank page.
- **Corrupted or blocked storage**: `lib/storage-guard.ts`, imported first in `main.tsx`: if localStorage throws or cannot be written it is replaced by an in-memory store for the visit (about 15 call sites read it unguarded, for example `isDemo()` and the language provider); corrupted values (bad JSON, wrong shape, an unknown `br-lang`, `br-theme` or `br-role`) are removed key by key. Auth tokens are left to `auth.ts`.
- **Lazy chunk failure after a deploy**: `lib/lazy-retry.ts` wraps every page import: retry once after 0.8 s, then one automatic reload (flag in sessionStorage), then the error screen with its reload button. No reload loop (tested).
- **Old service worker**: `sw-extra.js` (Phase A) deletes `br-api-reads` on activate; the build precaches 86 entries, old precaches are cleaned (`cleanupOutdatedCaches`), `skipWaiting` and `clientsClaim` are on. Not exercised end to end (needs two real deployments).
- **Offline start**: the e2e offline specs pass; the app shell, pages and data are precached. Not tested here with a real installed service worker (tests ran with workers blocked for clean numbers; the e2e suite uses the dev server).

## Files changed

`web/src/api.ts`, `routes/Home.tsx`, `components/stock/useStock.ts` (lazy demo backend); `routes/Needs.tsx`, `shell.css` (CLS); `components/map/MapCanvas.tsx`, `routes/MapPage.tsx`, `map.css`, `i18n/map.en.json`, `i18n/map.hi.json` (map); `styles.css` (tap targets); `components/ErrorFallback.tsx`, `App.tsx`, `main.tsx`, new `lib/lazy-retry.ts`, `lib/storage-guard.ts`, `test/phase-c-robustness.test.ts` (robustness).

## Not verified

Real touch devices and real OSM tiles; the service-worker upgrade path; field LCP and INP (headless numbers only); screen-reader behaviour of the new map messages (`role="status"`); a contrast check of the two new overlay plates beyond the shared tokens.
