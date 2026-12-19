# 13. Nearby-help data layer (hospitals, police, free food, shelters)

Status: built 19 Dec 2026. Offline, pure functions over static JSON, so it works in the volunteer's browser
with no network call and no key. Straight-line distance, not road distance: the UI should say "about 2 km".

## What was fetched

One Overpass query per category (3 total), `POST https://overpass-api.de/api/interpreter`, User-Agent
`BlanketRunHackathon/1.0 (research prototype)`, 5 s pause between queries, one fallback instance only if the
main one fails. The first attempt got HTTP 502 ("at capacity") from both instances; the retry a minute later
succeeded on the main instance. OSM data timestamp: 2026-12-19 10:16-10:18 UTC. Raw responses are kept outside
the repo (scratch dir), only cleaned JSON is committed.

| File | Raw OSM objects | Kept | With Hindi name | With phone | With opening hours |
|---|---|---|---|---|---|
| `data/hospitals.json` | 899 | 845 | 17 | 17 | 18 |
| `data/police-stations.json` | 251 | 208 | 6 | 8 | 8 |
| `data/food-points.json` | 16 | 4 | 0 | 0 | 0 |

Dropped: no coordinates, no usable name, individual doctors' practices tagged as hospitals, commercial tiffin
services and non-food "Atal" matches (parks, schools).

Record shape: `{id:'osm-node-123', name, nameHi?, lat, lon, kind, emergency?, govt?, phone?, openingHours?, source}`.
Each file is `{ _meta, items }`; `_meta` holds the note, licence, bbox, fetch time and counts.

### Hospitals (845)
- `kind`: hospital 725, clinic 117 (names with dispensary / clinic / PHC / nursing home / Mohalla etc.), centre 2,
  blood_bank 1. The web agent should show `kind==='hospital'` first and treat `clinic` as non-emergency.
- `emergency` (whole file): true 34, false 11, **null 800** (tag absent = unknown, never "no"). Only 34 hospital-like objects in all of Delhi
  NCR are tagged as having emergency care, so "emergency only" returns a thin set. `nearestHospitals` ranks confirmed
  emergency=true first, then unknown; it never returns emergency=false when `emergencyOnly` is on.
- `govt` (whole file): true 15, false 51, null 779. OSM rarely tags operator type.
- Phones are kept **only** for hospitals tagged public or emergency=yes (17). Private-hospital numbers are
  business listings and were dropped. No number was invented; unknown is `null`.
- The bounding box also covers Gurugram, Noida, Faridabad and Ghaziabad fringes (about 320 of 845 points lie
  outside the inner Delhi box 28.55-28.88 / 76.84-77.30). That is useful for a volunteer near the border, but the
  list is not "Delhi only".

### Police stations (208)
- OSM covers a fraction of the real station list, and the objects are inconsistent ("Police Station Sadar",
  "Sadar Police Station"; some are chowkis or booths). Only 8 have a phone. Treat as "nearest police point", always
  show **112** (and 1091 women, 181 women helpline) beside it. Do not present a station's absence as "none nearby".

### Free food (4)
`amenity=food_sharing`, `social_facility=soup_kitchen|food_bank`, plus names matching Atal canteen / Jan Ahaar /
langar. Result: Atal Canteen, two langar halls, Baal Rasoi. **This is nearly empty and must be shown honestly as
"leads to confirm".** Opening hours: none verified; meal times change daily. Real Delhi coverage (Atal Jan Ahaar
canteens run by DUSIB/Delhi government, gurdwara langars, DUSIB night shelters serving food) is far larger than OSM
knows about.

### Shelters
Not from OSM. `data/shelters.json` (DUSIB) plus the DUSIB occupancy feed (`api/src/feeds/dusib-occupancy.ts`).
`nearestShelters` returns `freeBeds = capacity - latest night count`, `null` when either is unknown, floored at 0
when over capacity, plus the feed's `asOf`. It is an estimate: DUSIB counts are entered by hand, often late.

## Library API (`core/src/nearby.ts`, exported from `@br/core`)

```ts
nearest<T extends {lat:number;lon:number}>(from: LatLon, items: readonly T[], n = 3): (T & {km:number})[]
nearestHospitals<T extends {lat;lon;emergency?: boolean|null}>(from, hospitals, opts?: {emergencyOnly?: boolean /*true*/; n?: number /*3*/}): (T & {km})[]
nearestPolice<T extends LatLon>(from, stations, n = 3): (T & {km})[]
nearestShelters<T extends {lat;lon;id:string;capacity?:number|null}>(from, shelters, occupancy?: {byShelter: Record<nsCode, {capacity,dayCount,nightCount}|null>; asOf?: string|null} | byShelterMap | null, n = 3): (T & {km; freeBeds: number|null; asOf: string|null})[]
mapsLinks(p: LatLon, label?: string): { google: string; apple: string; geo: string }
```
`nearestShelters` keys occupancy by NS code ("001"); shelter id `S001` maps to it. `mapsLinks` takes `{lat, lon}`
and produces the same URL formats as `web/src/lib/nav.ts` (which takes `{lat, lng}`).
Performance: 400 items x 100 queries under 500 ms in the test; a single query is microseconds.

## Licence (ODbL)
Attribution text the app must show is in `data/OSM-ATTRIBUTION.md`: "Hospital, police and food-point locations
© OpenStreetMap contributors (ODbL). openstreetmap.org/copyright". Share-alike applies to any derived database we
publish. Overpass usage: one query per category, identified User-Agent, no hammering.

## What a real launch should replace OSM with
1. **Shelters and occupancy:** DUSIB's own list and daily report (already used); get a data-sharing agreement for
   an API rather than scraping.
2. **Police:** the official Delhi Police station and beat/PCR list with verified landlines and SHO contact policy
   (check delhipolice.gov.in; not fetched here). Cross-check with 112/ERSS.
3. **Hospitals:** the government facility registry (NHA Health Facility Registry / Delhi Health Dept list) with
   emergency/casualty and trauma capability flags, plus 102 (CATS ambulance) coordination. OSM's emergency tag is
   too sparse to trust on its own.
4. **Free food:** Atal Jan Ahaar canteen list from the Delhi government, gurdwara langar timings (confirmed by the
   gurdwara), NGO kitchens that opt in. Each with a "last confirmed by" date. Nothing here is a promise of a meal.
5. Any entry shown to someone in distress needs a human-verified "confirmed on" date, and a visible way to report
   a wrong or closed place.

## How to refresh
```
npx tsx scripts/fetch-osm.ts                         # 3 Overpass queries, ~20 s, raw saved to OS temp dir
npx tsx scripts/fetch-osm.ts --raw-dir <dir>         # choose where raw responses go
npx tsx scripts/fetch-osm.ts --from-raw --raw-dir <dir>   # re-clean saved responses, no network
```
If Overpass answers 502/504 wait a minute and retry; do not loop. Run at most weekly; this data barely moves.
