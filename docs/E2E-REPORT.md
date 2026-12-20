# E2E report, updated 20 Dec 2026

Specs: `web/e2e/` (`demo.spec.ts`, `keyboard-offline.spec.ts`, `quality.spec.ts`, `helpers.ts`, `playwright.config.ts`).
Run: start `npx vite --port 5180 --strictPort --bypass-lock` in `web/` (the config also starts it if absent), then
`cd web && npx playwright test -c e2e/playwright.config.ts`.
Projects: `phone-375` (375x812, touch) and `laptop-1200` (1200x800). The 320 px suite sets its own viewport and runs once.

Environment note: `@playwright/test` 1.66.1 was added as a web devDependency (npm hoisted it to the root `node_modules`). It asks for
`chromium_headless_shell-1260`, which is not cached, so no browser was downloaded. `playwright.config.ts` falls back to the cached
`chromium_headless_shell-1234` (override with `PW_CHROME`). Note this if the machine ever loses that cache: `npx playwright install chromium`
would then need a download.

## Result, 20 Dec 2026 (full run after the "Raat Patti" redesign): 92 passed, 38 skipped, 0 failed

Command: `cd web && npx playwright test -c e2e/playwright.config.ts` (130 test cases: 65 per project). Run time about 1.9 minutes.

**Why 38 are skipped.** The 320 px suite (`quality.spec.ts`, "320px: nothing clipped") sets its own 320 px viewport, so one project is enough. It is skipped on the `laptop-1200` project by a `test.skip` on viewport width: 19 routes x 2 languages (Hindi, English) = 38 skipped. The same 38 cases run and pass on `phone-375`. Nothing else is skipped.

| Area | Cases | Result |
|---|---|---|
| Open, Try the demo, Dashboard loads (Demo label shown) | 1 per project | pass on both |
| Volunteer: take run, picked up, delivered (via `#/volunteer`, which redirects to Runs) | 1 per project | pass on both |
| Shelter: pick shelter, ask items, send, confirm, countdown, "reached us" | 1 per project | pass on both |
| Help: 112 and 14461 first, the landmark goes into the scripts, one section open at a time, link to the Directory | 1 per project | pass on both |
| Language switch keeps route, typed landmark and scroll | 1 per project | pass on both |
| Alert bell opens, Escape closes, focus returns to the bell | 1 per project | pass on both |
| Keyboard-only pass on the Dashboard (first stop is the skip link, focus ring visible, no trap, wraps) | 1 per project | pass on both |
| Offline (`context.setOffline`): banner shown, take and pick up, Help, shelter send queued | 1 per project | pass on both |
| First load of 19 routes (the new pages, the retired addresses that now redirect, and the caretaker, Help and print pages): zero console errors or warnings, zero failed requests, zero HTTP 400 or above | 19 per project | pass on both (38) |
| 320 px, Hindi and English, 19 routes: no horizontal overflow, no clipped text | 38 | pass on `phone-375`; 38 skipped on `laptop-1200` |

The 19 routes in `quality.spec.ts` are: Start, `dashboard`, `needs`, `runs`, `stock`, `map`, `districts`, `directory`, `reports`, `more`, the retired `board`, `volunteer`, `point` and `report` (which redirect), and `shelter`, `help`, `token`, `replay`, `onboarding`. `shelters` and `slip` are not in the list.

**What this does not show.** The specs run against the Vite dev server in demo mode with mock data, so they prove in-app behaviour, not the deployed AWS API, the installed-app (service worker) cache, notifications on a real phone, or any screen reader. A run does not check that a page looks right, only that it loads cleanly, does not overflow at 320 px, and that the listed flows work. The newer pages (Needs, Stock, Map, Districts, Directory, Reports) are covered by the first-load and 320 px checks only; their interactions are covered by the web unit tests (`cd web && npx vitest run`: 590 tests in 37 files on 20 Dec 2026), not by browser flows.

## Earlier result (19 Dec 2026, old Board screens): 54 passed, 2 failed, 20 skipped

That run was on the screens that were later retired. It had one defect, seen on both viewports. D1: the old Board map put 28 unnamed SVG circle markers into the keyboard order. D2 to D4 were low-severity items on the old Volunteer toast, bilingual accessible names and header tab order. The Board and its map no longer exist, and D1 to D4 have **not** been re-checked on the new pages. The current keyboard test passes on the Dashboard only; the Map page's keyboard order was not tested separately. See [A11Y-AUDIT.md](A11Y-AUDIT.md).

## Observations that are not defects
- Shelter flow now has a pick-shelter step, a "Yes, send" confirm and a Sending countdown with Cancel (a few seconds); the specs wait for it. No defect, but allow about 6 s for the demo path.
- While a run is taken, the other "Take this run" buttons are correctly disabled with an explanation in a status region.
- `<html lang>` follows the language switch (hi/en).
- Offline is tested under `vite dev` after warming the routes online (no service worker in dev), so this proves in-app offline behaviour, not the PWA cache. Verify the production build separately.
- Some other tests are sensitive to copy: they match English labels ("Take this run", "Blanket +5", "Yes, send", "Open alerts").

## Method notes
- The 320 px check flags page-level horizontal overflow, elements outside the viewport, and `overflow:hidden`/ellipsis text that is cut off, skipping `.sr-only`, SVG/map and intentionally line-clamped text with a Show more control.
- An early false alarm (scroll jumping on language switch) was Playwright auto-scrolling to the button; the spec now clicks via the DOM and confirms scroll is preserved.
