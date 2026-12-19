# 10 — Analytics, data flow and reporting for Blanket Run

Compiled 19 Dec 2026 for the second iteration. Scope: who needs which numbers, an exact metric dictionary computed from our own audit events, a cheap AWS data flow, data trust, and the screens to add this weekend. No product code here.

Read against the code as it stands (`api/src/repo.ts`, `table.ts`, `cluster-store.ts`, `http.ts`, `fanout.ts`, `cold-check.ts`, `web/src/routes/Board.tsx`). Every external fact has a URL. Lines marked **[inference]** are our reasoning. Lines marked **VERIFY** were not fully confirmed.

---

## 0. Build this weekend (top 8, in order)

| # | What | Why it is first | Size |
|---|---|---|---|
| 1 | **Wire the board's outcome tiles to the real API.** The API returns `metrics: {clustersCoveredBefore11pm, clustersCoveredTonight, clustersTotal, needsMetWithin24h: {met,total}, coldWaveNight}`. `Board.tsx` reads `data.outcomes` (`clustersCoveredBefore11`, `requestsMet24h`, `requestsTotal`, `coldWave`), and `data.coverage`. The web client also calls `GET /coverage`, which has no route (the API has `GET /clusters`). Against the deployed API the outcome tiles and the "covered tonight" line never render; they only work on the mock. | The two outcome metrics from `06` are the headline of the pitch, and today they show only in demo mode. | 30 min |
| 2 | **Close the gaps in the audit log** (§3.2). Add events for `picked`, `redirected` (with the new need, if any), `stock_in` / `stock_set` (with before/after), `coverage` (copied into `EVENT#`), and `dup_warning` → `dup_skipped` / `dup_overridden`. Store `clientAt` next to the server `at` for actions that came out of the offline outbox. | Half the metric dictionary (time to pick-up, redirect success, duplicate drops prevented, stock turnover) cannot be computed from today's events. | 2 h |
| 3 | **Stop the season's data expiring mid-season.** `EVENT#` items have a 90-day TTL and `COVER#` items 60 days. A winter runs 15 Nov–15 Mar (120 nights; [Winter Action Plan via ASF](https://asf.org.in/delhi-governments-2025-winter-plan-for-homeless-comprehensive-efforts-to-ensure-safety-and-comfort/)). The season report written in March would silently lose November and December. Raise both TTLs to 400 days and archive each night to S3 (item 4). TTL deletions also arrive on the stream as `REMOVE` from `dynamodb.amazonaws.com`; every stream consumer must ignore them. | Data loss that nobody would notice until the funder report. | 15 min |
| 4 | **A nightly "close the night" Lambda** (EventBridge Scheduler, 09:00 IST, after the night ends). It reads the night's events (two `EVENT#` date partitions, filtered by night key), computes the metric dictionary, writes one `NIGHTSUM#<night>` item, writes `s3://…/nights/night=<date>/summary.json` + `events.jsonl.gz` + `district.csv`, and **seals** the night with a hash chain (§4.3). | Gives the nightly report, the season archive, the open-data source and verifiable totals from one small function. Costs about $0 (§2.3). | 3 h |
| 5 | **Hourly snapshots of unmet need.** Piggy-back on the hourly cold-check schedule: write `SNAP#<night>/<HH>` with unmet units by item, by district, open needs, active claims, clusters covered so far. | "Unmet need at 9 PM vs 2 AM" is not computable after the fact, because `remaining` is overwritten in place. | 1 h |
| 6 | **Take the live metrics off the hot path.** `/board` reads two whole `EVENT#` partitions with strongly consistent reads on every call, to compute "met within 24 h". At about 2,500 events a night that is ~400 RRU per call; 20 coordinators polling every 20 s (`POLL_MS = 20_000`) for 8 h is ~29k calls and ~11 M RRU a night (≈ $1.40/night, ≈ $170/winter at $0.125/M RRU), and latency grows as the night goes on. Cache the metrics block for 60 s per Lambda container (the same pattern as `createGetNight`), or let the hourly snapshot carry it. | The part of the analytics that would break first at 1,000 users. | 30 min |
| 7 | **Coordinator board additions + a printable night report.** Four outcome tiles with denominators and "as of" labels, a district gap table, a data-quality strip, and a `/report/<night>` page with print CSS (browser "Save as PDF"; no PDF library). §5 has the exact layout. | What the coordinator uses at 11 PM and what leadership/funders get the next morning. | 4 h |
| 8 | **Open-data export with suppression.** `GET /open/weekly.csv` and `.json`: district × week × item totals only, counts under 5 suppressed, others rounded to the nearest 5, published 7 days late, CC BY 4.0, with the seal hashes of the nights covered (§4.5). | Researchers and journalists get real numbers; nobody gets tonight's locations. | 1.5 h |

If only three get done: **1, 3, 4.**

---

## 1. Who needs which numbers, and when

| Audience | When | What they ask | Numbers we give them | Format |
|---|---|---|---|---|
| **NGO coordinator** (Rukhsana, 9 PM–2 AM) | Live, every few minutes | Who is still short? Who is carrying what? Which holds will lapse? Which clusters has nobody reached? | M1 unmet now, M7/M8 clusters covered before 11 PM, M12 holds expiring, M18 uncovered clusters, M27 stale needs | Board tiles, ranked lists, map (internal only) |
| **NGO leadership** (weekly review, fund-raising) | Weekly, and the morning after a cold-wave night | Are we reaching people early enough on the worst nights? Where is stock stuck? Are volunteers being wasted? | M6 met within 24 h, M5 time to delivery, M9/M10 duplicates, M11 redirects, M12 wasted holds, M19/M20 stock, M22 volunteer time, M24 cold responsiveness | Night report + weekly roll-up (HTML/PDF), CSV |
| **CSR funders, donors** | Per campaign, quarterly, at year-end (CSR-2 / 10BD season) | Did my blankets reach people? How many people? Where (district)? What did it cost per person? Can I put it in my CSR report? | M15 delivered-and-confirmed, M16 items per person by district, M29 cost per person, seal hashes, batch-level proof of delivery | Printable impact report, CSV for the company's CSR team |
| **DUSIB / MCD / district officials** | Daily during the Winter Action Plan; spot reports on cold-wave nights | Which shelters are short of blankets? Which districts have clusters with no coverage? Which nights fell below IMD thresholds? | M17 shelters short, M18 clusters uncovered by district, M24 nights by IMD level, M28 official vs caretaker counts | District gap table, daily CSV, optional e-mail digest |
| **Researchers, journalists** | After the fact | How did winter relief track the cold? Where were the gaps? | District × week aggregates with suppression; nights by IMD level; methodology | Open CSV/JSON + data dictionary |

### 1.1 What real Indian reporting looks like (so our exports fit it)

- **NGO impact reports report volume.** Goonj's site shows "Our Impact (April 2014 to March 2025)": about 20 million kg of material handled, about 5 million lives touched, 0.4 million person-days of work, 31,680+ community projects, 1.0 million quilts and sitting mats ([goonj.org](https://goonj.org/)). These are outputs, not outcomes. `06` already explains why counting outputs is the wrong target for street relief (StreetLink: more referrals, about 5% led to housing; [Big Issue](https://www.bigissue.com/news/housing/what-happens-when-you-refer-a-rough-sleeper-with-streetlink/)). **[inference]** Our donor report leads with outcomes (people covered early on cold nights, requests met within 24 h, confirmed by the shelter), then shows outputs (units delivered) as supporting detail.
- **CSR.** Companies over the Section 135(1) thresholds (net worth ≥ ₹500 crore, turnover ≥ ₹1,000 crore or net profit ≥ ₹5 crore) file **Form CSR-2** with the MCA. From FY 2021-22 it is an addendum to AOC-4 ([eAccountax](https://eaccountaxmanager.in/understanding-csr-2-filing-under-the-companies-act-2013/)). The annual CSR report format under the 2021 amendment rules asks, per project, for: project name, the Schedule VII item, local area (yes/no), **location (state, district)**, amount spent, mode of implementation, and, if through an implementing agency, that agency's **CSR registration number (CSR-1)**. We could not fetch the MCA PDF in this pass, so the column list is from the rules as we know them (**VERIFY** against the MCA notification of 22 Jan 2021). **What this means for us:** the funder export needs **district** on every delivery (shelters have it; clusters do not yet, see §3.2), a campaign/batch id linking stock to the funder, and the NGO's CSR-1 number on the cover page.
- **80G.** Trusts registered under 80G file **Form 10BD** (statement of donations) and issue **Form 10BE** to each donor by **31 May**. The donor fields are name, address, PAN/Aadhaar, donation type, mode of receipt and amount; late filing costs ₹200 a day ([Instafiling](https://instafiling.com/decoding-form-10bd-10be-for-income-tax-statement-of-donations-by-trust/)). Cash over ₹2,000 does not qualify (same source). **In-kind donations (blankets, clothes) do not qualify for 80G at all; only money does** ([Pledge A Smile](https://pledgeasmile.com/stories/how-80g-works-when-you-donate)). **What this means for us:** Blanket Run does not handle money (DESIGN §3) and must never store PAN or Aadhaar. "80G-ready totals" therefore means: (a) for money donations, the NGO's accounting system stays the system of record, and we provide the **use-of-funds** side (units bought with campaign X, where they went, cost per person); (b) for in-kind donors we issue a plain **acknowledgement of goods received** (item counts, date, collection point), clearly labelled "not an 80G certificate".
- **DUSIB.** DUSIB publishes a **daily** shelter-by-shelter occupancy report: 383 locations, capacity 20,900, 6,214 occupants last night, but only 254 of 383 reporting (18 Dec 2026; [DUSIB Occupancy Report](https://www.delhishelterboard.in/occupancy-report/)). Per-shelter pages show 30-day occupancy, capacity, type, purpose and managing agency ([example](http://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=96)). The Winter Action Plan runs 16 rescue teams from 10 PM to 4 AM with a control room ([ASF summary](https://asf.org.in/delhi-governments-2025-winter-plan-for-homeless-comprehensive-efforts-to-ensure-safety-and-comfort/)). **What this means for us:** officials already have occupancy. What they lack is **supply**: which shelters are short of blankets tonight and which street clusters nobody reached. Our district gap CSV should use DUSIB's own shelter codes (`ns_code` in `research/data/dusib_shelters_only.csv`) and revenue district names, so it joins to their sheet without mapping work.
- **IMD thresholds** for "nights below threshold": a cold wave in the plains is a minimum ≤ 10 °C with a departure of −4.5 to −6.4 °C, or an actual minimum ≤ 4 °C; a severe cold wave is ≤ 2 °C or a departure ≤ −6.4 °C ([IMD FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf), summarised in `03`). `cold-check.ts` stores the **forecast** (bias-corrected by −3 °C). The nightly job should also store the **observed** minimum the next morning, so reports say "forecast 4.1 °C, observed 3.2 °C" and never present a forecast as a measurement.

---

## 2. Metric dictionary

### 2.1 Notation (matches the code)

- **Night N** = 12:00 IST on date N to 11:59 IST on N+1 (`nightKey` in `night.ts`). Events for night N live in `EVENT#N` and `EVENT#N+1` (the partition key is the IST calendar date, `istDate`), filtered by `nightKey(at) = N`. Coverage for night N is `COVER#N`.
- **Before 11 PM** = `before11pm(at)` in `http.ts` (hours since noon IST < 11).
- `need_created.counts` = the units first requested. `remaining` drops **at claim time**, so `remaining` means "nobody is bringing these yet", not "not yet delivered".
- Deliveries with `overCommitted: true` are excluded from "met" (as `needsMetWithin24h` already does).
- **Cold-wave night** = `NIGHT#N.level ∈ {cold_wave, severe_cold_wave}`.
- Events marked **(new)** depend on §3.2.

### 2.2 The metrics

| ID | Metric | Exact definition | Who | Goodhart risk / how it misleads | Public? |
|---|---|---|---|---|---|
| M1 | **Unmet now (units)** | Σ over open needs Σ items max(0, `remaining[i]`). Show beside it **undelivered** = Σ (`requested` − `delivered`), because units already claimed count as "met" in M1. | Coord | Looks solved the moment someone claims, even if the claim later expires. Always show it with M12. | No (live) |
| M2 | **Unmet at 21:00 / 23:00 / 02:00** | M1 read from `SNAP#N/21`, `/23`, `/02` **(new, item 5)**. Headline: "unmet fell from X at 9 PM to Y at 2 AM". | Lead, officials | Caretakers may stop updating after midnight, so a fall can be silence, not delivery. Show "needs updated in the last 3 h" beside it. | District level only |
| M3 | **Time to first claim** | Median and p90 over needs created on N of (first `claimed.at` for that need − `need_created.at`). | Lead | Shelters that post at 8 PM vs 1 AM differ; split by hour posted. | No |
| M4 | **Time to pick-up** | Median of (`picked.at` − `claimed.at`) per claim **(new event `picked`)**. Long values predict expiries. | Coord, lead | — | No |
| M5 | **Need → delivery time** | Per need: `metAt` (first moment max(delivered, received) ≥ requested for every item) − `need_created.at`. Report median and p90 for met needs, and the count still unmet. | Lead, funders | The median of met needs hides the ones never met; always print the unmet count next to it. | Weekly, district |
| M6 | **% requests met within 24 h** | Cohort = needs created on night N. Met = `metAt − created ≤ 24 h`. Report only once the whole cohort is at least 24 h old ("matured"), as met / cohort. Show still-open needs as "in progress", not as failures. | All | Today's code divides by every need seen in the last two IST days, including needs only 2 h old, and drops older ones, so the ratio swings during the night. Gaming: a caretaker asking for less. `requested` is frozen at `need_created`, so lowering `remaining` later does not make a need "met"; keep it that way. | Yes (district × week) |
| M7 | **Clusters covered before 11 PM** | Distinct `clusterId` in `COVER#N` with `before11pm(at)`, over active register clusters (non-simulated, `approxCount > 0`). Headline only on cold-wave nights. | All | **Token drops**: one blanket logs the cluster as covered. Pair with M8. Also the register may miss new spots, so the denominator undercounts reality; print "of N known spots". | District × week, suppressed |
| M8 | **Adequately covered before 11 PM** | Clusters where Σ (blanket + sleeping bag + jacket) logged before 11 PM ≥ 0.8 × `approxCount`. | Lead, funders | `approxCount` is a guess; show it as "≈". Rewards inflating counts in the register, so register edits must be logged and reviewed. | District × week |
| M9 | **Duplicate-drop rate** | Coverage records on N with another coverage record **earlier the same night** within 200 m (`NEARBY_KM`), ÷ all coverage records on N. Computable today from `COVER#N`. | Coord, lead | A busy spot may truly need two groups; show units vs `approxCount` before calling it waste. | Rate only, city level |
| M10 | **Duplicate drops prevented** | `dup_warning` events followed within 15 min by `dup_skipped` from the same device, and the units carried on to another spot **(new)**. Today the 200 m check runs **after** the coverage is written (`postCoverage` returns `alreadyCovered`), so nothing was prevented. The warning must appear when the run is opened, before the drop. | Lead, funders | Counting warnings inflates it; count only skips. | City level |
| M11 | **Redirects and waste avoided** | Redirects = `redirected` events **(new)**. Success = the redirected units delivered to a different need within 3 h (`delivered` with `redirectFrom = claimId`). Units saved = Σ qty of successful redirects. | Lead, funders | Rewarding redirects rewards over-claiming. Report redirect success, not the number of redirects. | City level |
| M12 | **Holds expired (wasted holds)** | `expired` / `claimed` on N, and unit-hours locked = Σ qty × 45 min (`CLAIM_HOLD_MINUTES`). Live tile: holds expiring in under 10 min. | Coord, lead | Never per volunteer in public; per group only internally. | No |
| M13 | **Claim conflicts** | HTTP 409 `claim_failed` by reason (`stock`, `need_filled`, `need_closed`), from logs or the EMF metric `ClaimConflicts` (`04`). | Ops | High `need_filled` shows a hot need, not misbehaviour. | No |
| M14 | **Over-committed deliveries** | `delivered` with `overCommitted: true` ÷ all `delivered`. Units arrived after the need shrank. | Lead | — | No |
| M15 | **Delivered vs confirmed** | Per need, 12 h after the last delivery: gap = Σ delivered − Σ received (`received` event). Confirmation rate = needs with a `received` event ÷ needs with a `delivered` event. | Funders, lead | A missing confirmation is usually a busy caretaker, not a loss. Label it "not yet confirmed", never "missing". | Rate, district × week |
| M16 | **Items per person by district** | Σ blankets received (or delivered if unconfirmed, flagged) in district D over the week ÷ people served in D, where people = Σ over shelters max nightly `peopleTonight` + Σ over covered clusters `approxCount`. Shelters join to district via `shelters.json`; clusters need a `district` field **(new)**. | Officials, funders | The denominator mixes counted and estimated people. Publish both parts separately. | Yes |
| M17 | **Shelters short tonight** | Shelters with an open need where `remaining.blanket > 0` at the 23:00 snapshot; plus "blankets per occupant" = blankets received this season ÷ DUSIB night occupancy (latest). | Officials | DUSIB occupancy is a day old and 129 of 383 shelters do not report; mark those "no official count". | Yes (shelters are public facilities) |
| M18 | **Clusters with no coverage, last 3 nights** | Register clusters with no `COVER#` record on N, N−1, N−2, grouped by district. | Officials, coord | — | District count only |
| M19 | **Stock on hand and nights of cover** | Σ `available` per point ÷ mean nightly outflow (claimed − expired) over the last 3 nights. | Coord, lead | A point with no outflow looks like infinite cover; show "not moving" instead. | No |
| M20 | **Stock turnover per point** | Weekly units out ÷ mean units on hand. Needs `stock_in` events **(new)**, because `putStock` overwrites `available` with no event. | Lead | — | No |
| M21 | **Dwell time at point** | Mean days from `stock_in` to `claimed`, FIFO by item. | Lead | Approximate; there is no lot tracking. | No |
| M22 | **Volunteer time** | Per volunteer per night: the union of [claimed.at, delivered.at] intervals (overlapping claims merged); summed over volunteers. Report total volunteer-hours per night and per group. | Lead, funders | **Never** build per-person leaderboards: they push people to rush at night (unsafe, and `06` notes volunteer safety is unresolved). | Totals only |
| M23 | **Active volunteers** | Distinct `volunteerId` (opaque Cognito sub) in claim or coverage events on N. | Lead | — | Totals only |
| M24 | **Coverage vs cold** | Per night: M7, M8 and units delivered per 100 people, plotted against observed minimum temperature and IMD level. Season table: nights by IMD level, with mean coverage. | All | Only one winter is a small sample; do not claim causation. | Yes |
| M25 | **First response on cold-wave nights** | Time of the first coverage or delivery after 18:00 on cold-wave nights. | Lead, officials | — | City level |
| M26 | **Ground sheets on wet nights** | ground_sheet ÷ blanket delivered on nights with `wet = true`. CHD: blankets give no insulation from the ground and get wet with dew ([CHD](https://www.chdindia.org.in/project-sleepwell-for-the-homeless)). | Lead | — | City level |
| M27 | **Data freshness** | Open needs with no update for > 6 h; age of the DUSIB report; `NIGHT#` `stale` flag; time since the last event at all. | Coord | — | No |
| M28 | **Official vs caretaker gap** | Per shelter: (caretaker `peopleTonight` − DUSIB night occupancy) ÷ DUSIB, when both are under 24 h old. Fatehpuri: about 320 official vs 600+ reported by CHD ([IDR](https://idronline.org/article/urban/the-toll-of-coldwaves-on-urban-homeless-populations/)). | Officials | Not an accusation either way; present as "two sources". | Yes, aggregated by district |
| M29 | **Cost per person kept warm** | (Σ unit cost of items delivered, from `stock_in.unitCost` **(new)**, + logistics spend entered per night) ÷ people adequately covered (M8 headcounts) + shelter residents served. In-kind items valued at a stated market rate (₹150–375 per blanket, `06`) and shown as a separate line. | Funders | Cheapest cost per person rewards thin blankets. Always show the item mix (thin/heavy, sleeping bags) beside it. | Campaign level |
| M30 | **Woke-for-theft share** | Coverage records with `wokeForTheft` ÷ all coverage records. A safety signal for coordinators. | Coord | — | Never |

### 2.3 Never shown publicly (and not to funders)

Anything that locates people or can be used to find tonight's drops:
- cluster names, landmarks and coordinates, and any per-cluster, per-night count;
- coverage times and routes;
- volunteer ids, per-volunteer counts, claim timelines per person;
- token codes;
- small counts at women/children shelters, or any women/children/elderly flag below district level.

`06` documents why: people sleep out to collect NGO blankets, queues form, fights break out ([Oneindia/PTI](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html); [HT](https://www.hindustantimes.com/cities/delhi-news/no-end-to-problems-at-night-shelters-in-delhi-101734371395229.html)). Volunteer ids are pseudonymous but still personal data under the DPDP Act 2023 **[inference]**, so they stay internal.

---

## 3. Data flow on AWS

### 3.1 Recommendation: the simplest option that does all four jobs

**Keep DynamoDB as the only system of record. Add one nightly Lambda and one hourly snapshot. Skip Firehose/Glue/Athena for now.** At one city's volume, the season's events are about 150 MB of JSON. A stream pipeline would cost more effort than the data is worth. Because every analytic number is derived from the append-only event log, Athena can be added later by pointing it at the S3 archive, with no change to the app.

```
                         (hot path, unchanged)
 PWA / Telegram ──▶ API Lambda ──TransactWrite──▶ DynamoDB  BlanketRun
                                                  │  NEED# CLAIM# POINT# COVER# NIGHT#
                                                  │  EVENT#<ist-date>/<iso>#<uuid>   (append-only, TTL 400 d)
                                                  │
              Streams (NEW_AND_OLD_IMAGES) ───────┼──▶ fan-out Lambda ──▶ AppSync Events /board, /vol
                                                  │        (ignores TTL REMOVEs)
 EventBridge Scheduler                            │
   hourly ──▶ cold-check Lambda ──▶ NIGHT#N  +  SNAP#N/<HH>  (unmet by item & district, clusters covered)
   09:00 IST ─▶ close-night Lambda ──reads EVENT#N, EVENT#N+1, COVER#N, SNAP#N/*, NIGHT#N
                     │
                     ├─▶ NIGHTSUM#N item (metric dictionary for the night + seal root)  ──▶ /board "last night", /report/N
                     └─▶ S3 analytics bucket (Block Public Access, SSE-S3, versioned, Object Lock governance 400 d)
                           nights/night=N/events.jsonl.gz     raw, canonical, sealed
                           nights/night=N/summary.json        all metrics
                           nights/night=N/district.csv        district × item, internal
                           open/week=YYYY-Www/district.csv    suppressed, 7-day lag ──▶ GET /open/weekly.csv
                                                              (served via the API or CloudFront; never the raw prefix)
 later (optional): Glue table over nights/  ──▶ Athena ad-hoc SQL for researchers / multi-city
```

How it covers the four needs:
- **(a) Live board numbers:** computed in the `/board` handler from the open needs, active claims and tonight's coverage (already done), with the 24 h metric cached for 60 s (item 6). The previous night's `NIGHTSUM` gives the "last night" comparison at no cost.
- **(b) Nightly report:** `NIGHTSUM#N` + `/report/N`.
- **(c) Open-data export:** a weekly roll-up of the `NIGHTSUM` items with suppression applied (§4.5).
- **(d) Printable donor report:** an HTML route that reads `NIGHTSUM` items for a date range and campaign, printed to PDF from the browser.

### 3.2 Changes to the event log this needs

| Gap in today's code | Fix |
|---|---|
| `markPicked` writes no event. | Add `picked {claimId, needId, item, qty}` to the same update (make it a 2-item transaction). |
| Redirects are stored only as `redirectedAt` on the claim (`fanout.ts`); the new run is published but not recorded. | Add `redirected {claimId, fromNeedId, toNeedId?, reason}` in `markRedirected`'s transaction. When the volunteer claims the new run, the claim carries `redirectFrom`. |
| `putStock` overwrites `available` with no event, so intake, turnover and cost cannot be computed. | Split into `stock_in {pointId, item, qty, source: individual \| csr \| purchase \| goonj, campaignId?, unitCost?, grade: thin \| heavy \| used}` and `stock_set {before, after, reason}` for corrections. |
| Coverage lives in `COVER#` with a 60-day TTL, outside the event log. | Also write a `coverage {coverageId, clusterId, items, asleep, wokeForTheft, groupId}` event in the same transaction. |
| The 200 m check runs after the drop is saved. | Run it when the volunteer opens a cluster run (`GET /clusters` already returns `nearbyCoveredTonight`) and log `dup_warning`, then `dup_skipped` or `dup_overridden` from the client. |
| Actions from the offline outbox are stamped when they reach the server. A delivery made at 10:40 PM and synced at 11:20 PM misses "before 11 PM". | Send `clientAt` with each outbox action. Store both. Use `clientAt` for outcome metrics when it lies between the claim time and the server time; otherwise use `at` and flag it. |
| Clusters have no district. | Add `district` (and optionally a ward) to `CLUSTER#`. District-level reports are impossible without it. |
| `need_reduced` is also emitted when a need goes **up**. | Rename to `need_updated` with `before`/`after`, or add `direction`. |
| `received` is per need, not per delivery. | Accept optional `claimIds` on confirm, so a funder batch can be traced to a confirmation. |
| No campaign link. | `stock_in.campaignId` is carried onto claims (`claim.campaignId` copied from the point's lot, FIFO) so that "Company X's 500 blankets" can be traced to districts. |

Volume check: each extra event is one more item in an existing transaction. A transactional write costs 2 WRU per KB ([DynamoDB pricing](https://aws.amazon.com/dynamodb/pricing/on-demand/)), so events add about a quarter to write cost, a few cents a winter.

### 3.3 Cost for one city, one winter

Assumptions **[inference]**: 120 nights; 50 active shelters, 300 clusters, 500 volunteers; about 2,500 events a night (150 needs, 600 claims, 600 pick-ups, 550 deliveries, 50 expiries, 150 confirmations, 300 coverage records, plus warnings) → **300k events, about 0.6 KB each, about 180 MB raw for the season**. Prices are the US East list prices on the AWS pages (Mumbai is usually within 10–25%; **VERIFY** in the calculator).

| Option | Pieces | Season cost | Notes |
|---|---|---|---|
| **A. Nightly Lambda → `NIGHTSUM` item + S3 JSON/CSV (recommended)** | Scheduler, 1 Lambda, 1 bucket | **≈ $0.05** | ~400 RRU a night to read the night (48k RRU ≈ $0.006); 120 Lambda runs fit the free tier; < 200 MB in S3 ≈ $0.005/month. No new service types, so nothing new to unblock on the Free plan. |
| B. Streams → Lambda → Firehose (Parquet, dynamic partitions) → S3 → Glue → Athena | +Firehose, Glue table, Athena workgroup | ≈ $0.50–1 | Firehose bills in 5 KB increments: 300k × 5 KB ≈ 1.4 GB × $0.029 ingest + $0.018 Parquet conversion + $0.02 dynamic partitioning ≈ $0.10 ([Firehose pricing](https://aws.amazon.com/firehose/pricing/)). Athena $5/TB with a 10 MB minimum per query ≈ $0.00005 a query ([Athena pricing](https://aws.amazon.com/athena/pricing/)). Cheap in money but 4 more resources, a small-files problem (buffers flush every ≤ 15 min), schema drift handling, and Free-plan availability of Firehose and Glue is **VERIFY**. |
| C. Kinesis Data Streams for DynamoDB → Firehose | +KDS stream | ≈ $45–120 | A provisioned shard runs ~$11/month around the clock, plus $0.10 per million change-data-capture units ([DynamoDB pricing](https://aws.amazon.com/dynamodb/pricing/on-demand/)). Built for far more traffic than ours. Not worth it. |
| D. DynamoDB incremental export to S3 + Athena | PITR + export | ≈ $1–2 | Needs PITR ($0.20/GB-month; the table is well under 1 GB) and $0.10/GB per export. The output is item-change DynamoDB JSON, awkward for metrics. **Turn PITR on anyway** as the disaster-recovery story; do not use it as the analytics feed. |

The real cost risk is not the pipeline but **reading the event log on every board poll** (item 6): ≈ $170 a winter, and growing latency, if left as is.

**Do not use QLDB** for the tamper-evident ledger: AWS ended support on 31 Jul 2025 ([InfoQ](https://www.infoq.com/news/2024/07/aws-kill-qldb/)). A hash chain over the event log (§4.3) does the same job for free.

### 3.4 Concurrency and scale notes (for "1,000 users at once")

- **Writes**: all of a night's events land in one or two `EVENT#<date>` partitions. DynamoDB allows about 1,000 WCU per second per partition; at 1,000 users, peak writes are tens per second. Fine. If a second city is added, partition by `EVENT#<city>#<date>`.
- **Reads**: no analytics query may scan or read a whole event partition on the hot path. Live numbers come from open needs (`GSI1 NEEDS#open`), active claims (sparse `GSI2`) and `COVER#N` (one partition per night, a few hundred items). Everything historical comes from `NIGHTSUM`/`SNAP` items or S3.
- **Exactly-once totals**: streams are at-least-once, so any counter kept by the fan-out Lambda can double-count on retry. Live counters, if added, are labelled "approx."; the 09:00 recompute from the event log is the number of record.
- **Late events**: actions synced after 09:00 belong to a sealed night. They are written normally (their `at`/`clientAt` puts them in night N), and the next run issues an **amendment** (`NIGHTSUM#N` v2 with `amends: v1`, new root). Sealed objects are never overwritten; S3 versioning + Object Lock keep v1.

---

## 4. Data quality and trust

### 4.1 Official vs caretaker counts
- Always show both, each with its source and age: "DUSIB: 320 (कल / yesterday 3:45 PM)" and "Caretaker: 410 (आज 9:12 PM)". Never average them, and never pick one silently. Officials can trust a number they can trace to their own report.
- For priority, use the larger of the two when both are under 24 h old **[inference: safe direction for relief, like the −3 °C forecast correction]**, and say so on the card.
- M28 tracks the gap over the season. A shelter where the caretaker is consistently far above DUSIB is a finding to share with DUSIB, not an error to fix.

### 4.2 Showing uncertainty and staleness
- Street counts are estimates: always "≈ 40", never "40". In reports, give clusters as ranges (±25% **[inference]**) and say they are estimates.
- Every number on every screen carries an age label. Rules: under 1 h, no label; 1–6 h, amber "2 घंटे पुराना / 2 h old"; over 6 h, grey and struck through on the board; the DUSIB report is always "कल / yesterday" with its timestamp. A simulated value keeps its `simulated` tag (DESIGN anti-goal 3).
- Ratios always show the denominator ("7/12 spots"), and matured vs in-progress cohorts for M6.
- When the forecast fetch failed (`stale: true` on the night), the cold banner says so.

### 4.3 Audit-trail integrity: append-only + a nightly hash chain
1. **Append-only by permission.** The API and fan-out roles get `PutItem`/`TransactWriteItems` on `EVENT#*` keys but no `UpdateItem`/`DeleteItem` there: an IAM deny with `dynamodb:LeadingKeys` matching `EVENT#*` (**VERIFY** that the `StringLike` pattern works with your key names). TTL is the only deleter, and it is set past the season.
2. **Seal each night.** At 09:00 the close-night Lambda reads night N's events, sorts them by `SK` (`<iso>#<uuid>`), serialises each with sorted keys (canonical JSON), and computes `h_0 = root(N−1)`, `h_i = SHA-256(h_{i−1} ‖ canon(e_i))`. It writes `root(N)`, the event count and the headline totals into `NIGHTSUM#N`, and the raw `events.jsonl.gz` to S3 under Object Lock.
3. **Publish the roots.** Each night's root goes into the night report footer, the open-data CSV and the donor PDF. Anyone holding the archive can recompute the chain and every total. Changing one past event breaks every later root. Optionally post the weekly root somewhere outside our control (a public Git commit) **[inference]**, so we cannot quietly rewrite our own history either.
4. Do not chain per write: a single "last hash" item would make every claim contend on one key and undo the concurrency work in `repo.ts`.

### 4.4 Reconciling delivered vs confirmed
- Four states per delivery: **delivered** (volunteer tapped), **confirmed** (caretaker's `received` covers it), **disputed** (received < delivered after 12 h, or caretaker taps "not received"), **unconfirmed** (no response after 24 h; usually a busy caretaker).
- Funders see **confirmed** as the headline and **delivered** as a second number, with the share confirmed. Street coverage cannot be confirmed by a third party; it is reported as "logged by volunteer" and never mixed into the confirmed total.
- A dispute opens a coordinator task (call the caretaker; check whether the units went to another need by mistake). The resolution is a new event, never an edit.
- The caretaker's confirm screen pre-fills the expected count ("12 कंबल आए?" with [−][+]), so confirming is one tap and a different count is two (`07` rules 2 and 9).

### 4.5 Open data: suppression rules
- Grain: **district × ISO week × item**, plus city × night × IMD level. No cluster, no shelter-night (shelter-week totals for shelters are fine: they are public facilities and DUSIB already publishes their occupancy).
- Suppress any cell under 5 ("<5"), and round the rest to the nearest 5. The "less than 5" rule is the common public-health default, though it is a rule of thumb rather than a guarantee ([Wilkinson et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7501321/)).
- **Complementary suppression**: if one cell in a row is suppressed and the row total is published, suppress a second cell (or the total), so the hidden cell cannot be recovered by subtraction. Differencing across releases is a known attack on suppressed tables ([Loyola review](https://ecommons.luc.edu/cgi/viewcontent.cgi?article=1016&context=math_facpubs)). Never publish the same table at two overlapping grains.
- Publish 7 days late, so the data cannot point anyone to tonight's or tomorrow night's drops.
- License: CC BY 4.0 for our data. Attribute DUSIB data using the [Government Open Data License – India](https://www.data.gov.in/Godl) attribution template where we republish it.
- Ship a short data dictionary (the "Public?" column of §2.2) and the seal roots with every file.

---

## 5. Screens to add this weekend

### 5.1 Coordinator board (laptop; dense is fine, still bilingual)
- **Outcome row (4 tiles, top, next to the cold banner):**
  1. *अभी कमी / Unmet now*: units by item icon, and "undelivered" in small type (M1).
  2. *11 बजे से पहले / Spots covered before 11 PM*: "7/12 (5 पूरे / 5 fully)" (M7, M8). Turns red after 10:30 PM on a cold-wave night if under 50%.
  3. *24 घंटे में पूरी / Requests met in 24 h*: matured cohort "18/22", plus "4 in progress" (M6).
  4. *समय खत्म हो रहा / Holds expiring < 10 min*: count, click to filter "On the way" (M12).
  Each tile has an "as of" time and a denominator.
- **"Tonight so far" strip** under the tiles: three small numbers from the snapshots, "9 PM 420 → 11 PM 260 → now 140 units short" (M2). Text plus numbers, not a chart.
- **District gap table** (new tab next to the map): rows = districts; columns = open need units, shelters short (M17), clusters not reached tonight / in 3 nights (M18), active claims, stock within the district. Sorted by gap. Filters: item, women/children only, show cold-wave nights only.
- **Data-quality strip** (bottom, collapsible): needs not updated > 6 h, deliveries unconfirmed > 12 h, shelters with no DUSIB report, DUSIB vs caretaker gap > 25% (M27, M28, M15).
- **"Last night" link** to `/report/<yesterday>`.

### 5.2 Night report `/report/<night>` (leadership; printable)
- Header: date, IMD level, forecast vs observed minimum, wet/fog.
- Outcome block: M7/M8, M6, M5 (median and p90, with count unmet), M2 (unmet at 9 PM / 11 PM / 2 AM).
- Operations block: M9/M10 duplicates, M11 redirects, M12 expired holds, M14 over-commits, M22 volunteer-hours, M26 ground sheets on wet nights.
- Supply block: stock by point with nights of cover (M19).
- District table, the reconciliation counts (§4.4) and the seal root in the footer.
- Print CSS: A4, black on white, no map.

### 5.3 Season view (leadership, funders)
- **Scatter: observed minimum temperature (x) vs % spots covered before 11 PM (y)**, one dot per night, coloured *and shaped* by IMD level (`07` rule 4). The single chart that answers "did we show up on the worst nights?".
- **Small multiples by district**: nightly unmet units at 11 PM over the season, one mini line per district on a shared y-axis.
- **Table of nights by IMD level**: count of nights, mean M7, mean M6, units delivered.
- Filters: date range, district, item, campaign.

### 5.4 Funder impact report `/impact?campaign=<id>&from=&to=` (printable)
- Page 1: "Your N blankets: X confirmed received at Y shelters in Z districts; W used for street coverage on K cold-wave nights." Cost per person (M29) with the item mix beside it. Districts as a table (for the CSR "location (state, district)" field), the NGO's CSR-1 number, period.
- Page 2: per-district and per-night tables, method notes, the definitions used, and the seal roots of every night covered.
- A clear line: "In-kind goods acknowledgement; not an 80G certificate."
- No photos of people, no cluster names, no maps of spots.

### 5.5 Shelter caretaker (low-literacy; follow `07` strictly)
- No charts. One card: icon + big number + Hindi word: "आज मिले 🧣 40 (Received today)", "रास्ते में 🧣 12 (On the way)", "अभी चाहिए 🧣 8 (Still need)". Each with a 🔊 button.
- The confirm-received stepper from §4.4.
- A "last updated" age on their own need, so they know when to send a fresh count.
- Light theme, buttons ≥ 56 px, no map (`07` rule 11).

### 5.6 Volunteer
- No metrics on their own performance. Only "this spot was covered at 10:40 PM by another group, ≈ 200 m" *before* they go, with [Skip / आगे बढ़ें] and [Still go / फिर भी जाएँ] (feeds M10).

---

## 6. Open questions to settle with an NGO (15 min)
1. Would you show "cost per person" to donors, and at what blanket valuation for in-kind items?
2. Is 0.8 × estimated head count the right bar for "adequately covered", given CHD's 2–3 blankets per person?
3. Which would a CSR team accept as proof of delivery: caretaker confirmation alone, or confirmation plus our sealed log?
4. Do district officials want the gap table as a daily e-mail at 11 PM, or a link they open?
5. How late can the open data be (7 days?) and still be useful to journalists during a cold wave?
