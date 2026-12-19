# E2E report (F1), 19 Dec 2026

Specs: `web/e2e/` (`demo.spec.ts`, `keyboard-offline.spec.ts`, `quality.spec.ts`, `helpers.ts`, `playwright.config.ts`).
Run: start `npx vite --port 5180 --strictPort --bypass-lock` in `web/` (the config also starts it if absent), then
`cd web && npx playwright test -c e2e/playwright.config.ts`.
Projects: `phone-375` (375x812, touch) and `laptop-1200` (1200x800). The 320 px suite sets its own viewport and runs once.

Environment note: `@playwright/test` 1.66.1 was added as a web devDependency (npm hoisted it to the root `node_modules`). It asks for
`chromium_headless_shell-1260`, which is not cached, so no browser was downloaded. `playwright.config.ts` falls back to the cached
`chromium_headless_shell-1234` (override with `PW_CHROME`). Note this if the machine ever loses that cache: `npx playwright install chromium`
would then need a download.

## Result (final two full runs, identical): 54 passed, 2 failed (same defect, both viewports), 20 skipped (duplicate 320 px runs)

| Area | Phone 375 | Laptop 1200 |
|---|---|---|
| Open, Try the demo, board loads (Demo label shown) | pass | pass |
| Volunteer: take run, picked up, delivered | pass | pass |
| Shelter: pick shelter, ask items, send, confirm, countdown, "reached us" | pass | pass |
| Help and Nearby: tel:112 and tel:14461 present, area picker changes list | pass | pass |
| Language switch keeps route, selected area, scroll, shelter entry | pass | pass |
| Alert bell opens, Escape closes, focus returns to bell, keyboard open | pass | pass |
| Keyboard-only pass on board (first stop skip link, rings, no trap, wraps) | FAIL D1 | FAIL D1 |
| Offline (context.setOffline): banner shown, take/pick up, help, shelter send queued | pass | pass |
| First load of 10 routes: zero console errors/warnings, zero failed requests, zero HTTP >= 400 | pass | pass |
| 320 px, Hindi and English, 10 routes: no horizontal overflow, no clipped text | pass | n/a |

## Defects (ranked)

### D1. Board map circles are 28 unnamed keyboard stops (Medium, still present in the final run)
- Route: `#/board`, demo data, both viewports.
- Steps: load board, press Tab repeatedly from the top.
- Expected: the map costs a handful of stops at most (or none); each stop has an accessible name.
- Actual: after the district filter buttons, Tab lands on 28 consecutive SVG `path` circle markers (`aria-describedby` set by the Tooltip, no name, no role) before leaving the map. Screen-reader users hear nothing useful; keyboard users must press Tab 28 times to pass the map.
- Note: `BoardMap.tsx` now has `interactive={false}` on the circle markers, but the paths are still focusable in the dev build I tested. Possibly the Tooltip binding (`aria-describedby`) or Leaflet re-adding tabindex.
- Owner: `web/src/routes/BoardMap.tsx` (add `tabindex="-1"`/`aria-hidden` to the map container's SVG layer, or give the map `role="img"` with a label and move the data to the table that already exists below it).
- Test: `keyboard-offline.spec.ts` (soft assertion on map stops <= 8).

### D2. Close button on the volunteer toast is 40 px wide (Low)
- Route `#/volunteer` after taking a run: "बंद करें / Close" measures 40x48, under the 44 px minimum width. Owner: `web/src/ui.tsx` (toast close) or `styles.css`.
- All other interactive elements on volunteer, shelter, help, point and home measured at 44 px or more at 375 and 1200.

### D3. Bilingual accessible names run together (Low, screen readers)
- Several controls have names like "देखेंShow me", "सब ठीकAll good2", "कमीShort by▼" (Hindi and English concatenated with no separator, sometimes a trailing count or arrow glyph). Also `a` links such as "14461DUSIB रैन बसेरा हेल्पलाइनDUSIB helpline for s...". Screen readers read them as one run-on word.
- Owner: `web/src/i18n.tsx` `Bi` component and `components/BoardPanels.tsx`: add a space or `aria-label` with `lang`-tagged parts.

### D4. Home and Board tab order puts the 14461 pill before the alert bell on laptop, and the focus order differs between 375 and 1200 (Info)
- Laptop: Home, English, Night mode, 14461 pill, Night report (print), Alert bell, Help. Phone: Home, 14461 call link, Alert bell, Help, English, Night mode. Both reach everything with visible rings; flagged only because order differs from visual order on laptop (language and theme sit left of the helpline pill). Owner: `web/src/App.tsx` / `ui.tsx` header.

### Observations that are not defects
- The ITERATION-4 header problem (14461 pill wrapping and duplicated "14461" at about 1200 px) is fixed: at 1200 px the pill is 142x52 and the second "call 14461" link is hidden; at 375 only the call link shows.
- Shelter flow now has a pick-shelter step, a "Yes, send" confirm and a Sending countdown with Cancel (a few seconds); the specs wait for it. No defect, but allow about 6 s for the demo path.
- While a run is taken, the other "Take this run" buttons are correctly disabled with an explanation in a status region.
- `<html lang>` follows the language switch (hi/en).
- Offline is tested under `vite dev` after warming the routes online (no service worker in dev), so this proves in-app offline behaviour, not the PWA cache. Verify the production build separately.
- Some other tests are sensitive to copy: they match English labels ("Take this run", "Blanket +5", "Yes, send", "Open alerts").

## What changed between runs (other agents were editing)
- First attempt: Vite error overlay, `BoardPanels.tsx` imported `../board-extra.css` before the file existed (about 3 minutes); all board tests failed until it landed.
- Mid-session, the shelter route gained the shelter picker, the confirm step and the Sending countdown (specs updated).
- `BoardMap.tsx` gained `interactive={false}` on circle markers during the session; D1 persisted afterwards.
- Run 1 (after those changes) and run 2 (at the end, with `App.tsx`, `Board.tsx`, `BoardPanels.tsx`, `EmergencySheet.tsx`, slip files and i18n files modified in between) gave identical results: 54 pass, only D1 failing.

## Method notes
- The 320 px check flags page-level horizontal overflow, elements outside the viewport, and `overflow:hidden`/ellipsis text that is cut off, skipping `.sr-only`, SVG/map and intentionally line-clamped text with a Show more control.
- An early false alarm (scroll jumping on language switch) was Playwright auto-scrolling to the button; the spec now clicks via the DOM and confirms scroll is preserved.
