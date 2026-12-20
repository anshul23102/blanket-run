# 17. DUSIB deep dive and integration plan

Researched 19 Dec 2026, evening IST. Read-only research by R2. Tags: **[fetched]** read on the page or PDF in this pass, **[snippet]** from search-result text only, **[unverified]** not confirmed. Scanned PDFs were read by OCR (we ran tesseract ourselves, so small OCR slips are possible). Personal phone numbers and officer names were left out on purpose; only organisation-level numbers appear.

Limit of this pass: web search and fetch tools hit a spend limit part-way through (cleared later; one extra search was run). Everything below that needed them is marked. The CM helpline and any open-data portal entry are therefore **[unverified]**, not "absent".

Companion file: `data/dusib-structure.json`.

## 1. Legal basis and parent

- DUSIB works under the **Delhi Urban Shelter Improvement Board Act, 2010**, passed 1 Apr 2010 and in force 1 Jul 2010. **[fetched]** [About DUSIB](https://delhishelterboard.in/main/?page_id=148). The Act PDF is linked from Wikipedia's citation: [DUSIB-ACT-2010.pdf](https://delhishelterboard.in/main/wp-content/uploads/2012/02/DUSIB-ACT-2010.pdf) **[snippet, not opened]**.
- The site says it "functions under the control of Govt. of NCT of Delhi" and names no ministry. **[fetched]** [Home](https://delhishelterboard.in/main/), [About](https://delhishelterboard.in/main/?page_id=148). The Winter Action Plan calls it "an independent department under Govt. of NCT of Delhi". **[fetched]** [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf).
- The Chief Minister is chairperson. **[fetched]** [About](https://delhishelterboard.in/main/?page_id=148). Wikipedia adds the Urban Development minister as vice chairperson. **[fetched, secondary]** [Wikipedia](https://en.wikipedia.org/wiki/Delhi_Urban_Shelter_Improvement_Board). Treat the vice chair as unconfirmed on the official site.
- Its wider job is slums and JJ clusters: notifying slums, civic amenities, resettlement. The Slum & JJ Department moved to it from MCD. **[fetched]** [About](https://delhishelterboard.in/main/?page_id=148). Night shelters are one scheme within that, running since 1984-85 as a Plan scheme. **[fetched]** [Donation SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf).
- The site says Delhi has about 30 lakh people in about 6 lakh jhuggies and admits there has been no door-to-door survey. **[fetched]** [About](https://delhishelterboard.in/main/?page_id=148). That matters for us: the official count of "people who need us" does not exist.

## 2. Structure (who does what)

| Layer | Who | Source |
|---|---|---|
| Board | Chair: CM. CEO (IAS) runs it and chairs the JAAC. Members for Admin, Finance, Engineering and Power. | [Contact page](https://delhishelterboard.in/main/?page_id=151) **[fetched]**. Footer dated Sep 2025, so holders may be stale. |
| Night shelter wing | **Office of the Director (Night Shelter)**, Punarwas Bhawan, I.P. Estate. Issues the Winter Action Plan, is nodal officer for donations, copies Dy. Directors (Night Shelter), the Chief Engineer (Night Shelter) and an Executive Engineer (Coordination) who frames the duty roster. | [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf), [SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf) **[fetched]** |
| Engineering divisions | C01 to C12. A divisional Executive Engineer checks upkeep and files a fortnightly undertaking on shelter condition. The live report carries the division for every shelter. | WAP, [live report](https://www.delhishelterboard.in/occupancy-report/) **[fetched]** |
| Zonal offices | East Zone-A (Kalyanpuri), East Zone-B (Seelampur), Jahangirpuri, North Zone-A, North Zone-B, South Zone, West Zone (Tilak Nagar) | [Contact page](https://delhishelterboard.in/main/?page_id=151) **[fetched]**. These are slum-side zones, not night-shelter zones **[inference]**. |
| Clusters | Shelters grouped as Cluster-N, one SMA per cluster. Rescue vans are listed by cluster. | [Rescue list 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf) **[fetched, OCR]** |
| SMAs (Shelter Management Agencies) | NGOs that staff and run shelters, supply caretakers, and field a rescue team each. 2026-27 SMAs: Sadik Masih Medical Social Servant Society (clusters 3, 9), Jyoti Samajik Sewa Sanstha (4, 5), Safe Approach for Nascent Termination of Social Hazard (6, 7), Rachna Women's Development Association (10, 11), Maa Astha Samajik Vikas Sewa Sansthan (12, 16), SPYM (13, 14), Janpahal (15). | [SMA list](https://delhishelterboard.in/main/wp-content/uploads/2026/11/SMAs-Details-2026-27.pdf) **[fetched, OCR]** |
| HRC | A "homeless resource centre" contact per shelter on the live report; usually the same organisation as the SMA. | [Live report](https://www.delhishelterboard.in/occupancy-report/) **[fetched]** |
| JAAC | Joint Apex Advisory Committee, headed by the CEO: Board executive members, SMA/NGO representatives, nodal officers of DJB, Health, MCD, Police and others. **New in 2026-27:** AIIMS, Safdarjung, LNJP and Lady Hardinge join. | [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf) **[fetched, OCR]** |
| Court-side monitor | A "Supreme Court Monitoring Committee" headed by Sh. Ramesh Negi (retd. IAS) | same **[fetched]** |
| Nodal officers 2026-27 | A 20-row list across NDMC Welfare, DMRC, AIIMS (medical social work and engineering), BSES Rajdhani and Yamuna, DGHS, Delhi Jal Board, DDA, Tata Power-DDL, Lady Hardinge, Delhi Police (HQ and Traffic), VMMC and Safdarjung, MCD and Women and Child Development. | [Nodal list](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Nodal-Officer-List-2026-27.pdf) **[fetched, OCR]**. Officer names and phones not copied here. |

Revenue districts on the live report (11): Central, East, New Delhi, North, North East, North West, Shahdara, South, South East, South West, West. **[fetched]** [Live report](https://www.delhishelterboard.in/occupancy-report/).

## 3. How shelters are classified and run

**By structure** (live report, 19 Dec 2026 20:03 IST; night of 18 Dec). **[fetched]** [Occupancy report](https://www.delhishelterboard.in/occupancy-report/). I re-added the columns and they match.

| Type | Locations | Capacity | Last night | Reporting |
|---|---:|---:|---:|---:|
| RCC building (permanent) | 82 | 9,586 | 1,582 | 67 |
| Porta cabin | 98 | 5,830 | 1,889 | 89 |
| Special drive | 10 | 808 | 302 | 10 |
| Temporary building | 7 | 580 | 86 | 5 |
| Tent | 173 | 3,510 | 1,305 | 77 |
| Summer shelters (closed) | 13 | 586 | 0 | 0 |
| **Total** | **383** | **20,900** | **5,164** | **248** |

That is about 25% of listed beds used, and only 248 of 383 locations (65%) gave a figure. The 18 Dec RCC day count (877) is far below the 17 Dec figure (1,494) because fewer shelters had reported yet. A blank is "not yet reported", not "empty". **[inference]** consistent with doc `11`.

**By purpose** (live detail data parsed earlier, `docs/research/data/dusib_shelters_live_2026-12-19.csv`): General 326, Families 24, Women 17, Drug addicts 4, Children 4, Recovery 3, Disabled 1, blank 4. The donation SOP lists the seven categories: general (gents), children, disabled, women, family, drug addicts, recovery shelters for patients leaving hospital. **[fetched]** [SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf). Only one disabled shelter is a thin spot to show.

**How a shelter runs** (same text in both plans). **[fetched, OCR]** [WAP 2025-26](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf), [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf):
- A homeless person can walk into any shelter and meets the caretaker, who shows a cot and issues blankets in winter. Nothing is charged. The plan states no ID requirement.
- One caretaker in each 8-hour shift, plus a woman security guard each shift at women's shelters.
- Provided: durries, mattresses, bed-sheet, pillow, blankets, lockers where available, light, drinking water, toilet, bath where available, TV, air coolers in summer, hot water in winter where available. Complaint box and first-aid box are mentioned.
- Food: three meals through Akshaya Patra Foundation at the time of the SOP, with the tender status under cabinet review in that text. **[fetched]** [SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf). The SOP is dated 2023; check whether this still holds **[unverified]**.

**Capacity versus occupancy.** The plans say 197 shelters and 7,092 capacity. The live report lists 383 locations and 20,900 beds. The plans count shelter *homes* and the report counts every *location*, including 173 tent rows (some rows are "(2 Tents)") and 13 closed summer shelters **[inference]**. The 2026-27 plan promises about 400 tents and "more than 11,000" total capacity; the report shows 173 tent locations with 3,510 beds so far **[inference: tents may still be going up or are counted per site]**. Use the live report figure only with its date and "reporting" count.

## 4. What the Winter Action Plan 2026-27 commits to

All **[fetched, OCR]** from [WAP 2026-27, notified 30 Oct 2026](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf), compared with the [2025-26 plan, notified 16 Oct 2025](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf).

| Item | 2025-26 | 2026-27 |
|---|---|---|
| Period | 15 Nov 2025 to 15 Mar 2026 | 15 Nov 2026 to 15 Mar 2027 |
| Permanent shelters | about 197 (82 RCC, 115 porta cabin), 7,092 capacity | same |
| Tents | about 250 pagoda tents, +2,500 people | about 400 pagoda tents (waterproof, fire-retardant), +4,000 people, total over 11,000 |
| Rescue teams | 15 | text says 15; the published list has **13** |
| Rescue window | 10 PM to 4 AM daily | same |
| Team makeup | one vehicle, one driver, two attendants, inside the SMA's area | same |
| Control room | 14461, 011-23378789, 011-23370560, email | same plus WhatsApp 9871013284 |
| App | Rain Basera, operational from 10 Nov 2025 | Rain Basera "made operational" |
| Awareness drive | 7 days before start | within 15 days of start; adds preventing biomass burning |
| Special focus | none stated | areas near major hospitals |
| Biometric attendance | manpower at tents to mark attendance on biometric system | not repeated in the OCR text |
| Repairs | by 31 Oct 2025 | by 30 Oct 2026 |

Rescue-team discrepancy: the 2026-27 list covers clusters 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16 (13 vans); clusters 1, 2 and 8 have none listed. **[fetched, OCR]** [Rescue list](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf). The list is an iPhone scan with no text layer, and includes drivers' and helpers' mobile numbers, which we do not copy.

Not stated in either plan (do not claim them): a bed-count target per district, a budget, a van count by district, a response-time promise. The 3 crore budget in doc `06` is from a third-party summary, not these PDFs.

## 5. Donation SOP and slip

All **[fetched]** from the [11-page Donation SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf) (page "Donate Now" last updated 11 Sep 2025: [Donate](https://delhishelterboard.in/main/?page_id=14194)).

1. Anyone can give usable mattresses, blankets, durries, mats or food to the **caretaker** at the nearest DUSIB shelter. Items must be in usable condition.
2. The caretaker issues a **donation slip** to the donor.
3. The SMA prints slips and undertakings (and is reimbursed by DUSIB). Slips go to the Night Shelter section **weekly**, and a DUSIB-appointed person enters items in a **stock register**.
4. **Food** needs a donor undertaking: not prohibited, not contaminated, hygienic, non-alcoholic, no beef or pork, and veg and non-veg clearly marked. The form carries the donor's name, address and phone. The SMA is "solely responsible" for any caretaker misconduct.
5. Nodal officer: **Director (Night Shelter)**, Room 57, Punarwas Bhawan, I.P. Estate; 011-23378789 and 011-23370560; three email IDs are listed (one has a typo, "gamil", in the PDF).

What this means for Blanket Run: the official route for giving to a shelter is drop at the shelter, slip issued, stock register kept. Our "deliver to shelter X" step should end with **"ask for the donation slip"** and, for food, the undertaking. Handing out on the street is outside this SOP.

## 6. Grievance, helplines and CM route

- Control room, 24x7: toll-free **14461**, landlines **011-23378789 / 011-23370560**, WhatsApp **9871013284**, email dusibnightshelter@gmail.com, Room 35, Punarwas Bhawan. **[fetched]** [Home](https://delhishelterboard.in/main/), [Help](https://delhishelterboard.in/main/?page_id=13264), [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf). The Nov 2025 circular lists only the landlines and email: [circular D-469](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf).
- Rain Basera missed-call line on the homepage: **8826400500**. **[fetched]** [Home](https://delhishelterboard.in/main/). Not in either plan, so verify before putting it on a poster.
- A separate Jan Suvidha Complex control room: 011-23370559. **[fetched]** [Help](https://delhishelterboard.in/main/?page_id=13264). Not our scope (toilets and community amenities).
- What the control room does: takes reports from the public, police, SMAs and NGOs; forwards them to the SMA, HRC and rescue team; tells the nearest caretaker to receive the person. If a person is found sleeping in the open in an SMA's area, the SMA is solely responsible for persuading and taking them to the nearest shelter, with police help if needed. **[fetched, OCR]** [Circular D-469](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf). The control room keeps a Complaint Management System plus a manual register.
- Shelter complaint page "Complaint / Suggestion – Regarding Shelter Homes": the text we fetched has only a heading, no numbers or procedure. **[fetched]** [page](https://delhishelterboard.in/main/?page_id=10931). There is also a Rain Basera status-tracking feature for complaints.
- **14461 is a real allotted short code:** the Department of Telecommunications lists it as allotted for the Night Shelter Control Room. **[snippet]** [DoT](https://www.dot.gov.in/accessservices/allocation-short-code-14461-night-shelter-control-room). A search snippet also says a field survey found many caretakers unaware of the helpline and apps. **[snippet, unverified]**
- **CM helpline:** a second search (after the limit cleared) found no CM helpline number either, so it stays open. No CM helpline number or route appears on any DUSIB page we read. The CHD and court routes in docs `01` and `11` are separate. **[unverified]**: confirm the Delhi government grievance channel before printing any number. We do not invent one.
- RTI: [RTI page](https://delhishelterboard.in/main/?page_id=245) lists the 17-manual definition, a PIO / APIO / appellate authority list and a "Night Shelters Section" entry. **[fetched]**

## 7. Public data DUSIB publishes

| Item | URL | Format | Cadence | Notes |
|---|---|---|---|---|
| **Live occupancy report** | [occupancy-report](https://www.delhishelterboard.in/occupancy-report/) | one HTML page, about 1.1 MB, a table per type | Stamp refreshes through the day (15:45 on 18 Dec, 20:03 on 19 Dec 2026). Night figures are filled the next morning. Window: last 7 days, day and night per shelter | Per shelter: NS code, name, capacity, 14 day/night columns, HRC, agency and division contacts. "NA" means not reported. No CSV, no filter, no API **[fetched]** |
| Shelter detail | `ns-detail.php?nsid=N` | HTML | same stamp, marked "Beta Version" | Status, capacity, type, cluster, purpose, built-up area (sq ft), revenue district, division, agency, and a 30-day percentage-occupancy chart. Example: [NS 194](https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=194) **[fetched]** |
| Shelter map | [night-shelter/map](https://delhishelterboard.in/night-shelter/map/) | HTML with 1,233 `addMarker` calls (237 shelters plus 996 older "food centres"); `?div=C01..C12` filter; BETA label | undated | Lat and lon were swapped in the source, and about 54 shelter points fall outside Delhi (docs `01`, scripts/clean-shelters.ts) |
| Winter Action Plan 2026-27 | [PDF D-636](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf) | scanned PDF, no text layer | once a season | **[fetched, OCR]** |
| Rescue teams, SMAs, nodal officers 2026-27 | [rescue](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf), [SMAs](https://delhishelterboard.in/main/wp-content/uploads/2026/11/SMAs-Details-2026-27.pdf), [nodal](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Nodal-Officer-List-2026-27.pdf) | scanned PDFs | once a season | All three are phone scans |
| Circulars and orders | [archive](https://delhishelterboard.in/main/?page_id=2901), [index](https://delhishelterboard.in/main/?page_id=754) | WordPress category pages; the index page we fetched showed 32 category links and no items | irregular | Dated PDF filenames, e.g. [D-469, 14 Nov 2025](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf) **[fetched]** |
| Tenders | [Tenders](https://delhishelterboard.in/main/?page_id=2809), e-tender at [govtprocurement.delhi.gov.in](https://govtprocurement.delhi.gov.in/) | HTML, portal | rolling | Not opened in this pass |
| RTI | [RTI](https://delhishelterboard.in/main/?page_id=245) | HTML | static | List above |
| Archives and rescue reports | [archives](https://delhishelterboard.in/main/?page_id=6862), [rescue report 2019-20](https://delhishelterboard.in/main/?page_id=10331) | HTML and PDF | yearly | Akshaya Patra's occupancy sheet is a SharePoint link on the Shelter Homes page **[fetched]** [Shelter Homes](https://delhishelterboard.in/main/?page_id=3346) |
| Other systems linked | Night Shelter Monitoring System (ns.dusibassets.in), PMS (pms.dusibmis.com), JSC/SBM (jsc.dusibassets.in) | login or internal | n/a | Linked from the homepage **[fetched]**. We do not know if any is public. Do not try to log in. |

- **APIs or open-data portals:** none found on DUSIB's site. A search for a data.gov.in dataset returned only DUSIB's own portal, 2014 Lok Sabha answers and research papers. **[snippet]** A Lok Sabha answer stated that DUSIB had made no assessment of the number of homeless persons needing night shelter. **[snippet]** A CPR paper used DUSIB's official nightly occupancy data by access from officials, so the underlying data exists and has been shared with researchers. **[snippet]** Delhi's own open data portal was not checked: **[unverified]**.
- **robots.txt:** `https://www.delhishelterboard.in/robots.txt` returns a "File Not Found" page, so there is no machine-readable crawl policy. **[fetched by curl]** We should still behave: one request a day, a clear User-Agent, cache.

## 8. Rain Basera app

- Package `com.dusib.renbaseranightshelter` on [Google Play](https://play.google.com/store/apps/details?id=com.dusib.renbaseranightshelter); the APK is also hosted at [delhishelterboard.in/RainBaseraDusib.apk](https://delhishelterboard.in/RainBaseraDusib.apk). **[fetched]** (links on homepage).
- Plan text: a citizen photographs a person sleeping outside and submits; the control room locates the sender and person by GPS and alerts a rescue team; the app tracks complaint status and action taken. **[fetched, OCR]** [WAP 2026-27](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf). It also finds the nearest shelter (doc `06`).
- Status: 2025-26 plan says operational from 10 Nov 2025. Doc `06` read 500+ installs and 2 reviews. No API or developer page found. The privacy-policy page ([page 7563](https://delhishelterboard.in/main/?page_id=7563)) loaded with no text. **[fetched]**. So there is nothing to integrate with technically; only deep-link to it.
- Photos of people are the app's model. Ours must not be (docs `06`, `11`).

## 9. How NGOs formally partner or register

- **Running shelters (SMA):** by competitive tender. A 2014 RFP and draft Shelter Management Agreement were posted, with a cluster of about 20 shelters per agency, and a 2015 EOI drew 17 NGOs. **[snippet]** [2014 RFP corrigendum](https://delhishelterboard.in/main/wp-content/uploads/2014/08/corrindum_rfp_ns.pdf), [2015 EOI](https://delhishelterboard.in/main/wp-content/uploads/2015/08/EOI_31-08-2015.pdf). No 2025-26 or 2026-27 call was found. **[unverified]** Not a route for us anyway.
- **Donating or supplying shelters:** the SOP route above. No registration needed. **[fetched]**
- **Being on the rescue list:** only SMAs have vans; NGOs "form rescue teams" under SMAs. **[fetched]** [WAP](https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf).
- **Data or programme partnership:** we found no MoU form, empanelment page or NGO portal. The route is a letter to the Director (Night Shelter), copied to the CEO's office, and a conversation with SMAs. **[unverified]** whether a formal MoU is required at all. The JAAC is the table where such coordination is decided, and SMAs sit on it.

## 10. Integration plan

### 10.1 What we can read today (public, no permission needed)
1. Occupancy report, once a day (about 21:00 after the afternoon refresh, and once at about 11:00 for last night's figures). Keep per shelter: NS code, type, capacity, last-night count, reported yes/no, stamp. Drop HRC, agency, division contact names and numbers.
2. Shelter master list and map markers, refreshed weekly, with our cleaned coordinates (already in `data/shelters.json`: 237 rows, 15,938 beds as of that earlier map; the live report has 383 rows and 20,900 beds, so our list is **stale by 146 locations**, mostly tents).
3. Agency and cluster names from the SMA list (organisation names only), to group shelters by who runs them.
4. Plans and lists are scans: type once by hand, cite the PDF URL, never scrape phone numbers.

### 10.2 What needs a letter or MoU
- A CSV or JSON export (or nightly email) of occupancy and the shelter master list with fixed coordinates and tent counts.
- Permission to show an "official, last night" figure beside our own need on a public page, and to name shelters.
- A way for caretakers or SMAs to flag what the shelter lacks (blankets, durries, mattresses) and for us to pass back a count of what was delivered.
- Any shared view with the control room, and any use of the DUSIB name or logo.
- Whether donations through us need DUSIB's slip process mirrored (a delivery receipt that SMA caretakers can countersign).

### 10.3 What must never be automated
- Filing rescue reports for a person or ringing 14461 on someone's behalf. The app can dial or open WhatsApp when a human taps, and show "what to say".
- Photos, faces or exact positions of sleeping people (areas and landmarks only).
- Writing to DUSIB's report, app or complaint system, or logging into its monitoring portals.
- Storing or republishing caretaker, SMA, driver, officer or donor phone numbers and emails (the PDFs and report contain them).
- Collecting ID, Aadhaar or names from recipients.
- Implying DUSIB endorsement, or telling people a shelter has beds. We show "last reported", with age.
- Heavy scraping. One polite fetch a day.

### 10.4 Draft one-page letter outline (to the Director (Night Shelter), copy CEO's office and the SMAs of the pilot clusters)
1. **Who we are:** one line. Winter relief logistics tool for volunteers, NGOs and donors. Counts only, no personal data about homeless people, no photos.
2. **What we want to support:** the 2026-27 Winter Action Plan, by getting blankets and winter items to the places the plan says are most stretched (hospital areas, tents), and routing rescue needs to 14461.
3. **What we already do without asking:** read the public occupancy report once a day, show the 14461 control room and Rain Basera on every screen, tell donors to use the donation SOP and ask for the slip.
4. **Three asks:** (a) a nightly CSV or JSON of the occupancy report and a corrected shelter list; (b) a named contact in the Night Shelter section and one SMA contact per pilot cluster; (c) written leave to display the official count with its date and source.
5. **What we offer back** (section 11), with the safeguards.
6. **Safeguards:** DPDP-aligned, counts only, small cells hidden, 72-hour retention for any location cell, data in India, no resale, right to withdraw. Offer to sign an MoU.
7. **Pilot:** two to three clusters for the remaining weeks of the plan (ends 15 Mar 2027), review at the next JAAC meeting.
8. **Contact and sign-off.** Attach a one-page screen mock.

### 10.5 What we can offer back (aggregated, no personal data)
- **Unmet-need counts by revenue district and by DUSIB division** (e.g. "blankets requested, not yet matched"), delivered as a daily CSV or email. Hide any cell under 5 and round to the nearest 5 for small areas.
- **Stock gaps** at the shelter level: "needs blankets / durries / mattresses" as raised by caretakers, plus items delivered. Counts only.
- **Reporting gaps**: which shelters have not reported for 3 nights, which tents are consistently empty or over 100% in our own caretaker one-tap checks.
- **Cluster-level delivery coverage**: nights since a cluster last had a delivery.
- **Safeguards:** no coordinates finer than a 250 m cell for people on the street; no names; counts under 5 suppressed; retention window stated; only shared with DUSIB, SMAs and our NGO partners; shelter-level data only with the SMA's consent; a written rule that the data cannot be used for police verification or eviction (doc `11` item 10 warns of misuse).

## 11. Ten product changes, ranked for the Sunday demo

| # | Change | Page | Data | Why for Sunday |
|---:|---|---|---|---|
| 1 | **"Official, last night" strip** on the dashboard: 5,164 of 20,900 beds used, 248 of 383 reporting, as of the report stamp, with an age label and a "blank is not zero" note | Dashboard | live occupancy parse | One honest number that judges can check on the DUSIB page |
| 2 | **Tents versus permanent split**: 173 tent rows hold 3,510 beds and 1,305 people; show where tents are full or silent | Dashboard, Shelters | type, capacity, night count | Ties directly to the 400-tent promise |
| 3 | **Help button panel** with 14461, the two landlines, WhatsApp 9871013284, and a "what to say" script (area, landmark, count, who needs help) in Hindi and English. Rain Basera deep link | Emergency / every page footer | control room numbers | Safety-critical and cheap to build |
| 4 | **Donation-slip step** on the delivery card: "Give to the caretaker, ask for the donation slip. Food: fill the undertaking (veg/non-veg marked, no beef or pork)" | Runs, Needs | SOP | Shows we follow DUSIB's rules |
| 5 | **Shelter detail page** with 7-night trend (we hold night counts for 12-17 Dec), division, cluster, agency name (no phones), type, purpose, plus our unmet need | Shelters | live CSV | Makes the data feel real |
| 6 | **District and division view**: 11 revenue districts and divisions C01 to C12 with beds, last-night count, reporting rate, our open needs; sorted by "needs attention" | Districts | live CSV | Answers "all districts shows only a few" |
| 7 | **Who runs it**: SMA name and cluster per shelter, and the 13 rescue vans by cluster, with a flag for clusters without a van (1, 2, 8) | Directory, Districts | SMA and rescue lists (no phones) | A rare fact: gaps in van cover |
| 8 | **Special shelters finder**: filter women (17), families (24), children (4), de-addiction (4), recovery (3), disabled (1) | Shelters | purpose field | Matches the "every user" brief; the single disabled shelter is a stark finding |
| 9 | **Hospital focus tile**: 2026-27 plan's special focus on hospital areas, with the AIIMS, RML, Safdarjung clusters from doc `11` and the reporting gap | Dashboard, Districts | clusters in doc 11 plus live counts | Aligns with a court-watched issue |
| 10 | **"Data we would share with DUSIB" preview** and the one-page letter as a printable page | Reports | aggregated counts | Shows the partnership path; low engineering, high credibility |

Also worth fixing in data before the demo: refresh `data/shelters.json` from the 383-row live list (our file has 237 rows and 15,938 beds), and keep the old file's cleaning rules (swapped coordinates, out-of-Delhi points).

## 12. Top findings

1. DUSIB is an independent Delhi government body under the 2010 Act, chaired by the CM; night shelters are one scheme within a slum and JJ remit, run through NGO SMAs per cluster.
2. The Winter Action Plan 2026-27 (notified 30 Oct 2026) promises about 400 tents (+4,000), over 11,000 capacity, 15 rescue teams 10 PM to 4 AM, a 24x7 control room on 14461, and a hospital-area focus.
3. DUSIB's own paperwork conflicts: 15 teams promised and 13 listed; 197 shelters and 7,092 beds in the plan, 383 locations and 20,900 beds in the live report; control room in Room 35 or Room 57.
4. The only machine-readable public feed is an HTML occupancy report, refreshed daily, with no export. Plans, rescue lists and SMA lists are phone scans with personal numbers inside.
5. Donations have a formal route: hand to the caretaker, get a slip, food needs an undertaking, and the stock register is kept at DUSIB. We should plug into that, not around it.

## 13. The five biggest facts the app should show

1. **5,164 people in 20,900 listed beds last night (about 25%), and only 248 of 383 locations reported.** (DUSIB live report, 19 Dec 2026, 20:03, with the stamp shown.)
2. **Tents: 173 locations, 3,510 beds, 1,305 people** against a plan of about 400 tents.
3. **Call 14461** (24x7) or WhatsApp 9871013284, rescue vans run 10 PM to 4 AM. Show "13 vans listed" and which clusters have none.
4. **Donate the DUSIB way: give to the shelter caretaker and ask for the slip.**
5. **Only 1 shelter for disabled people and 4 for children** out of 383 locations, with 17 for women and 24 for families.

## 14. Open questions

- CM helpline or other Delhi government grievance route to name on the Help page.
- Whether the Rain Basera missed-call number 8826400500 is live.
- Whether the 3 meals via Akshaya Patra still run, and whether the 2026-27 plan dropped biometric attendance.
- Whether a data.gov.in or Delhi open-data entry exists.
- The exact vice chair and ministry, from the Act PDF (not opened).
- Why the live report counts 383 locations when the plan says about 197.
