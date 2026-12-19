# 08 - Real-world integrations: plugging Blanket Run into Delhi's existing systems

Researched 19 Dec 2026, 01:30-02:30 IST. Earlier files already cover the DUSIB control room and 14461, the Rain Basera app, the IMD cold-wave rules, Open-Meteo, DPDP basics, 80G and CSR Schedule VII (`01`, `02`, `03`, `06`). This file adds **how to connect** to each system. Every fact has a URL.
- **[tested]** means I fetched the URL from this machine during this session and saw the result.
- **[unverified]** means a secondary or unconfirmed source.

**Principle:** Blanket Run is a supply layer. It **hands off** to emergency services (it never "integrates" with 112), **reads** official feeds, **links out** to maps and payments, and **exports** reports. No government system in this list offers a write API to third parties.

---

## 1. Integration table

| System | How to connect | Demo now? | Launch path (with an NGO partner) | URL |
|---|---|---|---|---|
| **112 ERSS** (police, fire, ambulance) | No public API. Use a `tel:112` link plus a "copy SOS text" button (lat/long, landmark, what you see). Android's Emergency Location Service sends the caller's location to 112 automatically | Yes (tel: link) | Same. Ask Delhi Police / ERSS to recognise NGO volunteers. No API is expected | [112.gov.in](https://112.gov.in/), [Times Now on ERSS-112 Delhi](https://www.timesnownews.com/mirror-now/in-focus/article/erss-112-now-dial-112-for-emergency-response-from-police-fire-brigade-ambulance-in-delhi/495927) |
| **Delhi Police women's line 1091 / Himmat Plus** | `tel:1091`. Himmat Plus is a separate app with its own SOS; link to its Play Store page. No API | Yes | Recommend that women volunteers install Himmat Plus during onboarding | [delhipolice.gov.in](https://delhipolice.gov.in/) **[tested]**: lists 112, 1930, 1064, 1091. [APKPure listing of com.dp.himmat](https://apkpure.net/himmat-plus/com.dp.himmat) |
| **Women Helpline 181** | `tel:181`. Integrated with ERSS-112 and Childline 1098 | Yes | Same | [PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1910101) |
| **CATS ambulance 102** (Delhi) | `tel:102`. Backup lines 7291000071/78/93/94 | Yes | Same | [cats.delhi.gov.in](https://cats.delhi.gov.in/) **[tested]** |
| **Childline 1098** | `tel:1098` (integrated with 112 / 181) | Yes | Train volunteers: a child alone at night means 1098, never "take the child home" | [Childline India](https://www.childlineindia.org/a/about/childline-india), [PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1910101) |
| **Elderline 14567 / Delhi Police senior citizens 1291** | `tel:` links | Yes | Same | [Elderline post](https://www.instagram.com/p/DEbum5wS2OR/), [GKToday on 1291](https://www.gktoday.in/delhi-police-launches-mobile-app-senior-citizens/) **[secondary]** |
| **Tele-MANAS 14416** (mental health) | `tel:14416` | Yes | Same | [telemanas.mohfw.gov.in](https://telemanas.mohfw.gov.in/home), [findahelpline](https://findahelpline.com/countries/in) |
| **DUSIB control room** (14461, 011-23378789, 011-23370560, email) | `tel:` links. Prefilled `mailto:dusibnightshelter@gmail.com` with a structured report. Rain Basera app has no API | Yes | MoU or letter with DUSIB: a daily emailed or shared "unmet needs" report, then a formal data-sharing request | [DUSIB circular 14.11.2025](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf), [WAP 2025-26](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf) |
| **DUSIB occupancy report** | Public HTML page, about 1.1 MB, one table row per shelter. No CSV or API. Scrape it **once a day**, keep counts and capacity only, drop phone numbers | Yes **[tested]** | Ask DUSIB for a JSON or CSV export or a nightly email. Until then, a polite daily scrape | [delhishelterboard.in/occupancy-report/](https://www.delhishelterboard.in/occupancy-report/) |
| **NDMA SACHET CAP feed** (IMD fog, cold-wave and rain alerts) | Public RSS index per state, `rss_delhi.xml`, plus CAP 1.2 XML per alert via `FetchXMLFile?identifier=`. No key | Yes **[tested]** | Poll every 10-15 min from EventBridge. No sign-up seen | [Delhi feed](https://sachet.ndma.gov.in/cap_public_website/rss/rss_delhi.xml), [All-India feed](https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml) |
| **IMD API** (city forecast, district warnings, nowcast) | REST JSON. Returned `401 {"error":"API key missing"}` without a key **[tested]**. You must ask IMD for access (older docs say IP whitelisting) | No (no key in 48 h) | Write to IMD for a key with a static egress IP (NAT gateway or Elastic IP). Use station 42182 (Safdarjung) and the Delhi district warning IDs | [API reference](https://api.imd.gov.in/public/api_reference.html) **[tested]**, [API doc PDF](https://mausam.imd.gov.in/Forecast/marquee_data/API_doc.pdf) |
| **Open-Meteo** (forecast and air quality) | REST, no key | Yes **[tested]** | Non-commercial free tier. A commercial or CSR deployment may need a paid plan **[verify the terms]** | [air-quality API](https://air-quality-api.open-meteo.com/v1/air-quality?latitude=28.61&longitude=77.21&current=pm2_5,us_aqi) |
| **CPCB real-time AQI** (via data.gov.in) | `api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69` with `filters[city]=Delhi`. Free key from a data.gov.in sign-up. The public sample key returns 10 records | Yes **[tested]**: 413 Delhi pollutant rows, hourly | Register your own key | [data.gov.in](https://data.gov.in/) |
| **Delhi Open Transit Data** | `otd.delhi.gov.in` now redirects to `delhi.transportstack.in` (a JavaScript app). GTFS needs a sign-up | No | Low value: runs happen by car, scooter or foot at night, when buses are thin | [delhi.transportstack.in](https://delhi.transportstack.in/) **[tested redirect]** |
| **Google Maps** | URL `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG&travelmode=two-wheeler&dir_action=navigate`. Free, no key | Yes | Same | [Maps URLs docs](https://developers.google.com/maps/documentation/urls/get-started) **[tested]** |
| **Apple Maps** | `https://maps.apple.com/?daddr=LAT,LNG&dirflg=d` | Yes | Same | [Apple Map Links](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/MapLinks/MapLinks.html) |
| **OsmAnd / any app** | `geo:LAT,LNG?q=LAT,LNG(Label)` lets Android offer every installed maps app | Yes | Same | [RFC 5870](https://www.rfc-editor.org/rfc/rfc5870) |
| **OSM tiles + OSRM / Nominatim demo servers** | Allowed for light, non-commercial use: at most **1 request per second**, a real User-Agent, attribution | Demo only | Self-host OSRM or Valhalla on a Delhi extract, or use Amazon Location | [OSRM demo policy](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) **[tested]**, [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) **[tested]** |
| **Amazon Location Service** (Maps, Places, Routes) | AWS SDK. Available in **ap-south-1 (Mumbai)** and ap-southeast-2 (Sydney). Pay per request; new accounts get up to $200 Free Tier credit | Yes (stretch) | Best fit inside the AWS story: geocode landmarks, route-matrix for redirects | [Endpoints](https://docs.aws.amazon.com/general/latest/gr/location.html) **[tested]**, [pricing](https://aws.amazon.com/location/pricing/) **[tested]** |
| **Mappls (MapmyIndia)** | REST and SDK with an API key. Best Indian address and POI data. Also sold on AWS Marketplace | No (sign-up and KYC) | Consider for landmark geocoding of Indian addresses | [developer.mappls.com](https://developer.mappls.com/), [AWS Marketplace](https://aws.amazon.com/marketplace/seller-profile?id=seller-puia4hzokmwrq). Free tier **[unverified]** |
| **UPI** | Deep link `upi://pay?pa=<NGO VPA>&pn=<NGO name>&am=<amount>&cu=INR&tn=<note>`, plus a QR code of the same string. Money goes straight to the NGO | Yes (display only) | Use the NGO's own merchant VPA or QR. The app never touches the money | [NPCI UPI](https://www.npci.org.in/what-we-do/upi/product-overview) (the linking spec PDF is only on NPCI's site, **[unverified]**) |
| **Razorpay / Cashfree** | The NGO's own Payment Page or Payment Link. Link out to it | No | The NGO applies (KYC, 12A/80G documents). Razorpay's standard fee is 2% + GST; UPI on POS is 0% | [Razorpay pricing](https://razorpay.com/pricing/) **[tested]** |
| **80G / 12A receipts** | The NGO issues them and files Form 10BD; donors get Form 10BE. The app only links to the NGO's receipt | No | Show "80G available: yes/no" on the NGO profile | [TheGSTCo 80G guide](https://thegstco.com/blogs/compliance/section-80g-deduction-complete-guide-to-tax-benefits-on-charitable-donations). New-Act section number **[unverified]** |
| **CSR (Companies Act s.135, CSR-1)** | Export a "CSR utilisation pack" (CSV + PDF): items bought, delivered where, when, photos of the stock only | Mock export | NGO needs CSR-1 registration (12A + 80G, typically 3-year track record) | [VakilKaro CSR-1](https://www.vakilkaro.com/blogs/csr-1), [StartupStation](https://startupstation.in/services/ngo-csr--1-filing/) **[secondary]**. Schedule VII in `03` |
| **NGO Darpan** | Store the NGO's Darpan Unique ID on its profile as a trust signal. No public API | Field only | Check IDs by hand on the portal | [ngodarpan.gov.in](https://ngodarpan.gov.in/) |
| **Goonj** | 21 Delhi-NCR dropping centres, published as an HTML list. Import them as collection points (address and hours only) | Yes (seed list) | Partner MoU: Goonj Delhi processing centre as a bulk source | [goonj.org/dropping-centres](https://goonj.org/dropping-centres/) **[tested]**, [ODZ campaign](https://goonj.org/odz/) |
| **Robin Hood Army** | No API. Zero-funds, chapter-run, volunteers are students and young professionals | No | Chapter lead joins as a coordinator. Uses only "items", never money | [robinhoodarmy.com](https://robinhoodarmy.com/) **[tested]** |
| **Telegram** | Bot API (already in the design). Share links `https://t.me/share/url?url=..&text=..` | Yes | Same | [Telegram share links](https://core.telegram.org/widgets/share) |
| **WhatsApp (no API)** | `https://wa.me/?text=<urlencoded run sheet>` lets the coordinator paste into existing groups | Yes | WhatsApp Business API later (Meta verification, see `02`) | [WhatsApp click-to-chat](https://faq.whatsapp.com/5913398998672934) |

---

## 2. What to build this weekend (10 features)

1. **"Emergency" sheet on every run card and on the cluster screen.** Big buttons by situation, not by agency: *Not responding / very cold → 112*, *Child alone → 1098*, *Woman in danger → 112 / 1091 / 181*, *Smoke or angithi in a closed space → open the air, then 112*, *Needs a shelter bed → DUSIB 14461 / 011-23378789*. Each button is a `tel:` link plus a "Copy what to say" text in Hindi: location, landmark, count, what you see. **Label: "Blanket Run does not call for you."**
2. **SOS text builder.** Builds "स्थान: <landmark>, <lat,lng>, Google Maps link; लोग: ~N; हालत: …". The volunteer reads it out on 112, or pastes it into WhatsApp or SMS. No data is sent to any agency by us.
3. **Live SACHET alert banner.** A Lambda polls `rss_delhi.xml` every 15 minutes and parses the CAP `event`, `severity`, `districtNames`, `expires` and the Hindi/English headline. It raises the "Run Night" level on *Cold Wave*, *Cold Day*, *Dense Fog*, *Rain*. Show the official text with a source link.
4. **DUSIB occupancy sync (daily).** Scheduled scrape of the occupancy report. Store per shelter: NS code, type, capacity, last-night count, reporting yes/no, timestamp. Show "Official: 37/60 last night (DUSIB, as of 18 Dec 15:45)" next to our own need. **Do not store the HRC, agency or caretaker names and phone numbers on that page.**
5. **Smog layer.** CPCB station AQI via data.gov.in (key) or Open-Meteo air quality (no key). Shows "PM2.5 210, give masks with blankets" and raises priority for elderly and children on severe-AQI nights.
6. **"Navigate" buttons.** Google Maps (`travelmode=two-wheeler`, `dir_action=navigate`), Apple Maps, and `geo:` (OsmAnd, Mappls or any app). Plus a "share route to group" `wa.me` / `t.me/share` link. No routing API is needed for the demo.
7. **Collection-point seed.** Goonj's 21 Delhi-NCR dropping centres plus the 996 Delhi government food centres, imported as candidate pickup points with hours. Each is labelled "source: goonj.org, not a partner unless confirmed".
8. **Donate panel that never holds money.** Each NGO profile has a UPI deep link and QR (its own VPA), a link to its own Razorpay or Cashfree page, "80G: yes/no", and the Darpan ID. After delivery, show the donor "₹300 = 1 blanket delivered at shelter X, 19 Dec 23:40" (a link, not a receipt).
9. **Report exports.** One click each:
   - (a) a DUSIB nightly "unmet needs" CSV/PDF, also sent as a prefilled `mailto:`
   - (b) a CSR utilisation pack: items, quantities, dates, shelters, counts only
   - (c) an NGO donor update

   Columns follow the Goonj- and DUSIB-style counts listed in section 3.6.
10. **Volunteer safety and consent onboarding.** A DPDP-style notice in Hindi, consent tick, and a stated retention period (e.g. "your phone number is deleted 90 days after the season"). A "Delete my data" button. Women volunteers are prompted to install Himmat Plus. A hypothermia checklist card links to `tel:102` / `tel:112`.

---

## 3. Detailed findings

### 3.1 Emergency and helplines

**112 ERSS.** Delhi Police launched ERSS-112 as one number for police, fire and ambulance ([Times Now](https://www.timesnownews.com/mirror-now/in-focus/article/erss-112-now-dial-112-for-emergency-response-from-police-fire-brigade-ambulance-in-delhi/495927)). The "112 India" app has an SOS button and a SHOUT feature that alerts nearby registered volunteers when women or children are at risk ([NewsBytes](https://www.newsbytesapp.com/news/india/delhi-just-got-a-single-emergency-helpline-112/tldr); [Rohtak Police post on registering in the 112 India app](https://www.facebook.com/rtkpolice/)) **[secondary]**.
- The 112.gov.in site is a JavaScript app and publishes **no developer API** **[tested; nothing found]**.
- Android's Emergency Location Service now sends the caller's location to 112 automatically when 112 is dialled ([LinkedIn post](https://www.linkedin.com/posts/anand-sridharan-a157415_activating-android-emergency-location-service-activity-7409515327727779840-n5T0); [Udaipur Times, UP 112](https://udaipurtimes.com/technology/explained-android-emergency-location-service-google/cid18127686.htm)) **[secondary]**.
- **Conclusion:** a `tel:112` link from a phone is the best integration that exists, because the OS adds the location. Don't build any "send to 112" feature. It would be fake.

**Delhi Police.** The homepage emergency strip lists **112** (police emergency), **1930** (cyber crime), **1064** (vigilance) and **1091** (women in distress) ([delhipolice.gov.in](https://delhipolice.gov.in/), **[tested]**).
- **Himmat Plus** (package `com.dp.himmat`): on SOS it sends location plus audio and video to the Delhi Police control room ([APKPure](https://apkpure.net/himmat-plus/com.dp.himmat), [NBT relaunch story](https://navbharattimes.indiatimes.com/metro/delhi/other-news/lg-delhi-police-launched-updated-himmat-app/articleshow/62812474.cms)) **[secondary]**.
- The senior citizens' line is **1291**, and Delhi Police's senior-citizen app has an SOS tied to it ([GKToday](https://www.gktoday.in/delhi-police-launches-mobile-app-senior-citizens/)) **[secondary]**.

**Women Helpline 181** gives 24-hour emergency and non-emergency response. The government decided to integrate it with **Childline 1098** and **ERSS-112** ([PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1910101)).

**CATS (Centralised Accident and Trauma Services, GNCTD):** toll-free **102**, plus round-the-clock lines 7291000071, 7291000078, 7291000093 and 7291000094 ([cats.delhi.gov.in](https://cats.delhi.gov.in/), **[tested]**). In Delhi, 108 is not the CATS number **[unverified; I did not find a 108 listing for Delhi]**. Use 102, or 112, which routes ambulances.

**Others:**
- **Elderline 14567** ([post](https://www.instagram.com/p/DEbum5wS2OR/), [JustDial listing](https://www.justdial.com/Delhi/Helplines-For-Senior-Citizen-in-New-Delhi/nct-10246976)) **[secondary]**.
- **Tele-MANAS 14416** ([Tele MANAS](https://telemanas.mohfw.gov.in/home), [findahelpline](https://findahelpline.com/countries/in)).
- **DUSIB 14461** and control-room landlines: see `02` section 3.3. Whether 14461 works this winter is still **[unverified]**, so show the landlines too.

**Delhi Sarkar apps.** The Rain Basera app (`com.dusib.renbaseranightshelter`) has no API (see `06`). There is no public "Delhi Sarkar" super-app API **[not found]**. Deep-link to the Rain Basera Play Store page in the "report someone sleeping outside" flow, so that DUSIB's own system gets the rescue report.

**What a volunteer should press:**

| Situation | Press | Say / do (Hindi card) | Source |
|---|---|---|---|
| Shivering hard, confused, slurred speech, very sleepy (hypothermia) | **112** (or 102) | Move them out of the wind. Dry layers and blanket, head covered. Warm sweet drink only if fully awake. No alcohol. Then 14461 for a shelter bed | [CDC hypothermia](https://www.cdc.gov/natural-disasters/psa-toolkit/recognizing-hypothermia.html) (in `01`) |
| Unconscious or not responding | **112** immediately | Check breathing. Recovery position. Stay until help arrives. Do not give fluids | CDC as above. ERSS routes ambulances ([Times Now](https://www.timesnownews.com/mirror-now/in-focus/article/erss-112-now-dial-112-for-emergency-response-from-police-fire-brigade-ambulance-in-delhi/495927)) |
| Child alone at night | **1098** (or 112 if in danger) | Stay nearby and visible. Don't take the child anywhere yourself. Note the landmark | [Childline](https://www.childlineindia.org/a/about/childline-india) |
| Woman being harassed or in danger | **112**, then 1091 / 181 | Don't confront alone. Share location. Women volunteers: Himmat Plus SOS | [Delhi Police](https://delhipolice.gov.in/), [PIB 181](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1910101) |
| Angithi or brazier smoke in a closed tent or room; headache, vomiting, drowsiness | Get everyone into fresh air, then **112** | Never sleep with a brazier inside. Deaths from braziers are reported every January | [IANS, 15 brazier deaths Jan 2024](https://ianslive.in/deadly-winters-traditional-braziers-claim-15-lives-in-delhi-in-january-so-far--20240130103905) (in `01`), IMD CO warning (in `03`) |
| Fire | **112** (fire is routed through ERSS; 101 also works **[unverified for 2026]**) | Move people away and upwind | [Times Now](https://www.timesnownews.com/mirror-now/in-focus/article/erss-112-now-dial-112-for-emergency-response-from-police-fire-brigade-ambulance-in-delhi/495927) |
| Healthy but sleeping outside and wants a bed | **14461** / 011-23378789 or the Rain Basera app | DUSIB rescue van (10 pm-4 am) | `02`, `03` |
| Elderly person stranded | 112, or 1291 / 14567 | | as above |
| Visibly in mental distress (not in danger) | 14416 | | Tele-MANAS |

### 3.2 Official data feeds

**DUSIB occupancy report** ([delhishelterboard.in/occupancy-report/](https://www.delhishelterboard.in/occupancy-report/), **[tested 19 Dec 2026, 01:33]**):
- **Format.** One HTML page of about 1.1 MB with about 386 `<table>`s, one block per shelter. Each block has:
  - S.No., NS code, location, group (cluster)
  - three contacts: HRC, agency, division
  - a "View more details" link to `ns-detail.php?nsid=N`
  - capacity
  - day and night counts for the last 7 days (`NA` where not reported)
- **Header and summary.**
  - The header reads "Report Last Updated on Sat, 19 Dec, 2026 at 01:33:57 am". The previous file saw "18 Dec 2026 at 03:45:32 pm", so the page regenerates several times a day.
  - The summary table by type: RCC building 82 locations / 9,586 beds; porta cabin 98 / 5,830; special drive 10 / 808; temporary building 7 / 580; **tent 173 / 3,510**; summer shelters 13 / 586. **Total 383 / 20,900.**
  - The "Occupancy Summary" row shows night occupancy rising from 4,705 (12 Dec) to 6,888 (16 Dec) and 6,856 (17 Dec). "Report Received" rose from 195 to 284 shelters.
- **Programmatic fetch.** Yes, with a plain GET (no login, no CAPTCHA seen). Parse it with an HTML parser keyed on the NS-code blocks.
- **Rules for us.**
  - Fetch at most a few times a day with an identifying User-Agent.
  - Store counts only.
  - **Don't copy the named contacts and mobile numbers** that appear on the page. It is public, but republishing it is a DPDP and harassment risk; link to the source instead.
  - Show "reporting: 284 of 383" so nobody reads missing reports as zero.

**NDMA SACHET (CAP).**
- **Delhi feed:** `https://sachet.ndma.gov.in/cap_public_website/rss/rss_delhi.xml`. **All India:** `.../rss_india.xml`. Each item links to `FetchXMLFile?identifier=<id>`, which returns a **CAP 1.2** `<cap:alert>` **[tested]**.
- **What the alerts contain.** The sample Delhi alert has sender `IMD-New-Delhi`, event "Very Dense Fog", severity "Extreme", `event_type` "nowcast", and a `districtNames` parameter ("Central, East, New Delhi, North, …"). Area is given as LGD district codes, with a polygon URL (`FetchPolygonXMLFile`).
- **Language and timing.** Headlines come in English or Hindi. The Delhi feed's most recent items were fog nowcasts from 9 Nov 2026 and rain nowcasts from 30 Oct 2026.
- **Cold-day and cold-wave items do appear in the All-India feed**, e.g. "Cold day to Severe Cold Day conditions…" for UP districts and "Cold Wave and Ground frost…" for Rajasthan.
- **Gotcha:** the server returns HTML-wrapped feed markup, and a HEAD request got 403. Use GET, parse the links, then fetch each CAP XML.
- **Subscribe:** no sign-up needed to poll. A push subscription (for alerting agencies) is **[unverified]**.
- An unofficial JSON wrapper exists ([india-disaster-alerts-api](https://india-disaster-alerts-api.vercel.app/), in `03`). Don't depend on it.

**IMD API** ([reference](https://api.imd.gov.in/public/api_reference.html), **[tested]**):
- **Endpoints:**
  - City forecast: `/api/v1/cityforecast?id=42182` (Safdarjung), 7 days of max/min, departures from normal and forecast text
  - `cityforecastloc`, `current_wx`
  - `districtnowcast`, `stationnowcast`
  - `districtwarning?id=` (day 1-5 warning codes), `subdivisionwarning`
  - `aws_data`, `sunmoon`
- **Access:** a call with no credentials returned **HTTP 401 `{"error":"API key missing"}`** on 19 Dec 2026. Access now needs an IMD-issued key; older docs and issues describe IP whitelisting ([API doc PDF](https://mausam.imd.gov.in/Forecast/marquee_data/API_doc.pdf), [Open-Meteo #887](https://github.com/open-meteo/open-meteo/issues/887)).
- **Process [unverified detail]:** email IMD (the contact is in the API doc PDF) with the organisation, purpose and a static IP. Expect days to weeks.
- **For the demo:** Open-Meteo plus SACHET cold-day and cold-wave CAP items is the honest substitute. Label it.

**Air quality.**
- **CPCB via data.gov.in:** resource `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`, "Real time Air Quality Index from various locations", run by MoEFCC / CPCB, updated 2026-12-18T20:02Z.
  - A Delhi filter returned **413 rows**. Each row is station × pollutant (PM2.5, PM10, NO2, SO2, CO, OZONE, NH3) with min/max/avg, lat/long and `last_update` "19-12-2026 01:00:00". Example: Commonwealth Sports Complex PM2.5 avg 210 **[tested]**.
  - Needs a free data.gov.in API key; the published sample key works for testing but is capped at 10 records per call.
- **Open-Meteo air quality** (no key) returned PM2.5 101.5 and US AQI 158 for central Delhi at 20:00 UTC **[tested]**. It is modelled, so prefer CPCB stations.

**data.gov.in in general:** REST `api.data.gov.in/resource/<id>?api-key=&format=json&filters[..]=` ([data.gov.in](https://data.gov.in/)). Useful extra datasets to look for: night shelters under NULM-SUH, the PM-SVANidhi vendor list for local procurement **[not checked]**.

**Delhi Open Transit Data:** `otd.delhi.gov.in` now redirects to **delhi.transportstack.in**, a JavaScript app **[tested]**. GTFS static and realtime (DTC/cluster buses) need a sign-up **[unverified]**. Not useful for night runs; skip.

### 3.3 Maps and navigation

- **Google Maps URLs** ([docs](https://developers.google.com/maps/documentation/urls/get-started), **[tested]**):
  - Format: `https://www.google.com/maps/dir/?api=1&destination=28.6563,77.2410&travelmode=two-wheeler&dir_action=navigate`.
  - `dir_action=navigate` starts turn-by-turn when the origin is the device location. `travelmode` accepts driving, walking, bicycling, two-wheeler and transit. No key, no cost.
  - The best default for Delhi: Google knows the lanes and the two-wheeler mode.
- **Apple Maps:** `https://maps.apple.com/?daddr=LAT,LNG&dirflg=d` (driving; `w` = walking) ([Apple Map Links](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/MapLinks/MapLinks.html)). Apple's newer `maps.apple.com/directions?destination=` form also resolved (HTTP 200) **[tested; parameters unverified]**.
- **`geo:` URI** ([RFC 5870](https://www.rfc-editor.org/rfc/rfc5870)): `geo:28.6563,77.2410?q=28.6563,77.2410(Jama%20Masjid%20steps)`. Android shows a chooser (OsmAnd, Organic Maps, Mappls, Google). OsmAnd's own URL scheme page is a JavaScript page **[not read]**.
- **OSM routing and geocoding:**
  - The OSRM demo server is for "reasonable, non-commercial" use only, **≤1 request per second**, with no uptime guarantee ([wiki](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server), **[tested]**). A sample Delhi route call returned JSON **[tested]**.
  - Nominatim: **absolute maximum 1 request per second**, an identifying User-Agent, attribution, and ODbL share-alike ([policy](https://operations.osmfoundation.org/policies/nominatim/), **[tested]**).
  - At launch: self-host OSRM or Valhalla on a Geofabrik northern-zone or Delhi extract (one small EC2 instance), or use Amazon Location.
- **Amazon Location Service:** Maps, Places, Routes, Geofences and Trackers endpoints exist in **ap-south-1** (`routes.geo.ap-south-1.api.aws`) and also in **ap-southeast-2** ([AWS endpoints](https://docs.aws.amazon.com/general/latest/gr/location.html), **[tested]**). Pricing is per 1,000 requests. Since 15 Jul 2025 new accounts get up to **$200 Free Tier credits** usable on it ([pricing](https://aws.amazon.com/location/pricing/), **[tested]**). Useful for:
  - `CalculateRouteMatrix` when choosing which volunteer to redirect
  - geocoding landmark text from Telegram ("AIIMS subway")
- **Mappls (MapmyIndia):** India-specific APIs and SDKs ([developer.mappls.com](https://developer.mappls.com/), [about.mappls.com/api](https://about.mappls.com/api/)), also on [AWS Marketplace](https://aws.amazon.com/marketplace/seller-profile?id=seller-puia4hzokmwrq). The pricing page didn't load for me; the free tier is **[unverified]**. Its Indian address and POI data is likely the strongest for landmark search **[opinion]**.
- **Which works best for Delhi lanes:**
  - For turn-by-turn on the volunteer's phone: hand off to **Google Maps** (two-wheeler).
  - For our own ranking and redirect maths: straight-line distance is fine for a demo; at launch, Amazon Location or self-hosted OSRM.
  - Leaflet + OSM tiles for the board, as decided. Follow the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/) **[not fetched; same OSMF family]**.

### 3.4 Money (the app never holds money)

- **UPI:**
  - Intent / deep link `upi://pay?pa=ngo@bank&pn=NGO%20Name&am=300&cu=INR&tn=Blanket%20Run%2019Dec`, encoded as a QR code for desktop. Most UPI apps open it on Android. On iOS, use the QR code, or `tez://` / `phonepe://` style app schemes **[unverified per app]**.
  - Since 2024-25, UPI apps flag or limit collect requests to personal (non-merchant) VPAs with large amounts **[unverified]**. So the NGO should use a **merchant or business VPA** from its bank or gateway, which also gives it reconciliation.
  - NPCI's UPI pages: [product overview](https://www.npci.org.in/what-we-do/upi/product-overview). The ecosystem page returned a stub **[tested]**.
- **Gateways:** Razorpay's standard platform fee is **2% + GST** per successful domestic transaction; UPI and RuPay debit on POS are 0% ([razorpay.com/pricing](https://razorpay.com/pricing/), **[tested]**). Cashfree's NGO page 404'd **[not verified]**. Both onboard NGOs with KYC (PAN, registration certificate, 12A/80G); the NGO owns the account. Blanket Run links to the NGO's Payment Page.
- **80G / 12A:**
  - Donations qualify only with the NGO's 80G registration. Cash above ₹2,000 is not deductible (`03`).
  - The NGO files **Form 10BD** (statement of donations) and issues **Form 10BE** certificates to donors **[from general knowledge, unverified here]**.
  - The **Income-tax Act, 2025** replaces the 1961 Act from 1 April 2026. I could not confirm the new section number that replaces 80G **[unverified]**. So write "80G (or equivalent under the Income-tax Act, 2025)" and let the NGO enter its registration number.
- **CSR:**
  - The company's board-approved CSR policy funds an **implementing agency** that has filed **Form CSR-1** with MCA. Agencies are a Section 8 company, registered trust or society with **12A and 80G**, and usually a **3-year track record** ([VakilKaro](https://www.vakilkaro.com/blogs/csr-1), [StartupStation](https://startupstation.in/services/ngo-csr--1-filing/); one source calls 12A/80G "recommended", [Compliance Control](https://www.compliancecontrol.in/csr-1-registration/)) **[secondary; check Rule 4 of the CSR Policy Rules 2021 on mca.gov.in]**.
  - Winter relief fits Schedule VII item (i) (poverty) and item (xii) (disaster relief) (`03`).
  - **How a CSR team actually buys blankets:** it either (a) grants money to the NGO against a proposal and budget, or (b) buys from a vendor and has the NGO distribute. Either way it needs a **utilisation certificate**, distribution evidence and photos.
  - **Blanket Run's role:** the delivery ledger *is* the distribution evidence. Export it per funder or project tag.
- **NGO Darpan (NITI Aayog):** the portal issues a Unique ID that ministries and many CSR teams ask for ([ngodarpan.gov.in](https://ngodarpan.gov.in/)). No API; store the ID as a field.
- **FCRA:** any foreign contribution needs FCRA registration or prior permission, received only in the designated SBI New Delhi Main Branch FCRA account (2020 amendment) ([fcraonline.nic.in](https://fcraonline.nic.in/), **[site did not respond; unverified]**). The app must not route foreign donors to an NGO's UPI unless the NGO says it is FCRA-registered. Add an "Indian donors only" note by default.
- **Rule for the app:** never collect, pool or escrow money. Show only the NGO's own payment rails, and link the "what your money did" story to delivery events. Robin Hood Army is a **zero-funds** organisation ([robinhoodarmy.com](https://robinhoodarmy.com/), **[tested]**), so the app must work perfectly with **no money features at all**.

### 3.5 Partner networks and onboarding

- **Goonj:**
  - The "Odha Do Zindagi" winter campaign collects woollens, blankets and sarees through **dropping centres, collection camps and drives**, with guidelines in Hindi and English ([goonj.org/odz](https://goonj.org/odz/), **[tested]**).
  - The dropping-centres page lists **"Delhi & NCR (21 centres)"**, e.g. Karkardooma (9 am-6 pm daily) and Mayur Vihar Phase 2 (call first) ([goonj.org/dropping-centres](https://goonj.org/dropping-centres/), **[tested]**). Camps are managed through [crm.goonj.org/collection-camp](https://crm.goonj.org/collection-camp/).
  - **Onboarding:** Goonj is a processing hub, not a last-mile distributor in our sense. Treat its centres as *sources*; a partnership means a "bulk pickup" agreement.
- **Robin Hood Army:** started in Delhi in Aug 2014. 266,900 "Robins" across 406 cities by 2020-24. Chapters are run by friends and colleagues, mostly students and young professionals ([robinhoodarmy.com](https://robinhoodarmy.com/), **[tested]**). **Onboarding:** one chapter lead becomes a coordinator, and volunteers join by invite link. No money features.
- **Uday Foundation, CHD / Aashray Adhikar Abhiyan, SPYM:** see `06`. SPYM appears as the HRC and agency on many DUSIB shelters in the occupancy report **[tested]**, so it is a natural first shelter-side partner.
- **Gurudwara langars** (e.g. Bangla Sahib) and **DU NSS units** (e.g. [DTU NSS blanket drive](https://nssdeltech.wordpress.com/nss-camp/blanket-donation/), in `06`): both are volunteer and food sources. Onboard through the unit's programme officer, with a college letter. No API **[process unverified]**.
- **Delhi Police community policing** (e.g. "Eyes and Ears", Yuva) **[unverified; not researched this pass]**. More realistic: register each run's area beat with the local police station on big drives, and keep the 112 hand-off.
- **Generic onboarding flow for an NGO (realistic):**
  1. Coordinator signs up and enters the NGO's name, Darpan ID (optional), 80G yes/no, UPI or payment link.
  2. Admin verifies by phone call (manual).
  3. Coordinator invites volunteers by link or QR.
  4. Shelter caretakers are added per DUSIB NS code; the caretaker confirms with a one-time code.
  5. An MoU / letter is needed only for DUSIB data-sharing and for CSR funders.

### 3.6 Analytics, open-data norms and DPDP

**What each side reports:**
- **DUSIB:** per-shelter capacity and day/night occupancy, reporting count, rescue counts (see the [rescue reports archive](https://delhishelterboard.in/main/?page_id=10331), in `06`).
- **NGOs and CSR funders:** items distributed by type, number of people reached, locations and dates, photos, utilisation certificate.
- **CSR:** companies report CSR in the annual report and the CSR-2 filing; impact assessment applies to larger projects **[secondary/general knowledge; verify in CSR Rules 2021]**.
- **Export columns:** `date, night_level, shelter_ns_code|cluster_id, item, qty, people_count_estimate, delivered_by_org, confirmed_by(role), confirmed_at`. Never names.

**Open data:** India's **National Data Sharing and Accessibility Policy (NDSAP, 2012)** underpins data.gov.in and the Government Open Data License **[NDSAP page on data.gov.in returned 404 to my fetch; unverified URL]**. Publish only aggregated, de-identified data:
- shelter-level counts per night
- cluster counts at ward or H3-cell level, delayed by 24 hours

Never publish live street-cluster locations (anti-goal: it would make people targets).

**DPDP Act 2023 / Rules 2025** (detail in `03` §C4). Obligations for Blanket Run as a data fiduciary for **volunteer and caretaker** data:
- an itemised notice in Hindi and English
- free, specific consent with withdrawal as easy as giving it
- purpose limitation and erasure when the purpose ends
- reasonable security safeguards
- breach notice to the Data Protection Board and to affected people
- a grievance contact
- **no tracking or behavioural monitoring of children**

Most obligations apply from about **13 May 2027** ([dpdprules.org](https://dpdprules.org/rules/10)), i.e. **before** winter 2027-28. Beneficiaries: counts only, so no personal data. Partner NGOs that use the app are joint or separate fiduciaries for their own volunteers; a short data-processing agreement covers that **[design recommendation]**.

---

## 4. Gaps to close before launch
- An IMD API key and its process (email IMD with a static IP).
- The DUSIB data-sharing letter: ask for a CSV or JSON of the occupancy report and NS codes.
- Whether 14461 still works.
- The section that replaces 80G in the Income-tax Act, 2025, and the exact CSR-1 rule text.
- Mappls free tier.
- Open-Meteo commercial terms if a CSR sponsor pays.
- Whether NPCI limits large P2P collect requests (decides whether the NGO must have a merchant VPA).
