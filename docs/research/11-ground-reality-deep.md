# 11 - Ground reality, deeper: one night, one shelter, one city

Research date: 19 Dec 2026. Builds on `01-ground-reality.md`, `03-language-money-city.md` and `06-ngo-operations.md`, and adds only new facts. Every fact has a URL. Lines marked **[inference]** are my product reading of the facts, not facts.

---

## 15 things the app must handle that we haven't yet

1. **Book capacity is not real capacity, so show "beds free tonight" as reported.** DUSIB's live report lists 383 shelters with 20,900 beds, but about 6,300 to 6,800 people slept in them each night from 12 to 16 Dec 2026, roughly 30% (see the data section below). A Jama Masjid caretaker says the capacity shown online shrinks to about a third once cots are laid out ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html)). Meanwhile, hospital tents at AIIMS, Safdarjung and RML ran at 110–150% on 16 Dec. **[inference]** Route people and blankets with a free-beds number that a caretaker confirms, not with the capacity on paper.
2. **Official occupancy data lags by a day and has gaps.** A night's figures are entered the next morning (10–11 am report stamps). On 16 Dec, 138 of 383 shelters, including 117 of 173 tents, had no night figure at all (DUSIB report, parsed below). **[inference]** Label every figure with its age, treat a blank as unknown rather than zero, and give caretakers a 10-second way to report the night count.
3. **Hospital attendants are their own population, and a court is watching them.** Patients' families from UP, Bihar, Jharkhand and Haryana sleep outside AIIMS, RML, LNJP and Safdarjung ([ABP](https://www.abplive.com/states/delhi-ncr/delhi-high-court-orders-urgent-action-on-dilapidated-night-shelters-amidst-cold-wave-ann-3073110); [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)). On 14 Jan 2026 the Delhi HC ordered DUSIB to take over subways near AIIMS, RML and the Safdarjung Trauma Centre ([TOI](https://timesofindia.indiatimes.com/city/delhi/set-up-temporary-shelters-to-protect-homeless-visiting-hospitals-during-cold-wave-hc/articleshow/126532736.cms)). In DUSIB's live report, the "Subway at AIIMS Safdarjung" has capacity 0 but held 224 people on 16 Dec 2026. **[inference]** Add a "hospital cluster" type. Its needs are stays of weeks, beds within walking distance of a gate, and documents to protect. It should get priority when the temperature drops.
4. **ID gatekeeping happens even though policy says it shouldn't.** One shelter near Akshardham admits people only after taking their Aadhaar ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)). Across the border, Noida's 2025 shelters make Aadhaar, mobile number and address compulsory ([Amar Ujala](https://www.amarujala.com/delhi-ncr/noida/preparations-begin-to-build-night-shelters-to-protect-against-the-cold-na-news-c-17-roh1020-761709-2025-11-14)). **[inference]** The app must never ask beneficiaries for ID. It should show a Hindi "ID is not required in DUSIB shelters" card that volunteers can show at the door, and log every refusal as an incident.
5. **Shelter blankets go unused because of lice and bedbugs.** Residents say every shelter blanket has bedbugs and lice, so people use their own or donated ones ([The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445)). Residents also complain of dirty blankets and rats that bite at night ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)). **[inference]** Add "blanket washing or replacement at shelter X" as a need type. Track whether donated blankets are personal (the person keeps it) or shelter stock. Prefer washable blankets.
6. **There is no safe heat, so people make fires.** DUSIB does not provide electric heaters, citing short-circuit risk, and residents burn biomass inside shelter compounds ([The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445)). People warm themselves at fires outside the Kashmere Gate shelter ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)). After a recent shelter fire, operators put sand and extinguishers at doors and banned bidis ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html)). **[inference]** Put fire and carbon-monoxide safety in Hindi in every volunteer brief, never stock coal or angithis, and add a "fire/smoke incident" report.
7. **Government food stops at 9:30 pm.** Atal Canteens (Rs 5 thali) serve lunch 11:00–16:00 and dinner 18:30–21:30 using digital tokens ([InKhabar](https://www.inkhabar.com/delhi/atal-canteens-delhi-total-locations-objective-meal-prices-menu-timings-digital-payments-news-144803/)). **[inference]** The 21:30–06:00 window has no government food at all. Hot tea or food runs late at night are the highest-value thing a volunteer can add. The food layer needs opening hours, and a "closed now" state.
8. **Women on the street stay awake, and police are part of the threat.** Homeless women at ITO and Anand Vihar describe staying awake to guard their children, choosing spots where passers-by can see them, men trying to pull them into cars, and police hitting sleepers with sticks to move them ([Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/)). **[inference]** Never publish exact pins for women or child clusters. Blur them to about 200 m for anyone below coordinator level. Let a request ask for a woman volunteer, and keep a woman on night teams that visit women's clusters.
9. **Clearing drives move clusters overnight.** The MCD decided to shift homeless people to shelters ahead of two international summits ([The Wire via Dailyhunt](https://m.dailyhunt.in/news/india/english/the+wire+english-epaper-wireng/homeless+people+in+delhi+to+be+moved+to+shelters+ahead+of+two+international+summits-newsid-n711992749)). Before G20, eight shelters on the Yamuna bank were demolished ([Scroll](https://scroll.in/article/1045610/are-shelters-for-the-homeless-in-delhi-being-demolished-for-g20)), and evictions made 278,796 people homeless in 2023 ([Article 14](https://tribe.article-14.com/post/2-8-lakh-homes-demolished-in-delhi-in-2023-but-rehab-fails-as-bjp-aap-ignore-their-own-promises-court-orders-66442cca27158)). **[inference]** Treat cluster locations as sightings that fade over time, not fixed places. Add an "eviction or clearing seen here" event that marks a cluster stale. Never share cluster data with enforcement agencies.
10. **Our data could be used against the people it is meant to help.** In Jan 2025 the NHRC wrote to DUSIB that Urdu Park shelters had become "permanent residences" for 10–15 years, and repeated residents' claims that occupants may be illegal migrants who need police verification ([Ommcom/IANS](https://ommcomnews.com/india-news/act-against-night-shelters-turning-into-permanent-homes-at-urdu-park-nhrc-tells-dusib-ceo/)). **[inference]** Collect no names, religion, nationality or photos of faces of beneficiaries. Store counts and needs only. Write this into the privacy policy and the DPDP notice.
11. **There are fewer rescue vans this year, and their contacts sit in a phone scan.** The 2026-27 list has 13 winter rescue vans (clusters 3–16) run by 7 shelter-management NGOs. It was published as an iPhone-scanned, single-page PDF with no text layer ([DUSIB PDF](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf)). Last year's plan had 15 teams (see `01`). **[inference]** Hand-enter the cluster-to-van directory and keep it editable. Route a "person needs to go to a shelter" request to that cluster's van with a `tel:` link, then fall back to 14461 and 112.
12. **TB risk is high, for volunteers as well as residents.** A screening of 200 homeless adults at Yamuna Pushta and Mansarovar Park found active pulmonary TB at 85 per 1,000 ([Indian J Tuberc 2023, PubMed](https://pubmed.ncbi.nlm.nih.gov/37562912/)). **[inference]** Show a "cough for 2+ weeks: refer for a free TB test" prompt in the outreach checklist. Advise masks for volunteers who distribute in closed spaces. Add a TB referral as a need type.
13. **People are rescued through more than one system.** In May 2026 the Social Welfare Department ran a separate 5-day "Seva and Rescue" drive in all 13 districts with Apna Ghar Ashram and Seva Bharti: 19 vehicles and a one-window system for destitute people who need treatment ([Daijiworld](https://www.daijiworld.com/news/newsDisplay?newsID=1314149)). DUSIB also runs dedicated drug-addict, recovery and children's shelters (DUSIB report). **[inference]** The escalation menu needs more than "shelter": add "unwell, confused or unable to look after themselves" (Social Welfare / Apna Ghar), "addiction" (DUSIB drug-addict shelters), "child alone" (1098), and "medical emergency" (112/102).
14. **Death counts are disputed, so our own records need to stand up.** The NGO CHD counted 474 homeless deaths between 15 Nov 2024 and 10 Jan 2025 ([Tribune](https://www.tribuneindia.com/news/delhi/biting-cold-claims-478-lives-this-winter-in-delhi-ngo/)), and DUSIB denied the earlier count of 106 deaths in January ([India Today post](https://www.facebook.com/IndiaToday/posts/officials-from-the-delhi-urban-shelter-improvement-board-denied-that-deaths-have/10161830962577119/)). **[inference]** Every "person unresponsive / hypothermia" escalation should be timestamped, geotagged and kept in an append-only log. That gives NGOs an independent, auditable record without identifying anyone.
15. **Shelter money is under a fraud cloud, so our counts must not be inflatable.** In Oct 2025 the Delhi HC asked the government to consider investigating a Shelter Home Workers Union PIL. It alleges that contract NGOs show ghost staff and fake attendance across about 198 shelters, and it seeks a CAG audit and biometric attendance ([ABP](https://www.abplive.com/states/delhi-ncr/delhi-high-court-directs-probe-night-shelter-corruption-dusib-scam-ann-3035744)). The central SUH scheme ended on 30 Sep 2024, so Delhi now pays alone ([PIB, 30 Mar 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2246969&reg=1&lang=1)). **[inference]** Our distribution records need photo proof (no faces), GPS, a time and a second-person confirmation. Never let one account mark large handovers as delivered alone. That makes the app's numbers credible to courts, funders and the CSR audits in `03`.

---

## LOW level: one person, one night (8 pm – 6 am)

This adds to section 1 of `01`. New first-hand detail, in time order:

| Time | What happens | Source |
|---|---|---|
| 5 pm | At LNJP gate 4, patients' families sit on the ground in the open with their own blankets and daris. An elderly woman referred to another hospital was left outside on a stretcher until the ambulance came. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html) |
| 6 pm | At the Uttam Nagar East metro shelter (15 beds, 10–12 used nightly), people get tea, breakfast and two meals, a quilt and bedding. There are no cots, so they sleep on the floor and the cold rises from below. There is no heater, no hot water and no piped water (water comes by bucket), and rats bite sleepers. People also sleep in corners around the shelter with their faces covered. | same |
| 6:30–9:30 pm | Atal Canteen dinner, Rs 5, digital token, about 500 meals per centre | [InKhabar](https://www.inkhabar.com/delhi/atal-canteens-delhi-total-locations-objective-meal-prices-menu-timings-digital-payments-news-144803/) |
| 9 pm | At the Meena Bazaar women's shelter, fire extinguishers sit at the door and bidis and cigarettes are banned. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html) |
| 9:30 pm | At Jama Masjid, the market closes and residents go to their cots. The complex has a women's shelter and a family shelter, and some families removed the cots so the whole family can sleep on the floor. Some cook their own food. | same |
| 9:30 pm | At AIIMS gate 5, shelter no. 608 has a lighting fault and attendants complain of unclean blankets. A kidney patient's father from Chhapra has stayed since November. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html) |
| 10–10:30 pm | At Mori Gate, six people arrive to sleep, for example a restaurant cleaner from Agra. Residents ask for washed blankets and more security. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html) |
| 10:30 pm | Outside the Kashmere Gate ISBT shelter people warm themselves at fires, and passengers of late buses wait without heaters. At the Anand Vihar ISBT tent (60 places, separate male and female tents), fire safety is cylinders and sand. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html); [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html) |
| 11 pm | At Panchsheel Park (Naveen Shahdara), workers arrive late and no NGO staff are on site. Residents want a guard. A rickshaw driver says he has slept for a long time on footpaths or on the wooden plank in front of a closed shop. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html) |
| Night | Women under the ITO flyover stay awake to protect their children, and police wake sleepers with sticks. | [Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/) |
| Night | Residents gather sticks to burn. Children have no sweaters, and shelter blankets are avoided because of bugs. | [The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445) |
| Night | Some residents won't complain because they fear being thrown out if they are named. | [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html) |
| Night | Children fall ill from cold water in shelters (headline). | same |

**Health, beyond what `01` covers**
- **TB:** 17 of 200 homeless adults screened at Yamuna Pushta and Mansarovar Park had active pulmonary TB (85 per 1,000). Among the cases, 47% drank alcohol and 41% smoked ([PubMed 37562912](https://pubmed.ncbi.nlm.nih.gov/37562912/)).
- **Substance use among street children:** a Lok Sabha answer gives national survey estimates for Delhi street children, including tobacco 21,770, alcohol 9,450 and inhalants 7,910 ([Sansad AU2206](https://sansad.in/getFile/loksabhaquestions/annex/15/AU2206.pdf?source=pqals)). Delhi has 4 drug-addict shelters, including a children's drug rehabilitation centre at Delhi Gate (NS 001), and 3 "recovery shelters" for patients (DUSIB detail pages; see the data section).
- **Not found in this pass:** a Delhi-specific source on disabled and elderly people's night routines beyond the single disability shelter. NS 001's ground floor is listed as "Handicapped", and only 1 of 383 shelters has the purpose "Disabled Person".

**Food sources at night**
- **Atal Canteens:** 100 announced. They launched on 25 Dec 2025 with an initial 45 open (R.K. Puram, Jangpura, Bawana, Shalimar Bagh and others) and 55 to follow ([InKhabar](https://www.inkhabar.com/delhi/atal-canteens-delhi-total-locations-objective-meal-prices-menu-timings-digital-payments-news-144803/); [Punjab Kesari](https://english.punjabkesari.com/india/atal-canteen-in-delhi/); [Lokmat/IANS](https://www.lokmattimes.com/national/sites-for-100-atal-canteens-identified-ahead-of-launch-next-month-delhi-cm/)). Each serves 500 meals morning and 500 evening (dal-chawal, roti, sabzi), with CCTV at every centre. An unofficial site says Aadhaar is not required ([sarkaribakery](https://sarkaribakery.in/atal-canteen-yojana/)).
- **Shelter meals:** residents get tea, breakfast and two meals at Uttam Nagar and Anand Vihar, and three meals at Jama Masjid ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html); [Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html)). People who sleep outside a shelter don't get them.
- **Gurdwara langars** (Bangla Sahib, Sis Ganj) are widely known to feed anyone. I found no 2025–26 source with night-time hours, so treat them as unverified until an NGO confirms. Note that DUSIB runs tents at Bangla Sahib Gurdwara itself (NS 547 "Bangla Sahib Gurudwara 2", 20 beds, 20 people on 16 Dec).
- **"Jan Ahaar":** I found no current public list. The DUSIB map's 996 "GNCTD Food Centres" (see `01`) carry no date and look like an older hunger-relief layer, so don't show them as open.

---

## MID level: how a rain basera actually runs

**Who runs it:** each shelter has a shelter-management agency (an NGO), a divisional DUSIB engineer (divisions C01–C12), and an "HRC" (homeless resource centre) contact. The detail page also lists a caretaker field and the phone number that reports occupancy ([DUSIB detail page example](https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=1)). On the live report, SPYM runs 137 of 383 shelters, Maa Astha Samajik Vikas Sewa Sansthan 66, and Rachna Women's Development Association and SANTSH 40 each ([DUSIB occupancy report](https://www.delhishelterboard.in/occupancy-report/)).

**What the register measures:** day and night headcounts per shelter, entered once a day with a reporter tag and timestamp, for example "Reported by APX on 17/12/2026 at 10:01 pm". The detail page also gives a 30-day night-occupancy series, purpose (General, Families, Women, Children, Drug addicts, Recovery Shelter, Disabled Person), building area and drinking-water source (DJB connection or otherwise) (same source).

**Things that go wrong at shelter level (new):**
- Caretaker-reported capacity is about one-third of the online figure once cots are in. Some families remove cots ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html)).
- Some shelters are empty while others overflow ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)). The data confirms it: on 16 Dec, ten shelters were over 100%, mostly hospital and Yamuna tents, while division C10 ran at 14% and C04 and C11 at 24% of reporting capacity.
- No NGO staff on site at night at some tents ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-increasing-night-shelter-demand-in-delhi-amid-winter-safety-and-facilities-under-scrutiny-201764749719226.html)).
- Long-term residents are now framed as encroachers ([NHRC via Ommcom](https://ommcomnews.com/india-news/act-against-night-shelters-turning-into-permanent-homes-at-urdu-park-nhrc-tells-dusib-ceo/)).
- Alleged ghost staff and fake attendance ([ABP](https://www.abplive.com/states/delhi-ncr/delhi-high-court-directs-probe-night-shelter-corruption-dusib-scam-ann-3035744)).
- Blankets with bedbugs, and biomass fires ([The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445)).

**Where the gaps are, by DUSIB division (nights of 16 Dec 2026; parsed from the live report):**

| Division | Shelters | Beds | People, night 16 Dec | Shelters reporting | Use of capacity (reporting shelters only) |
|---|---|---|---|---|---|
| C01 | 22 | 1,630 | 486 | 22 | 30% |
| C02 | 7 | 290 | 95 | 4 | 40% |
| C03 | 17 | 1,045 | 237 | 8 | 33% |
| C04 | 12 | 470 | 80 | 5 | 24% |
| **C05** | **133** | 4,769 | **1,937** | 59 | **66%** |
| C06 | 25 | 840 | 301 | 20 | 40% |
| C07 | 67 | 5,610 | 1,577 | 47 | 34% |
| C08 | 27 | 1,130 | 283 | 16 | 31% |
| C09 | 33 | 1,586 | 611 | 31 | 40% |
| C10 | 22 | 2,420 | 340 | 20 | **14%** |
| C11 | 4 | 500 | 72 | 3 | 24% |
| C12 | 14 | 610 | 263 | 10 | 49% |

Source: [DUSIB occupancy report](https://www.delhishelterboard.in/occupancy-report/), parsed into `research/data/dusib_occupancy_2026-12-18.csv`.

The 10 shelters over 100% on 16 Dec were:
- Parda Bagh community hall: 46 people in 30 places.
- Delhi Gate 3329-30: 66 in 50.
- Nehru Place metro porta cabin: 65 in 50.
- AIIMS FOB gate 3 tent: 24 in 20.
- RML gate 6 tent: 24 in 20.
- AIIMS metro gate 4 tent: 23 in 20.
- Two Safdarjung gate 9 tents: 23 and 22 in 20.
- Old Yamuna Bridge tents 2 and 4: 22 and 21 in 20.

**[inference]** Pressure is concentrated in C05 (the AIIMS, Safdarjung, RML, Bangla Sahib and Nizamuddin belt) and in the Old Delhi / Yamuna divisions. The outer divisions are under-used, which matches the "people won't travel away from their work, hospital or rickshaw" finding in `01`. Moving people far is not the answer. Moving blankets, tea and tents to where people already are is.

---

## Hotspot table: street-sleeping clusters

"Verified" means the coordinates are DUSIB-published locations of shelters at that site, taken from the live occupancy detail pages. The street cluster itself sits around these points. "Estimated" means a landmark coordinate from my own knowledge that needs checking on a map. The "night 16 Dec" column sums DUSIB shelters at the site, which is a floor, not a count of people on the street.

| Cluster | Lat, lon | Status | DUSIB shelters at the site (live list) | Beds | People in reporting shelters, night 16 Dec | Why it matters |
|---|---|---|---|---|---|---|
| Yamuna Pushta / Yamuna Bazar / Old Yamuna Bridge | 28.6589, 77.2450 | verified (centroid of 9 DUSIB points) | 13 | 1,020 | 213 (11 reporting) | Shelters demolished here in 2023 ([Article 14](https://tribe.article-14.com/post/2-8-lakh-homes-demolished-in-delhi-in-2023-but-rehab-fails-as-bjp-aap-ignore-their-own-promises-court-orders-66442cca27158)); TB 85/1,000 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/37562912/)); Old Yamuna Bridge tents over 100% |
| Jama Masjid / Meena Bazaar / Urdu Park | 28.6515, 77.2361 | verified (7 points) | 9 | 400 | 134 (6 reporting) | Women's and family shelters; NHRC "permanent residents" letter ([Ommcom](https://ommcomnews.com/india-news/act-against-night-shelters-turning-into-permanent-homes-at-urdu-park-nhrc-tells-dusib-ceo/)) |
| Old Delhi Rly / Fatehpuri / Lahori Gate / Mori Gate | 28.6629, 77.2122 (points spread about 1 km; Fatehpuri is about 28.659, 77.222, estimated) | verified, spread out | 11 | 1,670 | 677 (9 reporting) | Largest single block of beds; Fatehpuri overcrowding (`01`) |
| Kashmere Gate ISBT | 28.6635, 77.2285 | verified (1 point) | 1 | 20 | not reported | People at fires outside the shelter; delayed-bus passengers ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)) |
| LNJP / Delhi Gate | 28.6417, 77.2371 | verified (3 points) | 9 | 370 | 146 (3 reporting) | Attendants in the open at LNJP gate 4; Delhi Gate shelter at 132% |
| Hanuman Mandir CP / Bangla Sahib | 28.6363, 77.2163 | verified (8 points) | 19 | 620 | 390 (16 reporting) | Gurdwara langar; tents at Bangla Sahib full |
| New Delhi Rly Stn / Ajmeri Gate / Paharganj | 28.6430, 77.2195 | estimated (the one DUSIB point, 28.6403, 77.2330, is about 1.3 km east; check it) | 1 | 50 | 13 | Bodies found near the station (`01`) |
| RML Hospital / Lady Hardinge | 28.6265, 77.2010 | estimated (the 19 tents have no coordinates on DUSIB) | 19 | 380 | 96 (6 reporting) | HC subway order; RML gate 6 tent at 120% |
| AIIMS (gates 3, 4, 5, metro, subway) | 28.5646, 77.2089 | verified (5 points) | 25 | 490 | 363 (8 reporting) | HC suo motu; tents at 115% or more |
| Safdarjung Hospital (gate 9, trauma centre) | 28.5680, 77.2058 | estimated (the only DUSIB point is at Safdarjung Airport, 28.5802, 77.2113) | 19 | 390 | 391 (9 reporting) | Fullest cluster. "Subway at AIIMS Safdarjung" is listed with **capacity 0** but held **224 people** on 16 Dec, the subway the HC ordered taken over. Gate 9 tents ran at 95–115%. |
| Nizamuddin (dargah, basti, flyover) | 28.5918, 77.2409 | verified (2 points) | 7 | 523 | 180 (2 reporting) | Bodies found in this area (`01`) |
| Sarai Kale Khan ISBT | 28.5881, 77.2563 | verified (4 points) | 10 | 700 | 347 (6 reporting) | Male recovery shelter; shelters demolished in 2023 |
| Anand Vihar ISBT / station | 28.6434, 77.3162 | verified (2 points) | 3 | 120 | 38 (2 reporting) | Separate male and female tents, 60 places; homeless women report harassment ([Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/)) |
| Okhla (Mandi, Modi Mill, Taimur Nagar) | 28.5623, 77.2800 | verified (2 points) | 5 | 160 | 72 (4 reporting) | Mandi workers |
| Azadpur Mandi | 28.7114, 77.1680 | verified (1 point, Kela Godown) | 1 | 50 | 20 | Mandi porters; one small shelter for a huge market **[inference]** |
| Lajpat Nagar | 28.5677, 77.2433 | estimated | 0 in the live list | 0 | — | Named in the brief; no DUSIB shelter by that name, so the gap needs NGO confirmation |
| Sarai Rohilla | 28.6640, 77.1860 | estimated | 0 | 0 | — | Bodies found here (`01`); no shelter by that name |
| ITO flyover | about 28.6280, 77.2410 | estimated | — | — | — | Homeless mother and infant living under the flyover ([Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/)) |
| Uttam Nagar East metro | about 28.6250, 77.0650 | estimated | (DUSIB shelter under the metro, 15 places) | 15 | 10–12 nightly | Floor sleeping, rats, no heater ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-s-shelters-a-lifeline-amidst-severe-cold-yet-lacking-essential-facilities-201767793365661.html)) |

Clusters are matched by shelter name with a regex over `research/data/dusib_shelters_live_2026-12-19.csv`, so counts may include near neighbours. A centroid is the mean of DUSIB points with valid coordinates. Treat every coordinate as a 200–500 m zone, not a doorway. **[inference]** For the demo, blur street-cluster pins to about 250 m (point 8).

---

## HIGH level: city and policy

**Courts**
- **Supreme Court (national):** in 2017 the SC said states were not spending shelter funds and favoured a CAG audit ([Economic Times](https://m.economictimes.com/news/politics-and-nation/states-not-spending-money-meant-for-urban-homeless-shelters-supreme-court/articleshow/60497526.cms); [DNA](https://www.dnaindia.com/india/report-sc-says-states-not-spending-money-meant-for-urban-homeless-shelters-suggests-cag-audit-of-govt-funds-2545799)). It later set up a committee under retired Delhi HC judge Justice Kailash Gambhir to verify shelters, and directed north Indian states to report temporary winter measures ([LiveLaw](https://www.livelaw.in/top-stories/sc-directs-north-indian-states-furnish-details-temporary-measures-implemented-house-those-without-shelter-219563)).
- **Delhi HC, suo motu, Jan 2026:**
  - On 12 Jan, CJ D.K. Upadhyaya and Justice Tejas Karia took up The Hindu's 11 Jan report on patients sleeping outside AIIMS. The bench said "Be sensitive" and asked for city-wide instructions ([The Hindu](https://www.thehindu.com/news/cities/Delhi/provide-adequate-facilities-at-night-shelters-to-protect-people-from-biting-cold-hc/article70502821.ece); [Jurisight](https://jurisight.in/articles/be-sensitive-delhi-high-court-takes-suo-motu-cognizance-of-homeless-sleeping-in-open-amid-cold-wave)).
  - On 14 Jan it ordered DUSIB to take over subways near AIIMS, RML and the Safdarjung Trauma Centre that same evening, add beds, and put up tents or pandals. It held that denying shelter violates fundamental rights and that a lack of funds is no excuse. It also had the Saket district judge convene DUSIB, MCD, DMRC, AIIMS, RML, Lady Hardinge, Safdarjung Trauma Centre, VMMC, Delhi Police, DJB and BSES for a short-term plan ([TOI](https://timesofindia.indiatimes.com/city/delhi/set-up-temporary-shelters-to-protect-homeless-visiting-hospitals-during-cold-wave-hc/articleshow/126532736.cms); [Scroll](https://scroll.in/latest/1090003/take-over-subways-provide-tents-delhi-hc-issues-order-to-protect-those-outside-hospitals-from-cold)).
  - DUSIB told the court it had more than 300 shelters and 19,000 beds, and CHD's counsel showed photographs contradicting that (TOI, same link).
- **Delhi HC, Oct 2025:** on the Shelter Home Workers Union PIL about ghost employees, the court told the government to consider acting under sections 26–28 of the DUSIB Act ([ABP](https://www.abplive.com/states/delhi-ncr/delhi-high-court-directs-probe-night-shelter-corruption-dusib-scam-ann-3035744)).
- **NHRC, Jan 2025:** a suo motu letter on Urdu Park shelters asked for an action-taken report within 7 days ([Ommcom/IANS](https://ommcomnews.com/india-news/act-against-night-shelters-turning-into-permanent-homes-at-urdu-park-nhrc-tells-dusib-ceo/)).

**Scheme status:** the Shelter for Urban Homeless (SUH) component of DAY-NULM ended with the mission on 30 Sep 2024. Over its life it built 1,995 shelters in 981 cities, with about 1.41 lakh beds. MoHUA now says homeless rehabilitation is primarily a state responsibility, with each state's Shelter Management Committee handling grievances ([PIB 30 Mar 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2246969&reg=1&lang=1); [PIB 29 Jan 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2220349&reg=6&lang=1)). I found no successor central shelter scheme.

**DUSIB Winter Action Plan 2026-27:** the full plan PDF was **not** on DUSIB's archive page as of 19 Dec 2026. Only the rescue-team list (13 vans) is posted ([PDF](https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf)). The other known specifics are 400 waterproof, fire-resistant tents for 4,000 people from 15 Nov 2026 to 15 Mar 2027 (see `01`). The live report shows what is running now: 173 tents (3,510 beds), 98 porta cabins, 82 RCC buildings, 7 temporary buildings, 10 "special drive" sites (808 beds) and 13 summer shelters with no reported occupancy ([DUSIB report](https://www.delhishelterboard.in/occupancy-report/)).

**Budget and spending:** not found in this pass. The Delhi budget line for DUSIB shelters needs a search of the GNCTD budget documents.

**Who does what (inter-agency), from the HC's 14 Jan 2026 meeting list and the sources above:**

| Agency | Role on a winter night |
|---|---|
| DUSIB | Shelters, tents, the occupancy report, contracts with shelter-management NGOs, rescue vans, the 14461 control room (`01`) |
| Shelter-management NGOs (SPYM and others) | Run shelters and rescue vans; report headcounts |
| MCD | Land, sanitation; decided to shift homeless people to shelters before summits ([Wire/Dailyhunt](https://m.dailyhunt.in/news/india/english/the+wire+english-epaper-wireng/homeless+people+in+delhi+to+be+moved+to+shelters+ahead+of+two+international+summits-newsid-n711992749)) |
| DMRC | Metro premises and subways where people sleep (AIIMS, Uttam Nagar East, Nehru Place shelters are at metro stations) |
| Hospitals (AIIMS, RML, Safdarjung, LHMC, LNJP) | Space for attendants; AIIMS Ashray camp (`01`) |
| Delhi Police | 112; unidentified bodies; also cited for harassment ([Behanbox](https://behanbox.com/2024/06/14/sleepless-on-delhis-streets-homeless-women-are-battling-a-brutal-heat-wave/)) |
| DJB / BSES | Water and power to shelters (water source is a field on every DUSIB detail page) |
| Social Welfare Dept | Rescue drives for destitute people with Apna Ghar Ashram ([Daijiworld](https://www.daijiworld.com/news/newsDisplay?newsID=1314149)) |
| Courts / NHRC | Suo motu oversight (above) |

**Disputes over cold-wave deaths:**
- CHD counts deaths from unidentified-body notices: 474 between 15 Nov 2024 and 10 Jan 2025 ([Tribune](https://www.tribuneindia.com/news/delhi/biting-cold-claims-478-lives-this-winter-in-delhi-ngo/); [Jansatta](https://www.jansatta.com/opinion/delhi-homeless-deaths-winter-2025-poor-in-night-shelter/4249911/)).
- DUSIB has denied CHD's earlier figure of 106 deaths in January ([India Today post](https://www.facebook.com/IndiaToday/posts/officials-from-the-delhi-urban-shelter-improvement-board-denied-that-deaths-have/10161830962577119/); [The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445)).
- During a Delhi minister's shelter inspection, deaths were described as homeless people who "probably" died of cold, with no injuries on their bodies ([Live Hindustan](https://www.livehindustan.com/ncr/new-delhi/story-delhi-minister-ashish-sood-inspects-night-shelters-amid-winter-crisis-201765119475370.html), snippet only).
- Policy context: the 2017 order to provide non-biomass heating in all shelters was never passed on to DUSIB ([The Patriot](https://thepatriot.in/reports/delhi-winter-of-misery-for-the-homeless-in-the-national-capital-61445)).

**Comparable programmes in other cities**
- **Uttar Pradesh:** 1,247 night shelters across the state with 9,949 people sheltered as of 27 Dec 2025 ([The Statesman](https://www.thestatesman.com/india/over-1200-night-shelters-set-up-as-up-intensifies-cold-wave-relief-measures-1503531497.html)). Lucknow's civic body had 15 permanent shelters (403 beds) and 15 temporary ones (488 beds) when people were reported sleeping in the open ([TOI Lucknow](https://timesofindia.indiatimes.com/city/lucknow/scant-shelter-homes-force-many-to-sleep-under-sky-in-biting-cold/articleshow/88699809.cms)).
- **Chandigarh:** the Municipal Corporation and Red Cross advertise free night stays (social post only, weak source: [Facebook](https://www.facebook.com/hardev1971/posts/28411238685219103/)).
- **Kolkata:** the KMC plans more night shelters but is blocked by land shortage ([News18 Bangla](https://bengali.news18.com/news/kolkata/govt-kmc-to-find-land-for-night-shelters-158439.html)).
- **[inference]** None of these cities publishes per-shelter nightly data as Delhi does. Delhi's live report is unusually open, which is the strongest argument for building Blanket Run on top of it.

---

## Data sources we can use in the demo

### DUSIB live occupancy report: yes, it is parseable

- **URL:** https://www.delhishelterboard.in/occupancy-report/ (public, no login). On 19 Dec 2026 at 01:33 the page said "Report Last Updated on Sat, 19 Dec, 2026".
- **Shape:** one HTML table, about 1.1 MB, grouped by section headers: RCC BUILDING, PORTA CABIN, TENT, TEMPORARY BUILDING, SPECIAL DRIVE, Summer Shelters. Each row has S.No, NS code, shelter name, capacity, and day and night counts for the last 7 dates (12–18 Dec). Each count carries a hover title with the reporter and time. A hidden popup per row holds the agency, division and phone numbers.
- **Totals parsed for this report:** 383 shelters, 20,900 capacity.
  - Night of 12 Dec: 6,606 people, 292 shelters reporting.
  - 13 Dec: 6,801 people, 282 reporting.
  - 14 Dec: 6,650 people, 268 reporting.
  - 15 Dec: 6,510 people, 257 reporting.
  - 16 Dec: 6,282 people, 245 reporting.
  - 17 Dec: 4,810 people, 195 reporting (partial).
  - 18 Dec: none reported yet.
- **Coordinates: not on the main page, but yes on each detail page.** `ns-detail.php?nsid=<id>` holds `lat`/`lng` JavaScript variables, which are **swapped** in the source: the variable named `lng` holds about 28.6. The page also gives status, capacity, type, cluster, purpose, area, water source, revenue district, division, a 30-day night series and contacts.
- **Extracted for this repo (phone numbers and emails removed on purpose):** `research/data/dusib_occupancy_2026-12-18.csv` (383 rows: section, NS code, name, cluster, agency, division, capacity, 7 days of day/night counts, last report stamp) and `research/data/dusib_shelters_live_2026-12-19.csv` (one row per shelter with purpose, type, status, water, area, lat/lon with the swap fixed, a coord_ok flag, and night counts for 12–17 Dec). Coordinate coverage is only 183 of 383 shelters: 164 of 173 tents, all 13 summer shelters and all 10 special-drive sites have blank or zero coordinates on DUSIB. Coordinates are also missing for 6 porta cabins, 4 RCC buildings and 3 temporary buildings. All 383 are "Active". By purpose: General 326, Families 24, Women 17, Drug addicts 4, Children 4, Recovery 3, Disabled 1, blank 4. **[inference]** Geocode tents from their names (for example "AIIMS near Metro Station Gate No.4") and have volunteers confirm the pins.
- **Caveats:**
  - Counts are self-reported by the shelter agency.
  - A blank means not reported, not zero.
  - Tents are mostly unreported.
  - Fetch politely (I used about 1 request every 2 seconds).
  - The "Get Latest Report" button POSTs to refresh the page.
  - **[inference]** For production, poll once at 11:30 am and once at 11 pm IST, cache, and never hit the detail pages more than once a day.

### Other data
| Dataset | URL | Machine-readable? | Notes |
|---|---|---|---|
| Rescue teams 2026-27 | https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf | No (phone scan, 1 page) | 13 vans, clusters 3–16, SMA, vehicle number, driver and coordinator phones. Hand-enter. |
| Winter action plan 2026-27 | not posted | — | Archive page: https://delhishelterboard.in/main/?page_id=6862 |
| Atal Canteens list | no official machine-readable list found | — | 100 announced, first 45 open. An unofficial list of 45 is at https://sarkaribakery.in/atal-canteen-yojana/ (not parsed; check against an official source) |
| Jan Ahaar / GNCTD food centres | — | — | No current list found. The 996 "GNCTD Food Centres" on the DUSIB map are undated, so don't show them as open. |
| Homeless TB study | https://pubmed.ncbi.nlm.nih.gov/37562912/ | Abstract | 85 per 1,000 active PTB |

### Not verified / open
- Exact Atal Canteen addresses and coordinates.
- Night hours of gurdwara langars.
- The DUSIB 2026-27 WAP text (shelter SOPs, timings, blanket norms).
- The Delhi budget for shelters.
- Detail on disabled and elderly people's nights.
- Whether the "fire at a shelter" mentioned by Live Hindustan caused casualties. The article does not say.
