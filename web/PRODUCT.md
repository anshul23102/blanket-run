# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the brief (DESIGN.md, the implementation plan, research/01 and research/07) by a build subagent that had no way to ask the user. Every fact below is sourced from those files; nothing here was confirmed in an interview.

## Platform

web

## Stack

delegated: Vite + React + TypeScript PWA (vite-plugin-pwa), react-leaflet + OpenStreetMap only on the coordinator map route, a tiny in-house i18n. Chosen by the implementation plan (Task 7).

## Users

- **Coordinator** (e.g. a small Delhi NGO's volunteer lead) on a laptop at 9 PM on a cold-wave night: 40 volunteers on WhatsApp, about 300 blankets in three places, 12 shelters calling. Needs density and an overview, problems first.
- **Night volunteer**: a student on a cheap phone, outdoors in the cold, often gloved, moving between a collection point and a shelter. Claims a run, picks up, delivers.
- **Shelter caretaker (रैन बसेरा केयरटेकर)**: often older, low-to-medium literacy, Hindi first, indoors under tube lights. Posts tonight's need in one tap and confirms delivery.
- **Collection point** (gurudwara, temple, NGO office, college): logs stock (Stock page).
- **Homeless person**: never a user of the app. Reached through an anonymous printed token card and posters, and a helper who files "request for someone else".

## Product Purpose

Blanket Run is the supply layer that moves the right winter item (blanket, ground sheet, adult/child jacket, socks, cap) from collection points to Delhi shelters on the coldest nights. Success: need → claim → pickup → delivery → shelter confirms, live, with no double-claims, no negative stock and mid-route redirects.

## Positioning

Code, not an AI, decides priority, using IMD cold-wave rules plus wet-night, unmet-need and women/children/elderly flags. Claims are enforced by the database. It plugs into the city's existing system (DUSIB 14461 control room, 112) instead of copying it.

## Operating Context

Delhi winter nights, 2–6 °C, fog, after-rain wet bedding, patchy 2G/3G. Real data: 383 DUSIB locations (20,900 beds on paper; 183 with coordinates); 6 demo collection points; IMD Safdarjung 2.9 °C on 15 Jan 2026. Angithi (coal brazier) CO deaths recur every winter.

## Capabilities and Constraints

- Item types exactly: blanket, ground_sheet, jacket_adult, jacket_child, socks, cap. Claim hold 45 minutes.
- Hand-off numbers: DUSIB 14461, control room 011-23378789, emergency 112, Delhi ambulance service 102.
- Store counts only: never names, phones, photos, Aadhaar or individual locations of homeless people.
- Every simulated piece is labelled "Simulated" / "Demo data".
- Works offline first (IndexedDB outbox), first load ≤ 200 KB JS gzip (entry chunk 142.8 kB gzip on 20 Dec 2026; the map, directory, dashboard and other pages are separate chunks); fonts are self-hosted (Noto Sans Devanagari 400/700, IBM Plex Sans 400/700, Plex Mono 700 numerals, SIL OFL, 93 KB woff2 in total, precached by the service worker) so Hindi renders offline with no CDN.

## Evidence on Hand

`data/shelters.json` (383 real DUSIB locations, saved 19 Dec 2026), `data/collection-points.json` (6 demo points, labelled). No testimonials, partners or usage numbers exist; none may be invented.

## Product Principles

1. Nobody being helped needs a phone, internet, reading or ID.
2. One language per screen: the one the person chose. Hindi mode is Hindi (proper nouns, units like °C and acronyms such as DUSIB stay Latin), English mode is English. Safety-critical items (helplines, emergency "what to say" scripts, fire and CO warnings, hypothermia check) show both, Hindi first, because many users read little English. Voice and pictures first. See docs/LANGUAGE-POLICY.md.
3. The cold decides priority; the interface shows why.
4. Nothing breaks if you tap: offline saves, undo, one confirmation only for actions that hurt someone else.
5. Safety and a human to call are always one tap away.

## Accessibility & Inclusion

Low-literacy and first-time smartphone users: icon + a word in the chosen language on every control (both languages only for the safety pair); + / − steppers, never keyboards; targets ≥ 48 px, primary buttons ≥ 56 px for gloved hands; status never by colour alone; WCAG 2.2 AA, 7:1 in the volunteer night theme; `lang="hi"` / `lang="en"` on mixed text; Latin digits; reduced motion respected.
