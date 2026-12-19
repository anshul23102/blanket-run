# 06 - How NGOs actually run winter drives in Delhi (and what goes wrong)

Research for **Blanket Run**. Compiled 18 Dec 2026. Every fact carries its source URL. Where nothing could be found, the report says so (see "Gaps" at the end). Lines marked **[design inference]** are our reasoning, not sourced facts.

---

## The 12 most important product implications

1. **Count coverage per spot per night, not per person.** DUSIB's own night-shelter director said some homeless people sleep outside *because* NGOs and individuals hand out blankets on the street ([PTI via Oneindia, 2014](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html)). Many uncoordinated groups visit the same visible spots. Blanket Run needs a "this cluster was covered tonight: N items, by whom, at what time" log with a de-duplication radius (start at about 200 m per night and make it adjustable) and a warning when a run is routed to a spot that is already covered.
2. **Quiet mode for people who are asleep.** Volunteers in practice put a blanket on a sleeping person silently. They wake the person only when others are around, so the blanket is not stolen ([The Better India, NCR Blanket Distribution Drive](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/)). The drop flow should be "+1 covered (asleep)" with one tap: no photo, no name, no form. It should also have a "woke them (theft risk)" toggle.
3. **No faces, no names, and no public map of individuals.** Delhi's Rain Basera app asks citizens to photograph homeless people for rescue ([Deccan Herald, 2015](https://www.deccanherald.com/archives/now-app-comes-rescue-homeless-2164158)). Blanket Run is a distribution tool and should not do this. Log clusters (for example "Kashmere Gate ISBT flyover, ~25 people"), not individuals. Keep cluster locations visible to vetted coordinators only, so no public "free blankets here" signal draws crowds.
4. **Pull DUSIB's daily shelter occupancy. Do not try to build a live one.** DUSIB already publishes a shelter-by-shelter report of day and night occupancy for the last 7 and 30 days, with capacity, type, agency contact and map location (383 locations, capacity 20,900, 6,214 occupants last night, as of 18 Dec 2026) ([DUSIB Occupancy Report](https://www.delhishelterboard.in/occupancy-report/); [per-shelter page](http://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=96)). The report is daily, not live, and only 254 of 383 shelters reported. Show it as "last reported", and let caretakers send a one-tap "need N blankets / full tonight" update on top of it.
5. **Treat official numbers as one source, not the truth.** CHD reports that the Fatehpuri shelter (official capacity 450) has more than 600 people crammed in ([IDR, Jan 2025](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/)). DUSIB's report shows about 320 there at night ([DUSIB](https://www.delhishelterboard.in/occupancy-report/)). Let caretakers and volunteers add their own count to every shelter record, with a timestamp, next to the official figure.
6. **Shelters need blankets too, and the need recurs.** Shelters use worn-out, unwashed, "wafer-thin" blankets. There is no SOP for washing ([Hindustan Times, Dec 2024](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html)), and residents complain of lice-infested blankets ([PTI via Oneindia](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html)). Model shelters as a recurring "request" (Sahana Eden style), not a one-off drop. Add a "washed/sanitised" status for re-used items.
7. **Use item types, not just "blankets".** CHD switched to sleeping bags. Blankets are heavy, people have nowhere to store them, they give no insulation from the ground, they let wind in, they get wet with dew, and one person needs 2-3 of them ([CHD Project SleepWell](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)). The inventory should track blanket (new/used, thin/heavy), sleeping bag, ground sheet, jacket, cap/socks, and shawl/saree, so coordinators can send ground sheets with blankets.
8. **Treat quality as data.** New relief blankets range from about ₹150-200 (thin/recycled, often from Panipat) to about ₹300-375 for a heavier one ([IndiaMART listing](https://www.indiamart.com/proddetail/ngo-donation-recycled-wool-blankets-delhi-2855760065655.html?srsltid=AY6E963xHZVIOVmqesITsKpwZob2RAYXyUmAlmUkuUSSmfS_j5FarEur); [Aapke Saath Foundation](https://asf.org.in/donate-a-blanket-save-a-life/); [Facebook vendor post](https://www.facebook.com/rgbastrabipani/posts/blankets-for-donation-min-5-pcs-at-factory-rates1-thermal-single-blanket-1-kg-rs/1791717882960036/)). Record weight or grade at intake. Warn when a cluster is getting only "thin" items on a cold-wave night.
9. **Plan runs inside the real night window, next to government rescue teams.** The Winter Action Plan runs 16 rescue teams from 10 PM to 4 AM, plus a central control room, helpline and app ([ASF summary of WAP 2024-25](https://asf.org.in/delhi-governments-2025-winter-plan-for-homeless-comprehensive-efforts-to-ensure-safety-and-comfort/)). NGOs say they "coordinate closely with government vans" ([The Week/PTI, Jan 2026](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html)). Each drop screen needs a "call rescue / shelter" handoff (DUSIB helpline 14461 ([DUSIB app policy](https://delhishelterboard.in/NSC_TEST/PrivacyPolicyRainBaseraRoh.php))) for people who want to go indoors, especially the elderly and sick.
10. **The donation front door has to be dead simple and offline-friendly, because collection is WhatsApp, posters and boxes.** Goonj runs week-long collection drives in a "secured and covered space", one-day truck camps at society gates, and dropping centres ([Goonj ODZ](https://goonj.org/odz/)). RHA used office collection boxes and social media ([Wikipedia: Robin Hood Army](https://en.wikipedia.org/wiki/Robin_Hood_Army)). College NSS units use bins in the cafeteria, kept separately for clothes and shoes ([NSS DTU](https://nssdeltech.wordpress.com/our-events/previous-events-2/cloth-collection-drive/)). Blanket Run should accept "collection point X has ~N bags" by WhatsApp, SMS or a web form without an account, and print a QR poster per collection point.
11. **Do not publish distribution times or places, and keep quantities matched to the cluster's head count.** At planned community distributions, people queue and are "anxious to get their blankets" ([NDTV blog, Uday Foundation drive](https://www.ndtv.com/blog/my-life-altering-experience-1637366)). In shelters, fights break out over an extra blanket ([Hindustan Times](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html)). **[design inference]** Run sheets should carry "cluster size ≈ N, load N+10%". Unannounced, late-night drops are the default. Daytime community distributions are a separate event type that uses tokens.
12. **Close the loop on what happened, not on what was given.** StreetLink (UK) increased referrals, but an independent review found only about 5% led to housing, and many alerts could not be located ([Big Issue on the Crisis review](https://www.bigissue.com/news/housing/what-happens-when-you-refer-a-rough-sleeper-with-streetlink/)). Rain Basera has only 500+ installs and 2 reviews on Play ([Google Play: Rain Basera DUSIB](https://play.google.com/store/apps/details?id=com.dusib.renbaseranightshelter)). Measure "clusters covered before 11 PM on cold-wave nights" and "shelter requests fulfilled within 24 h", not downloads or blanket totals. Avoid feeding photo-driven vanity metrics.

---

## 1. How the groups actually run drives

### Robin Hood Army (RHA)
- A volunteer-run, "zero-funds" organisation. It does **not accept monetary donations**, only food and in-kind donations. Volunteers wear green T-shirts and are recruited mainly through Facebook and Twitter campaigns ([Wikipedia](https://en.wikipedia.org/wiki/Robin_Hood_Army); [robinhoodarmy.com](https://robinhoodarmy.com/)).
- Winter campaign (from Dec 2014, #BeRobinthisChristmas): **collection boxes in offices across India** for warm clothes and blankets, then distributed by volunteers ([Wikipedia](https://en.wikipedia.org/wiki/Robin_Hood_Army)).
- RHA posts about "Delhi Night Drives ... volunteers across all Delhi chapters" ([RHA Facebook video](https://www.facebook.com/robinhoodarmy/videos/delhi-night-drives-are-in-full-swing-rha-volunteers-across-all-delhi-chapters-ar/1066188776491092/)). It also has chapter-level Facebook groups such as "rhadelhi" posting "Blanket Drive Update" ([Facebook group](https://www.facebook.com/groups/rhadelhi/posts/3696204623790654/)).
- **Not verified:** the exact WhatsApp or Google-Form sign-up flow and the "Academy". The pages that might confirm them (Facebook groups) could not be read without logging in.

### Goonj - "Odha Do Zindagi" (ODZ), its annual winter campaign
- Asks for shawls, blankets, sweaters, socks, jackets, mufflers, gloves, boots, shoes and **sarees** ([Goonj ODZ](https://goonj.org/odz/)).
- Three intake channels: **dropping centres/offices**, **collection drives** (a secured covered venue running at least a week, with posters supplied by Goonj, and Goonj guidelines in Hindi and English), and **one-day collection camps** (a truck parked at a society gate for a few hours, where residents put material straight into the vehicle). Organisers register online first ([Goonj ODZ](https://goonj.org/odz/)).
- Bulk woollens go into curated **Winter Kits** costing about ₹2,000 per family. Goonj says money matters for "critical logistics requirements and transportation" ([Goonj ODZ](https://goonj.org/odz/)).
- Goonj routes most material to rural and disaster areas through its processing centre, so it is a **good outlet for surplus or unsorted used clothes** that are unsuitable for a street run ([Goonj blog](https://goonj.org/blog-content/join-goonjs-annual-winter-campaign/); [JKPS ODZ drive report](https://jkps.org/wp-content/uploads/Goonj-Odha-Do-Zindagi-Annual-Winter-Collection-Drive.pdf)).
- "Rahat" is Goonj's disaster-relief brand and "Vastra Samman" its clothing-dignity framing. No winter-specific Delhi street-distribution process was found under those names.

### Centre for Holistic Development (CHD) and Aashray Adhikar Abhiyan (AAA)
- CHD (director Sunil Kumar Aledia) runs **Project SleepWell**. It started in winter 2016 as a pilot across **284 homeless hotspots** in Delhi and grew to all of NCR. It is crowdfunded, and a women's SHG was being trained to stitch the sleeping bags ([CHD SleepWell](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)).
- CHD's stated reasons for **sleeping bags over blankets**: blankets are heavy, there is nowhere to store them, they give no insulation underneath, wind seeps in, one person needs 2-3, and dew makes them wet and cold ([CHD SleepWell](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)).
- In winter 2025-26, CHD reported rescuing more than 2,000 people, distributing sleeping bags, coordinating with **government vans**, and identifying abandoned buildings for temporary housing ([The Week/PTI, 4 Jan 2026](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html)).
- CHD reported 474 homeless deaths in Delhi between 15 Nov 2024 and 10 Jan 2025 ([IDR article by Aledia](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/)). The NHRC took suo motu cognisance of "474 ... within 56 days" ([NHRC release reproduced on CHD site](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)). Note that the two sources give different start dates.
- CHD and AAA are named as groups that survey shelters and "fill the gaps" ([IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/)). AAA also runs winter appeals with CHD's Aledia ([Facebook appeal](https://www.facebook.com/sanjay.kumar.39904181/posts/lets-stand-together-lets-save-liveswe-appeal-to-friends-well-wishers-and-concern/10239550117764044/)).

### Uday Foundation (and its corporate/CSR partners)
- It ran a joint winter drive with NDTV. One account describes volunteers carrying blankets to a slum cluster by the **Okhla railway tracks** at night. People queued and were "quite organized but ... anxious", and **500 blankets** were given out in one visit ([NDTV blog, Manoj Bajpayee, 2016](https://www.ndtv.com/blog/my-life-altering-experience-1637366)).
- IPL team Delhi Capitals ran a "Blanket Collection and Distribution Drive" with Uday Foundation from 16-31 Dec, an example of a **corporate collect-then-hand-to-NGO** model ([Times of India video](https://timesofindia.indiatimes.com/videos/entertainment/events/delhi/delhi-capitals-distributes-blankets-to-homeless-during-winters/videoshow/73084054.cms)).

### Small volunteer collectives (the typical model)
- The NCR Blanket Distribution Drive (IIM alumni) began with friends who pooled money, bought blankets, **hired an auto** and drove around looking for people. It later scaled to 60-70 volunteers across NCR, who raise funds in their own areas. A **single vendor gets the purchase orders and delivers to each volunteer's location**, which cut cost ([The Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/)).
- Their main stated challenge was "making sure that the help reaches only to the ones who are actually in need" ([The Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/)).
- Other recent Delhi examples: Wishes and Blessings' "6 Weeks of Warmth" (from 15 Dec, giving blankets, shawls, sweaters, caps and socks, "particularly during night hours"), and Raahgiri Foundation's **nightly patrols** with hot meals and blankets to build trust and move people into shelters ([The Week/PTI](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html)).

### College NSS units
- NSS at Delhi Technological University ran a **week-long collection** with separate bins for clothes and shoes, plus baskets in the cafeteria that filled every day. The clothes went to an NGO, not straight to the street ([NSS DTU](https://nssdeltech.wordpress.com/our-events/previous-events-2/cloth-collection-drive/)). A separate drive collected **100 new + 30 old blankets** before their camp ([NSS DTU blanket donation](https://nssdeltech.wordpress.com/nss-camp/blanket-donation/)).
- **[design inference]** NSS units are good *collection points* with a fixed handover date. Blanket Run should let them register as a collection point and schedule a pickup.

### Government (context for coordination)
- Winter Action Plan 2024-25: 200-250 pagoda tents (about 2,000 extra beds) alongside 197 DUSIB shelters (about 7,000+ capacity); **16 rescue teams, 10 PM-4 AM**; a central control room, helpline and Rain Basera app; a budget of ₹3 crore; running 15 Nov-15 Mar ([ASF summary](https://asf.org.in/delhi-governments-2025-winter-plan-for-homeless-comprehensive-efforts-to-ensure-safety-and-comfort/); [WAP PDF via IDR](https://idronline.org/wp-content/uploads/2025/01/Winter-Action-Plan-2024-25.pdf)).

---

## 2. What goes wrong in practice

| Problem | Evidence | Source |
|---|---|---|
| **Duplicate / perverse-incentive distribution** | DUSIB official: "A section sleeps outside for getting clothes and blankets from voluntary organizations." | [Oneindia/PTI 2014](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html) |
| **Theft of blankets from sleepers** | Volunteers wake the recipient if others are around "so that no one else can steal the blanket". | [The Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/) |
| **Fights over blankets** | Fatehpuri shelter "notorious for brawls - sometimes over an extra blanket"; no security at night. | [Hindustan Times, Dec 2024](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html) |
| **Crowds / anxiety at planned drops** | Queue of people "anxious to get their blankets"; children queueing. | [NDTV blog](https://www.ndtv.com/blog/my-life-altering-experience-1637366) |
| **Resale** | "Pavement dwellers sell donated blankets to buy drugs" (Patna, 2003; only the headline could be read; no Delhi-specific source found). | [Times of India](https://timesofindia.indiatimes.com/city/patna/pavement-dwellers-sell-donated-blankets-to-buy-drugs/articleshow/35155689.cms) |
| **Low quality / wrong item** | Blankets don't insulate from the ground, get wet with dew, 2-3 needed per person. | [CHD SleepWell](https://www.chdindia.org.in/project-sleepwell-for-the-homeless) |
| **Unwashed / lice** | Shelter blankets "full of lice"; no SOP for washing bedsheets, mattresses, blankets. | [Oneindia/PTI](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html); [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html) |
| **People turned away from shelters** | Denial of entry without Aadhaar; police asking shelters to record IDs. | [IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/); [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html) |
| **Informal charges in shelters** | Woman paying ₹30/day to rent a cot in Meena Bazaar shelter. | [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html) |
| **Shelters repurposed** | Shelters converted into voter centres during elections; residents forced out. | [IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/) |
| **Under-counting the need** | 2011 census: about 46,724 homeless in Delhi-NCR; civil society estimates more than 3 lakh. | [IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/) |
| **Clusters displaced by "beautification"** | Spaces under flyovers turned into parks and charging stations. | [IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/) |
| **Unpaid shelter staff** | Meena Bazaar staff unpaid for three months; 8 toilets for 300 people. | [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html) |

**Not found with a citable source** (treat as hypotheses to check with an NGO): volunteer safety at night (especially for women), police permission for night distribution, vehicle breakdowns, and sorting/storage problems at collection points. These are design risks to cover, not documented findings.

---

## 3. Existing digital tools: what each does well and what it lacks

### Rain Basera DUSIB (Android)
- **Package** `com.dusib.renbaseranightshelter`, listing dated 11 Dec 2025, **500+ installs (estimate ~933)**, no aggregate rating, **2 reviews** (both 5-star, one line each) ([Google Play](https://play.google.com/store/apps/details?id=com.dusib.renbaseranightshelter), read through the Play Store data provider on 18 Dec 2026).
- Features: find the nearest night shelter with navigation; report a homeless person for rescue; track the complaint and the action taken. It is GPS-based and Delhi-only ([Google Play](https://play.google.com/store/apps/details?id=com.dusib.renbaseranightshelter)). The 2022 privacy policy adds complaints, suggestions, "register for donation", shelter feedback and a link to the "Rain Basera Complaint Management System". Registration asks for name, mobile, email and locality, and GPS plus device ID are captured with each request ([DUSIB privacy policy](https://delhishelterboard.in/NSC_TEST/PrivacyPolicyRainBaseraRoh.php)).
- The 2015 launch version had citizens **upload a picture** of the homeless person, after which the nearest rescue team was notified ([Deccan Herald](https://www.deccanherald.com/archives/now-app-comes-rescue-homeless-2164158)).
- **Good:** an official rescue channel and a shelter locator. **Lacks:** NGO/volunteer coordination, inventory, de-duplication, any view of where blankets have already gone, Hindi-first low-literacy UX (not verified), and adoption (very low installs).

### DUSIB Occupancy Report (web)
- **Is occupancy published? Yes, but daily, not live.** "Report Last Updated on Fri, 18 Dec 2026 at 03:45:32 pm". Summary by type: 383 locations, capacity 20,900, last-night occupancy 6,214, **254 of 383 reporting**. It gives per-shelter day and night counts for the last 7 days ([DUSIB Occupancy Report](https://www.delhishelterboard.in/occupancy-report/)).
- Per-shelter pages (marked "Beta") show 30-day occupancy, capacity, type (RCC/porta cabin/tent), purpose (general/women etc.), water source, managing agency and contact, caretaker mobile and a Google Maps location ([example NS 096](http://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=96)). Many caretaker fields are blank.
- Older archives of rescue and occupancy reports also exist ([DUSIB Rescue Report 2019-20](https://delhishelterboard.in/main/?page_id=10331)). A Delhi government shelter-assessment survey was announced in 2026 ([Hindustan Times](https://www.hindustantimes.com/cities/delhi-news/delhi-govt-to-conduct-assessment-of-amenities-safety-and-outreach-of-city-s-night-shelters-101770725953317.html)).
- **Implication:** scrape or seed the shelter list from here (codes, capacity, location, type, women-only flag), and show "official occupancy as of <time>".

### Donatekart (India)
- **Product giving**: donors "buy" specific items for NGO campaigns and receive updates. It claims 10,000+ NGOs, ₹400 crore of products and 25 lakh+ donors, and runs winter blanket campaigns ("Fund your winter drive") ([Donatekart](https://www.donatekart.com/)).
- **Good:** verified NGOs, item-level giving, impact updates. **Lacks:** last-mile, night-time, spot-level coordination. It ends at delivery to the NGO.

### Goonj (process model, not an app)
- **Good:** a mature intake network (dropping centres, collection camps, Hindi/English guidelines) and processing into kits ([Goonj ODZ](https://goonj.org/odz/)). **Lacks:** no real-time street coordination. It is oriented to rural and disaster relief.
- **Not verified:** Sharing Excess, DaanUtsav (the festival itself is known, but no tooling was found), and the Feeding India/Zomato "hunger heroes" model. No usable source was retrieved in this pass.

### StreetLink (UK)
- A 24/7 website, app and phone line. A member of the public sends the location and description of someone sleeping rough, and local outreach teams (mostly at night) follow up ([Barnet StreetLink leaflet](http://barnethomes.org/wp-content/uploads/sites/5/2020/01/StreetLink-info-leaflet-2019.pdf); [One Roof Connect](https://oneroofconnect.co.uk/services/streetlink)).
- Crisis's review: referrals rose sharply in severe weather, but about **5% of referrals led to housing**, many could not be located (36% according to the search snippet), and homeless people were less satisfied with it than the public ([Big Issue](https://www.bigissue.com/news/housing/what-happens-when-you-refer-a-rough-sleeper-with-streetlink/)).
- **Lesson:** location precision and follow-up capacity matter more than volume of reports.

### Sahana Eden (open-source disaster management)
- Its Requests module: requests for items or skills are **tied to a site**, NGOs make **commitments**, and fulfilment links to **shipments**. Recurring needs are estimated from the number of families or people. Field notes from Pakistan asked for better links between inventory and requests and more visible commitment status ([Sahana Eden BluePrint/Requests](https://eden-legacy.sahanafoundation.org/wiki/BluePrint/Requests)). It also has a shelter register with capacity and current enrolment ([Sahana ShelterRegister](https://eden-legacy.sahanafoundation.org/wiki/ShelterRegister/ProjectManagement)).
- **Good:** the right data model (site → request → commitment → shipment). **Lacks:** too heavy for volunteers on phones at midnight. Copy the model, not the UI.

### Ushahidi
- Crowdsourced incident reporting and crisis mapping through web, REST API and mobile ([Acalytica DRR tools overview](https://acalytica.com/blog/open-source-disaster-risk-reduction-drr-software-projects-and-tools)). **Lesson:** multi-channel intake (including SMS) works for reporting. A public map, though, conflicts with the no-crowds and privacy needs of this problem.

---

## 4. A night in the life: a composite volunteer blanket run in Delhi

Built from the accounts above. Each step cites its basis. Times marked **[inferred]** are reasonable assumptions, not documented.

| Time | What happens | Basis |
|---|---|---|
| Days before | Collection: office boxes, college bins, society truck camp, or cash pooled and a bulk order to one vendor who delivers to the volunteer. | [RHA](https://en.wikipedia.org/wiki/Robin_Hood_Army); [NSS DTU](https://nssdeltech.wordpress.com/our-events/previous-events-2/cloth-collection-drive/); [Goonj ODZ](https://goonj.org/odz/); [Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/) |
| 6-8 PM **[inferred]** | Volunteers meet at the collection point after work, count stock, and sort usable woollens from items to pass on to Goonj. Load an auto or car. | Auto hire: [Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/) |
| 8-10 PM | Early round with hot food for trust-building (some groups); persuading people to move to shelters. | [Raahgiri via The Week](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html) |
| 10 PM-4 AM | Government rescue vans are active in this window. NGOs hand people over to vans or shelters. | [WAP via ASF](https://asf.org.in/delhi-governments-2025-winter-plan-for-homeless-comprehensive-efforts-to-ensure-safety-and-comfort/); [CHD via The Week](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html) |
| 11 PM-2 AM | Main blanket round: footpaths, flyovers, bus shelters, railway-side clusters (e.g. Okhla tracks, Nizamuddin flyover). Sleepers are covered silently, or woken if theft is a risk. | [Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/); [NDTV blog](https://www.ndtv.com/blog/my-life-altering-experience-1637366); [Oneindia](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html) |
| 2 AM+ **[inferred]** | Leftover stock goes to the nearest shelter that needs it. A Facebook or WhatsApp "drive update" post the next day. | [RHA Delhi FB group "Blanket Drive Update"](https://www.facebook.com/groups/rhadelhi/posts/3696204623790654/) |

---

## 5. Features: add vs. avoid

### Add
- **Cluster register** (name, landmark, approximate head count, typical gender/children/elderly mix, last covered time, items received this season). No individual identities. Seed it from CHD's hotspot approach (284 hotspots in the 2016 pilot) ([CHD](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)).
- **Nightly coverage lock**: a coordinator claims clusters for tonight, and other groups see "claimed by Group A, 11:20 PM". De-duplication radius of about 200 m per night **[design inference]**.
- **Quiet-drop logging**: big +1 button, a "sleeping" tag, a "woke for safety" tag, works offline and syncs later.
- **Shelter needs board** seeded from DUSIB's occupancy and shelter data, with caretaker one-tap requests and a "washed blankets needed" type ([DUSIB](https://www.delhishelterboard.in/occupancy-report/); [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html)).
- **Item taxonomy plus quality grade**: blanket thin/heavy, sleeping bag, ground sheet, jacket, accessories, sarees ([CHD](https://www.chdindia.org.in/project-sleepwell-for-the-homeless); [Goonj ODZ](https://goonj.org/odz/)).
- **Rescue handoff button**: call 14461 or the CHD helpline from a drop when someone wants a shelter. Note that people may lack Aadhaar ([IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/)).
- **Overflow route**: "send unsorted used clothes to Goonj dropping centre", so volunteers don't spend the night sorting ([Goonj ODZ](https://goonj.org/odz/)).
- **Cold-wave trigger**: when IMD declares a cold wave, push uncovered clusters to the top of the list ([The Week/PTI cold-wave definition](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html)).
- **Run safety basics** **[design inference, unsourced]**: minimum 2 volunteers per run, women volunteers paired and never sent solo, share-live-location with the coordinator, a "check-in by 2 AM" auto-alert, and vehicle and driver details recorded per run.

### Avoid
- Photographing faces, or collecting names or Aadhaar of recipients. Rain Basera's photo model fits rescue, not distribution ([Deccan Herald](https://www.deccanherald.com/archives/now-app-comes-rescue-homeless-2164158)).
- A public live map of distribution points or times. It invites crowds and repeat claimants ([Oneindia](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html)).
- Measuring success by "blankets given" or installs. Use coverage and fulfilment ([Big Issue/StreetLink](https://www.bigissue.com/news/housing/what-happens-when-you-refer-a-rough-sleeper-with-streetlink/); [Rain Basera Play listing](https://play.google.com/store/apps/details?id=com.dusib.renbaseranightshelter)).
- Accounts and forms before helping. Donors and collection points must be able to start by WhatsApp or SMS.
- Accepting unwashed used bedding for direct street or shelter distribution without a wash step ([HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html)).

---

## Gaps (not found in this pass, worth a call to an NGO)
- RHA's actual volunteer sign-up mechanics (WhatsApp group norms, Google Forms, "Academy"). The Facebook groups need a login.
- Sikh gurudwara sevadar winter blanket processes, and Rotary/Lions club drives in Delhi. No substantive source was retrieved.
- Police permission requirements for night distribution; documented incidents involving volunteer (especially women's) safety.
- Delhi-specific evidence of blanket resale (only a 2003 Patna headline was found).
- Sharing Excess, DaanUtsav tooling, Feeding India model details.
- Google Play reviews with complaints about Rain Basera: there are effectively none (2 reviews total).

### Suggested 15-minute interview questions for CHD / Raahgiri / an RHA Delhi chapter lead
1. How do you avoid visiting a spot another group covered an hour earlier?
2. What share of blankets do you think are lost, sold or taken from sleepers?
3. Do women volunteers go on night runs? With what rules?
4. Do you need or seek police permission? Has a run ever been stopped?
5. Which would you trust more: DUSIB occupancy numbers or a caretaker WhatsApp?
