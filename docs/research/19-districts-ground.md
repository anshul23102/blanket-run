# 19 - Delhi districts and ground reality, district by district

Research date: 20 Dec 2026. Agent R4. Companion data: `data/districts.draft.json`. Builds on `01`, `11`, `13` and does not repeat them. Tags: **[verified]** = read at the source today; **[inference]** = my reading; **[unverified]** = not found at a source. Areas and landmarks only, no individuals, no exact sleeping spots. Anything about women, children or families is marked **blur** (show at district or ward level, never as a pin).

---

## 1. The official district list has changed: 13, not 11

**Finding [verified].** Delhi moved from 11 to **13 revenue districts on 1 January 2026**. The Cabinet approved it on 11 Dec 2025. The old Shahdara district was dissolved. Three new districts were added: **Old Delhi, Central North Delhi, Outer North Delhi**. The new districts are co-terminus with the 12 MCD zones, NDMC and the Delhi Cantonment Board; sub-divisions rose from 33 to 39 (Wikipedia's own table sums to 37, so treat "39" as unverified).
Sources: [India TV, 11 Dec 2025](https://www.indiatvnews.com/delhi/delhi-cabinet-approves-reorganisation-of-11-districts-into-13-cm-rekha-gupta-latest-updates-2025-12-11-1021329), [Daily Jagran](https://www.thedailyjagran.com/delhi/delhi-govt-approves-reorganisation-now-national-capital-has-13-districts-check-new-names-and-subdivisions-10285499), [Wikipedia: List of districts of Delhi](https://en.wikipedia.org/wiki/List_of_districts_of_Delhi), [Oneindia](https://www.oneindia.com/new-delhi/delhi-government-reorganises-revenue-map-adds-three-new-districts-full-list-of-13-districts-7952470.html), [The Federal](https://thefederal.com/category/states/north/delhi/delhi-revenue-districts-reorganisation-13-from-2026-222834). The boundaries are also in OpenStreetMap as relations 21181211 to 21181223 (admin_level 5, with LGD district codes), pulled from Overpass today.

| # | District (EN) | Hindi (translation; OSM confirms only New Delhi) | SDM sub-divisions [verified, Daily Jagran] | Shelters in our data (see sec. 2) |
|---|---|---|---|---|
| 1 | Central | मध्य दिल्ली | Patel Nagar, Karol Bagh | 30 |
| 2 | Central North | मध्य-उत्तर दिल्ली | Shakur Basti, Shalimar Bagh, Model Town | 6 |
| 3 | East | पूर्वी दिल्ली | Gandhi Nagar, Vishwas Nagar, Patparganj | 33 |
| 4 | New Delhi | नई दिल्ली (OSM name:hi) | New Delhi, Delhi Cantonment | 91 |
| 5 | North | उत्तरी दिल्ली | Burari, Adarsh Nagar, Badli | 5 |
| 6 | North East | उत्तर-पूर्वी दिल्ली | Karawal Nagar, Gokalpuri, Yamuna Vihar, Shahdara | 24 |
| 7 | North West | उत्तर-पश्चिमी दिल्ली | Kirari, Nangloi Jat, Rohini | 32 |
| 8 | Old Delhi | पुरानी दिल्ली | Sadar Bazar, Chandni Chowk | 52 |
| 9 | Outer North | बाहरी उत्तरी दिल्ली | Mundka, Narela, Bawana | 2 |
| 10 | South | दक्षिणी दिल्ली | Chhatarpur, Malviya Nagar, Deoli, Mehrauli | 21 |
| 11 | South East | दक्षिण-पूर्वी दिल्ली | Jangpura, Kalkaji, Badarpur | 45 |
| 12 | South West | दक्षिण-पश्चिमी दिल्ली | Najafgarh, Matiala, Dwarka, Bijwasan | 13 |
| 13 | West | पश्चिमी दिल्ली | Vikaspuri, Janakpuri, Rajouri Garden | 20 |

Hindi names are my translations of the standard English pattern; have a native reader confirm before launch. Parent-to-child mapping of old districts is **not published** in the sources I read; I derived it from coordinates (below).

## 2. What our data uses (the gap the owner saw)

`data/shelters.json` has **383 records** (now the DUSIB live report set: 82 permanent, 98 porta cabin, 173 tent, 30 other; capacity sums to **20,900**). Every record carries a **legacy 11-district label**: Central, East, New Delhi, North, North East, North West, Shahdara, South, South East, South West, West (plus "Unknown" x2). So:

- **The app's filter is on the old scheme.** None of the three new districts (Old Delhi, Central North, Outer North) exists in the data, and Shahdara no longer exists officially. Spelling variants are consistent (no "N E" or "NorthEast" variants) but "Unknown" appears twice.
- **Legacy counts (383):** New Delhi 96, Central 82, South East 43, North West 35, East 29, North East 20, West 19, Shahdara 16, South 16, South West 15, North 10, Unknown 2. No legacy district has zero.
- **Under the new 13: zero or near-zero** are Outer North (2 shelters with coordinates) and Central North (6). Both are real gaps or mapping artefacts: Narela, Bawana and Mundka have mandi-sleeper clusters in the HLRN list (sec. 3) but almost no DUSIB sites on the map. **[inference]**
- **Coordinates are the weak point.** Only 183 of 383 have lat/lon; **200 have none** (mostly tents; 80 of them under legacy New Delhi, i.e. the AIIMS, Safdarjung and RML tents). The map therefore under-shows exactly the busiest hospital belt (doc 11).

**How I re-assigned shelters.** I tested every shelter that has coordinates against the OSM district polygons (point in polygon, run today). Result for the 183 with coordinates:

| Legacy label | Falls in (new district: count) |
|---|---|
| Central (82, 62 with coords) | **Old Delhi 49**, Central 10, North 2, South East 1 |
| Shahdara (16) | North East 6, East 3, 7 without coordinates |
| New Delhi (96) | New Delhi 11, South 5, 80 without coordinates |
| North (10) | Central North 3, North 3, Old Delhi 3, Outer North 1 |
| North West (35) | North West 11, Central North 3, Outer North 1 |
| others | mostly same-name district; a few cross-border (e.g. South West to West 3) |

Reading: **the old "Central" label is mostly the new Old Delhi** (Jama Masjid, Kashmere Gate, Old Delhi station, Yamuna Pushta, Delhi Gate). The headline "Central has the most shelters" is now "Old Delhi has about 52 and the AIIMS belt (New Delhi) about 91 with the tents added". A handful of coordinate mismatches (a North East shelter landing in South West) point to typos in DUSIB's coordinates; flag them for review, do not trust them on the map.

`districts.draft.json` fields: `shelterCount` = shelters with coordinates plus no-coordinate shelters of the same legacy name (provisional, because legacy Central's 20 tents likely belong in Old Delhi); `shelterCountWithCoords` and `capacityWithCoords` are the hard numbers. Outer North 2 and Central North 6 are real minimums.

**Capacity is inconsistent across DUSIB sources**, so never show one "official" total: 197 shelters / 7,092 beds (Winter Action Plan 2025-26, via doc 01), 237 records / 15,938 beds (map page), 383 shelters / 20,900 beds (live report), and only about 6,300 to 6,800 people actually sleeping in shelters per night in mid-Dec (doc 11). Show "beds on paper" and "people last night" as two labelled numbers.

## 3. Ground reality by district

Counts below are HLRN's own **approximate** estimates (2024 winter plan, areas where tents were requested); they are one NGO's estimate, not a census. HLRN groups areas under its own 8 zone names, not the 13 districts, so the district assignment below is **[inference]** from OSM boundaries and local knowledge. Source for the area lists: [HLRN Winter Plan, Oct 2024](https://hlrn.org.in/documents/HLRN_Winter_Plan_Homelessness_October_2024.pdf) (read in full today). Source for the city-wide headcount: [SAM:BKS press note, 10 Sep 2024](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf).

**City-level facts [verified, press note].**
- 154,369 counted over five nights (27 to 31 Aug 2024, 10 pm to 5:30 am, more than 300 volunteers, 657 hotspots, 5 zones and 33 sub-zones); organisers say one person was missed for every one counted, so about 3 lakh. Another 5,108 were in DUSIB shelters.
- Counted in the rains and **excluded jhuggi/basti residents**; people who work until dawn in Old Delhi's trading centres could not be counted.
- Highest-count sites named: Chandni Chowk, Delhi Gate, Kamla Market, Azadpur Mandi, Yamuna Pushta, Ghazipur Paper Market, Ghazipur Mandi, Murga Mandi, Madipur, Keshavpur Mandi, near AIIMS and Safdarjung, Okhla Mandi. "Highest concentration in the Old City near markets and sources of employment."
- **No district-wise totals are published** in the press note; the full report was "to follow" (not found; **[unverified]**). So the app must not show a per-district headcount as a fact. Use the named-area estimates as "NGO estimate, 2024".
- HLRN notes at least 1,180 homeless deaths Nov 2023 to Mar 2024 and that experts estimate at least 65% of unidentified bodies are homeless people (HLRN winter plan, footnotes; secondary).

**Old Delhi (new).** Biggest ground-level concentration. Market and mandi sleepers: Chandni Chowk, Khari Baoli (100-110), Chawri Bazaar (100-110), Fatehpuri, Naya Bazar, Kacha Bagh (100-120), Bhagirath Palace (200-210), Fawara Chowk, Takiya Kale Khan, Kamla Market (200-205), G.B. Road, Ajmeri Gate, Delhi Gate, Kashmere Gate (100-110), Yamuna Pushta (400-450), Yamuna Bazaar (200-210), Qudsia Ghat, Monastery Market (140-150), Pul Mithai (150-155) [HLRN]. Jama Masjid/Urdu Park has women's and family shelters and an NHRC letter on "permanent residents" (doc 11, [Ommcom](https://ommcomnews.com/india-news/act-against-night-shelters-turning-into-permanent-homes-at-urdu-park-nhrc-tells-dusib-ceo/)). Hazards: Yamuna floodplain damp, TB (85 per 1,000 among 200 adults screened at Yamuna Pushta and Mansarovar Park, [PubMed](https://pubmed.ncbi.nlm.nih.gov/37562912/)), shelters demolished in 2023 (about 10 at Pushta, about 1,200 people, [Frontline](https://frontline.thehindu.com/society/delhi-election-2025-winter-homeless-shelters-overcrowding-basic-amenities-dusib-dda-demolitions-beautification/article69100222.ece)), fires outside Kashmere Gate shelter (doc 11). **Blur:** women and family spots (Urdu Park, Meena Bazaar side).

**New Delhi.** The hospital belt: AIIMS (over 500 families and single men, HLRN; 24 shelters with 49 tents per a DUSIB official, [TOI](https://timesofindia.indiatimes.com/city/delhi/cruel-winter-when-subways-become-night-shelters-and-rickshaws-and-roadsides-turn-into-makeshift-bedrooms-on-cold-delhi-nights/articleshow/136752832.cms)), Safdarjung Hospital and trauma centre (32 shelters), RML and Lady Hardinge (70-80), Connaught Place Hanuman Mandir (40-50), Gole Market, Basant Lane (100-110), Janpath, Rakab Ganj gurdwara. On 16 Dec 2026 hospital tents ran at 110-150%, the subway at Safdarjung held 224 people on capacity 0 (doc 11). Vulnerable: patients and attendants (some for years), elderly, disabled, women with children. Delhi HC ordered the subways taken over on 14 Jan (doc 11). **Blur:** the women-and-children spot near CP (our demo cluster K11).

**Central.** Karol Bagh (Hanuman Mandir, Gaffar Market 60-70, Liberty Cinema 100 families, Mukherjee Market), Rajendra Nagar and Sir Ganga Ram Hospital, Pusa Road, Jhandewalan metro, Panchkuian Road, Paharganj 6 Tooti Chowk [HLRN; districts inferred]. The Paharganj side of New Delhi station is probably Central, not New Delhi (my test point fell in Central) **[inference]**. Rickshaw pullers and daily-wage single men dominate; bodies found near the station (doc 01).

**Central North (new).** Shakur Basti, Shalimar Bagh, Model Town sub-divisions. HLRN names Model Town (60-65, families), Majnu Ka Tila, Timarpur, Wazirpur (35-40), Azadpur side [district assignment unclear]. DUSIB map shows only 6 shelters. **[inference]** under-served; needs a ground check.

**North.** **Azadpur Mandi, "over 800" single men, is the largest single entry in the HLRN list**, plus Azadpur (80-85), Roshanara, Sabzi Mandi, Kamla Nagar, Burari/Badli/Alipur edges. 5 DUSIB shelters only (about 830 beds on paper) **[verified from data]**. Mandi labour sleeps on open yards; fog and cold-wave nights bite hardest here.

**North East.** Seelampur, Seemapuri, New Seemapuri (50-55), Jhilmil, Gokalpuri (40-50), Karawal Nagar side, Shahdara, Shastri Park (70-80), Yamuna Vihar; GTB Hospital gate (over 100, HLRN Table Two). HLRN lists these among areas where tents had **not** been set up despite advocacy. Mostly single men, migrants, rickshaw pullers.

**East.** **Anand Vihar ISBT and station: over 500** (HLRN Table Two; women report harassment, [Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/)), Apsara Border (over 500), Ghazipur Paper Market (130 families), Ghazipur Mandi, Geeta Colony (60-70), Gandhi Nagar (70-80), Laxmi Nagar, Akshardham (70-80), Karkardooma, Jagatpuri (70-75 families). Seelampur/Jafrabad belt borders North East.

**South East.** Nizamuddin dargah, basti and flyover (over 120; bodies found here, doc 01), Sarai Kale Khan ISBT and flyover (33 families; shelters demolished 2023), Okhla Mandi (60-70), Kalkaji (60-65), Nehru Place, Badarpur (60-70 families), Sarita Vihar (40-45 families), Jamia Nagar metro [HLRN]. 45 shelters, best-covered region on paper.

**South.** Lajpat Nagar, Moolchand, INA, Sarojini Nagar, Saket (60-65), Malviya Nagar, Munirka, Barapullah (65-70), Masoodpur, Khanpur Red Light, Chhatarpur metro (40-50), Vasant Vihar flyover (50-60 families). 21 shelters (16 legacy "South" plus overlap from "New Delhi" labels). HLRN lists many South Delhi areas as lacking tents.

**South West.** **Palam flyover: over 500, families** (HLRN Table Two). Dwarka, Janakpuri C1, Dabri Mor, Jail Road (115-120), Pankha Road Kali Mandir (105-110 families), Najafgarh Anaj Mandi (100-110) and Dhauli Pyau (70-80) [districts inferred]. 13 shelters across a very large area (421 km2, Wikipedia), so distance to any shelter is the issue.

**West.** Raghubir Nagar (about 130 families; the SAM:BKS press note quotes a woman there), Uttam Nagar, Tilak Nagar, Kriti Nagar, Tagore Garden metro (50-60 families), Raja Garden, Punjabi Bagh and Moti Nagar flyovers [HLRN]. 20 shelters.

**North West.** Rohini (Sector 18, East and West metro, Rithala), Avantika Chowk (70-80), Madipur (60-65) and Keshavpur Mandi (60-70), Paschim Vihar, Mangolpuri, Sultanpuri, Peeragarhi, Nangloi [HLRN]. 32 shelters on paper.

**Outer North (new).** Narela Sabzi and Anaaj Mandi (about 100-110 each), Bawana JJ Colony (100-110) [HLRN, all single men]. Only 2 DUSIB shelters with coordinates. **Smallest data, likely biggest relative gap** **[inference]**.

### Cross-cutting vulnerabilities (with where they bite)
- **Mandi and market night workers (single men):** the bulk of HLRN's list; Azadpur, Old Delhi markets, Narela, Okhla, Ghazipur. Not counted by SAM:BKS when working until dawn.
- **Hospital attendants and patients:** AIIMS, Safdarjung, RML, GTB, LNJP, Ganga Ram (docs 01, 11).
- **Women, children, families:** Raghubir Nagar, Anand Vihar, Palam flyover, Ghazipur, Pankha Road, Urdu Park. **Blur all.** HLRN notes sleeping with no toilets nearby and in dark, unsafe corners (press note volunteer quote).
- **Elderly, disability:** hospital belt; DUSIB has one disabled-purpose shelter in our data (legacy Central).
- **Addiction and TB:** Yamuna Pushta TB study (85 per 1,000, 47% of cases drank alcohol); DUSIB has 4 drug-addict shelters, including Delhi Gate children's centre NS 001 (doc 11).
- **Rickshaw pullers and rag-pickers:** sleep in rickshaws or near work; people refuse to travel far (doc 01). Rag-picker concentrations by district are **[unverified]**; no sourced numbers found.
- **Winter hazards:** angithi/coal braziers killed 15 in Delhi in Jan 2024 ([IANS](https://ianslive.in/deadly-winters-traditional-braziers-claim-15-lives-in-delhi-in-january-so-far--20240130103905)); DUSIB bans electric heaters so people burn biomass (doc 11); wet bedding (hypothermia above 4 C if wet, [CDC](https://www.cdc.gov/winter-weather/media/pdf/avoid-spot-treat-frostbite.pdf)); cold waves and fog on open yards and flyovers; HLRN notes tents shrinking year on year.

### Where shelters are scarce versus where headcounts are highest
- **Highest named concentrations (HLRN/SAM:BKS):** Azadpur Mandi (North, over 800), Yamuna Pushta/Bazaar (Old Delhi, 600+ combined), Anand Vihar and Apsara Border (East, over 500 each), Palam flyover (South West, over 500), AIIMS (New Delhi, over 500), Old Delhi markets (several 100-200 each).
- **Scarce coverage on our data:** Outer North (2), North (5), Central North (6), South West (13) versus Old Delhi (52) and New Delhi (91 incl. tents). **[inference]** Mismatch is largest for North (Azadpur), Outer North (Narela/Bawana), South West (Palam, Jail Road) and East (Anand Vihar, Apsara Border).
- **Pressure is the opposite of spare capacity:** hospital belt and Yamuna tents over 100% while outer divisions run at 14-24% (doc 11).
- **DUSIB Winter Action Plan 2025-26 district-wise figures: not found** (the PDF returned an empty stub to my fetch; search results gave only city totals: about 250 pagoda tents, 120 locations about 2,500 people, GPS vans 10 pm to 4 am, per [ANI](https://aninews.in/news/national/general-news/delhi-govt-expands-night-shelters-on-cm-rekha-guptas-directions-amid-severe-cold20260115224803/) and [Ground Report](https://www.groundreport.in/latest/what-is-delhis-winter-plan-for-homeless-how-you-can-use-it/)). **[unverified]**. R2 should read the WAP PDF directly in a browser.

## 4. Recommendations for the map and dashboard

**Data fixes first**
1. Replace the 11-name list with the 13 in `districts.draft.json`; keep a `legacy` alias (Central to Old Delhi, Shahdara to North East/East) so old links and DUSIB's own labels still work. Derive district from coordinates (OSM polygons, pre-computed once and stored, not at runtime); fall back to the legacy label when no coordinates and badge it "district approximate".
2. 200 shelters lack coordinates. List them as "location not published" with the nearest landmark, do not hide them.

**Layers (toggle chips, default on in bold)**
1. **Shelters** (clustered; colour by free beds if reported, grey if stale or unknown). 2. **Street clusters** (blurred circle, size = approximate count band, never a pin). 3. **Hotspot areas** (from `hotspots[]`, label only). 4. **Hospitals/gates**. 5. Collection points and runs. 6. Rescue vans/food points. Draw the **13 district outlines** thin; shade by "coverage gap" (reported people per bed, or HLRN estimate minus beds) with a legend that says "NGO estimate".

**Zoom and labels**
- z10-11: 13 district names (Hindi/English by language), shelter count and a gap colour. z12-13: named hotspots (market, ISBT, hospital icons), shelter clusters. z14+: individual shelters with bed counts; sensitive items stay area-level at every zoom (snap to ward-sized circle, no label).
- Language policy: place names in Latin or Devanagari from OSM `name:hi` where present, else a short Hindi label from our data.

**Dashboard cards:** "Gap by district" bar (beds on paper vs people last night vs HLRN estimate, each with its source and age), "Tonight's pressure" (over-100% shelters), "No data" list (districts with fewer than 3 shelters with coordinates: Outer North, Central North, North), "Hospital belt" panel, hazard banner (cold wave, fog, rain) linking to angithi safety copy.

**Free data and links (licences)**
| Source | Use | Licence / terms |
|---|---|---|
| OpenStreetMap, Overpass API (`overpass-api.de`) | district polygons (relations 21181211-23), landmarks, hospitals, metro, ISBTs, flyovers | **ODbL 1.0**, credit "(c) OpenStreetMap contributors" (already in `data/OSM-ATTRIBUTION.md`). Public Overpass is best-effort and **returned 502 "at capacity" twice today**: cache results into the repo, do not call at runtime. |
| OSM tiles / Nominatim | background map, search | Public tile server and Nominatim have usage policies (no heavy use, attribution, no bulk geocoding). For launch use a free tier of a tile host or self-hosted vector tiles. **[unverified: confirm current policy]** |
| DUSIB night shelter map and occupancy report | shelters, capacity, nightly counts | Public pages; no open licence stated **[unverified]**. Link to source, store only counts and coordinates, no phone numbers (already our rule). Ask DUSIB for written permission or an API (R2). |
| data.gov.in / Delhi open data | boundaries, census | Government Open Data Licence India (GODL) for most datasets **[unverified per dataset]**; search found no DUSIB shelter dataset (doc 01). |
| SAM:BKS press note, HLRN winter plan | headcount context, area estimates | Cite and link; do not republish tables wholesale. Area names and bands are used here as facts with attribution. |
| Google Maps URL (`https://www.google.com/maps/dir/?api=1&destination=LAT,LON`) | "Navigate" button | Free, no key, link-out only (Google Maps URLs documentation). |
| Apple Maps (`https://maps.apple.com/?daddr=LAT,LON`) and `geo:LAT,LON` | iOS and Android intent fallback | Free link-out. |
| Wikidata (Q-ids on OSM relations) | Hindi and other names | CC0. |

Never embed Google or Apple maps data, only link out. Keep area labels, never coordinates, for sensitive groups.

## 5. Open items for the owner or other agents
- Hindi district names need a native check (only New Delhi is confirmed from OSM).
- Parent-child mapping of old to new districts is derived by point-in-polygon, not from an official list; verify with the Delhi Revenue Department notification.
- A few DUSIB coordinates look wrong (cross-district outliers, and the New Delhi station site 1.3 km off per doc 11).
- WAP 2025-26 PDF, full SAM:BKS report and any district-wise figures remain **[unverified]**.
