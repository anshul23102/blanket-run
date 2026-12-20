# Blanket Run

**Gets donated blankets to the Delhi night shelter that is out of them tonight, without two volunteers driving to the same one.**

Built solo by TeamBreezy for AWS Winter Hacks (WeMakeDevs × AWS), 17–20 Dec 2026.

**Live app (no sign-in): <https://main.d380llrm3jsq1m.amplifyapp.com>** (opens in Hindi; tap **Try the demo**)
**Telegram bot (live): <https://t.me/BlanketRunDelhi_bot>** (`@BlanketRunDelhi_bot`). It answers: send `30 kambal chahiye, 8 bachche hain` and it replies with a confirm card (Bedrock reads the message, code checks every number). A chat that is not linked to a shelter gets a demo card and nothing is saved; a linked chat saves a need only after the caretaker taps Yes. Checked on the live bot on 20 Dec 2026 ([docs/TELEGRAM-DEMO.md](docs/TELEGRAM-DEMO.md)). **WhatsApp:** the same logic is built and tested behind Meta's webhook but **not deployed or connected** (it needs the owner's Meta credentials: [docs/WHATSAPP-SETUP.md](docs/WHATSAPP-SETUP.md)).

**Trust and limits:** [as built](docs/AS-BUILT.md) · [claims ledger](docs/CLAIMS.md) · [safety rules and their tests](docs/SAFETY-RULES.md) · [what the AI may and may not do](docs/AGENT-BOUNDARIES.md) · [who built what, AI tools used](CONTRIBUTIONS.md) · [what happens when something fails](docs/RESILIENCE.md) · [demo runbook](docs/DEMO-RUNBOOK.md) · [how the ranking works](docs/HOW-RANKING-WORKS.md) · [what past winners did](docs/PAST-WINNERS-ANALYSIS.md)

**Judge this in 90 seconds:** (1) open the live app and tap **Try the demo**, no sign-in; (2) follow the [2-minute click path](docs/DEMO-RUNBOOK.md); (3) the proof on AWS: `scripts/race-aws.ts` on the real table printed *50 attempts, 10 won, stock 0*; (4) the checks: 1,292 tests and 92 browser checks pass; (5) each criterion with its evidence: [judging map](docs/JUDGING-MAP.md).
**The problem we were given** ([Winter Hacks, Blanket Run](https://wemakedevs.org/aws/winter)): show what each collection point has, what nearby shelters have asked for, and which pickups volunteers have claimed. **The hard part it names:** keep stock accurate when two volunteers claim the same bundle, or a shelter's needs change mid-route. How each piece is covered:

| The problem says | Where it is | How it is proven |
|---|---|---|
| What each collection point has | Stock page, per point and per item | `web/test/stock-conservation.test.ts`, `api/test` |
| What nearby shelters have asked for | Needs page, ranked by code (`docs/HOW-RANKING-WORKS.md`) | `core/test`, `web/test` |
| Which pickups volunteers have claimed | Runs and "On the way", live | `api/test`, `intake/test` |
| Two volunteers claim the same bundle | One DynamoDB transaction: stock, need and claim change together or not at all, so one wins and the other is told why | `scripts/race-aws.ts` on the real table; random-order tests |
| A shelter's needs change mid-route | A lowered ask detaches the newest claims, the volunteer's phone is redirected, and the goods stay counted as on the road, never counted twice | `web/test/stock-conservation.test.ts`: 2,400 random operations, books checked after every one (never negative, stock at each point conserved, no shelter promised more than it asked) |

[Demo video (2:42): https://youtu.be/c2gKNJWiKNo](https://youtu.be/c2gKNJWiKNo) · [Builder Center post: BLOG_URL] · [Repo](https://github.com/anshul23102/blanket-run)

`[OWNER-ONLY items, including these placeholders: see the owner checklist in docs/SUBMISSION.md. Delete this line before submitting.]`

> Every statistic links to its source. What is simulated is labelled in the app and listed in [What's real vs simulated](#whats-real-vs-simulated); what is not measured or not possible is in [Known limits](#known-limits).

---

## Who, the moment, the number

**Who.** Rukhsana, a coordinator at a small Delhi NGO (a composite; the night is real).

**The moment.** 9 PM on 15 January 2026. Safdarjung has recorded **2.9°C**, the coldest night of the month ([IMD](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)). She is working out which shelter is out *tonight* from phone calls and memory. (Her WhatsApp group and her phone are the picture, not data. The numbers in the demo are simulated and come from the seed: **300 blankets in three collection points** and **15 open requests**, shelters and street spots; the demo has two simulated volunteer runs already on the road (10 blankets each), so the "On the way" screen is not empty.)

**The number.** 50 volunteers tap Claim at once on 10 blankets, against the deployed AWS database in Sydney (`scripts/race-aws.ts`). Exactly 10 win:

```text
race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms
```

**Try it in 2 minutes:** open the live link, tap **Try the demo**, then follow the [steps below](#try-it-in-2-minutes). No sign-in; every simulated item is labelled. **1,292 automated tests pass, 1 skipped** (92 test files; the skipped one is the live-AI test, which needs credentials), and **92 end-to-end browser checks pass, 0 fail** (38 more are skipped by design: see [docs/E2E-REPORT.md](docs/E2E-REPORT.md)).

## What it does

Shelter needs are ranked by tonight's cold, by what is still missing, and by who is there (women, children, elderly). A volunteer claims a run, and the database makes sure two volunteers cannot take the same blanket. If a shelter's need is met while a volunteer is driving, the volunteer's phone sends them to the next-highest need. A shelter caretaker can also ask through a Telegram bot, in Hindi or Hinglish: the bot is live (@BlanketRunDelhi_bot), and a WhatsApp version is built and tested but not connected yet. Counts only: no names, faces or ID. Beyond blankets, a shelter can ask for 17 winter-survival items in four groups (warmth, food and drink, hygiene and health, children): see [`docs/ITEMS.md`](docs/ITEMS.md).

### What changed on 19-20 Dec 2026: the "Raat Patti" redesign

Everything below is in the code and was checked in the repo; none of it has been used by a real NGO. The design is described in [docs/DESIGN-V3.md](docs/DESIGN-V3.md).

- **Separate pages instead of one long Board.** Every page has its own address (route table in `web/src/paths.ts`): **Start** (`#/`), **Dashboard** (`#/dashboard`), **Needs** (`#/needs`), **Runs** (`#/runs`), **Stock** (`#/stock`), **Map** (`#/map`), **Districts and shelters** (`#/districts`, `#/shelters`), **Directory** (`#/directory`), **Reports and print** (`#/reports`) and **Help** (`#/help`), plus the caretaker's **Shelter** flow (`#/shelter`). The old Board, Volunteer, Collection point and Night report screens are retired; their old addresses redirect (`#/board` to Dashboard, `#/volunteer` to Runs, `#/point` to Stock, `#/report` to Reports). The Start page and every page with the side or bottom navigation carry a **Night Strip** that shows tonight's cold level.
- **One language per screen.** By default each screen shows the language you chose; both languages are shown together only for safety-critical items (helplines, "what to say" scripts, rescue and ID-refused cards, hold-expiry warnings, "not official" notices) or when you tap **Both** in the language switch ("Show both languages"). Rules and allow-list: [docs/LANGUAGE-POLICY.md](docs/LANGUAGE-POLICY.md).
- **All 383 DUSIB locations.** The shelter list now comes from a saved copy of DUSIB's live list (19 Dec 2026): **383 locations, 20,900 beds on paper**. **183** have coordinates, so only they appear on the Map; **292** have a head count in the latest occupancy report (18 Dec 2026) and **91** did not report. "Not reported" is never shown as "empty".
- **Districts, two ways.** The Districts page uses DUSIB's own older 11 labels plus "Unknown", because DUSIB's data still uses them. A second, **derived** view uses Delhi's 13 revenue districts (in force from 1 Jan 2026); it places only shelters that have coordinates, by point-in-polygon against OpenStreetMap boundaries, and never guesses the rest. Each district also carries "ground reality" notes and named places where people sleep rough, from public NGO and OSM sources (`data/districts.json`).
- **Directory.** 48 helplines and organisations (`data/directory.json`), each labelled **verified** (19), **other source** (20) or **unverified** (9), with the date it was checked. Unverified and conflicting entries are hidden unless you ask. The directory replaces the old long lists on the Help screen.
- **Needs.** Every open request, most urgent first, with the reason it ranks there (cold level, items missing, women and children, elderly, wet night) and a "needs review" tag when a count looks far above a shelter's capacity. A held request stays hidden from volunteers until a coordinator taps **Approve this request** in the detail pane (confirm sheet first; coordinator role only, `POST /needs/{id}/approve`). In demo mode this only changes the demo data and says so.
- **Runs.** Open runs for volunteers (take, pick up, deliver; a refused claim says why: out of stock, taken by someone else or already covered, closed, or the limit of 3 active runs); **street-spot runs, street coverage and quiet mode exist only in demo mode** and are tagged "Demo only" in the app, because the live API does not yet send street spots to volunteers; for a coordinator, runs on the way with how long each hold has left. Handing a run back works on this phone only (see [Known limits](#known-limits)).
- **Stock.** Each collection point's stock and **nights of cover** (stock divided by what open requests ask for tonight, assuming every night asks the same). A collection point can log its counts, with a confirm step before they replace the old figures.
- **Reports and print.** The night report, the print kit (token card A6 or A4 poster, how-to-ask poster, delivery slip) and the Recorded night replay, in one place.
- **Alerts, honestly.** A bell in the header opens an alert centre. Notifications are opt-in (asked only from a tap), carry no personal details, and are shown only while the app is open or in the background on the phone: **there is no server push, so nothing arrives when the app is closed**. On iPhone (iOS 16.4 or later), system notifications need the app added to the Home Screen; the app says so.
- **Helplines on every run.** The volunteer's run card always shows 112, 102, 1091, 181 and 1098 as one-tap `tel:` links. Numbers not confirmed against a government page carry an "unverified" tag.
- **One temperature.** Every screen shows a temperature through one function, with its source and age; demo and replay values are labelled **Simulated / Demo**.
- **Dashboard.** A "What to do first" list (worked out by code from the priority score, the clock and stock counts, not by a model), four numbers for tonight, official weather warnings, and a "tonight's counts" message for the WhatsApp group (counts only; you read it, then copy or open WhatsApp).
- **Faster for caretakers and volunteers.** Shelter: one-tap bundles, then a read-back ("Send it?"), "Yes, send", and a Cancel window before it goes. Volunteer: Take, Picked up, Delivered with an undo and a hold meter (45 minutes). A Hindi **Listen** button on the run card appears only when the phone has a Hindi voice.
- **"I can't make it" / "Hand back".** Hides the run **on this phone only**. There is no release endpoint, so the 45-minute hold still ends by itself on the server and the items return to stock then.
- **Paper.** A delivery slip (not an official DUSIB form: its fields follow the idea of the donation procedure and were not confirmed) and an A4 "how to ask for a blanket" poster.
- **When someone is turned away.** "ID refused" and "needs rescue tonight" cards on the Help screen prefill a call script (no personal data); the app does not send anyone.
- **Offline and install.** The app shell, shelter list and helpline numbers are cached for offline use; an install hint appears on Android and iPhone.
- **Telegram demo reply.** A chat that is not linked to a shelter gets a labelled demo card and the message "nothing was saved". It writes no need, session or link. In code, in tests and on the live bot.
- **Alarm forwarding (written, not deployed).** CDK code forwards the dead-letter-queue alarm, four Lambda error alarms and the budget alert to an operator Telegram chat. It is **not deployed** and needs two SSM parameters created by hand ([docs/ADMIN-ONBOARDING.md](docs/ADMIN-ONBOARDING.md), section 4).
- **Checks.** Accessibility audit (before the redesign): [docs/A11Y-AUDIT.md](docs/A11Y-AUDIT.md). End-to-end report: [docs/E2E-REPORT.md](docs/E2E-REPORT.md).
- **Help near you.** The nearest hospitals, police stations and shelters with space are on the Help page (`#/help`), below the accordions. The Goonj list and the sightings panel are not shown on any page (Goonj is a Directory entry). Look-ups by district live in the Directory and on the Map.

### Why each AWS service

Everything runs in **Asia Pacific (Sydney), ap-southeast-2**, except the Bedrock call, which goes to **us-east-1** (see [Known limits](#known-limits) for why Sydney).

| Service | What it does here | Why this one |
|---|---|---|
| **Amazon DynamoDB** (one table, on-demand, Streams, TTL) | Stock, needs, claims, deliveries, audit log | `TransactWriteItems` with conditions makes "no double claim, no negative stock" a database guarantee. Idle cost is near zero. |
| **AWS Lambda** (Node, TypeScript, arm64) | HTTP API, stream fan-out, claim expiry, cold-night check, official-feed sync, Telegram bot | Costs nothing at idle. |
| **Amazon API Gateway** (HTTP API) | The app's API, with per-route throttles | Cheapest front door, built-in JWT authorizer. |
| **Amazon Cognito** | Sign-in with coordinator, volunteer, shelter and collection-point groups | Accounts are created by an admin ([docs/ADMIN-ONBOARDING.md](docs/ADMIN-ONBOARDING.md)); no emailed codes (see limits). |
| **DynamoDB Streams → Lambda** | Re-ranks needs and finds over-committed claims | One place turns data changes into live pushes. |
| **AWS AppSync Events** | Pushes the live board and redirect alerts to phones | Pub/sub over WebSocket with no connection table. The app falls back to polling. |
| **Amazon EventBridge Scheduler** | Releases a claim after 45 minutes; hourly cold check; official-feed sync; live Delhi weather every 10 minutes | Schedules fire on the minute; DynamoDB TTL can lag. |
| **Amazon Bedrock** (Amazon Nova Lite, `us-east-1`) | Reads a caretaker's message into fixed fields: item counts and flags | Forced tool use plus code checks. It reads; it never ranks. |
| **Amazon Polly** (Hindi) | Speaks the confirmation back in Hindi | For caretakers who prefer listening to reading. |
| **Amazon S3** | A voice bucket (objects expire after 7 days) and an analytics archive of nightly counts-only summaries (versioned, Object Lock) | Private buckets; the voice bucket deletes itself on a schedule. |
| **AWS Amplify Hosting** | Serves the web app | HTTPS and a CDN. |
| **AWS Systems Manager Parameter Store** | Token-card key, chat-id pepper, Telegram secrets, and (once set up) the operator alert bot token and chat id (SecureStrings created by hand; the stack only grants read access) | Kept out of the code. |
| **Amazon SQS** (dead-letter queue) + **CloudWatch** | Catches failed stream and scheduler events; an alarm watches the queue depth | A failed redirect or expiry is visible, not silent. Today the alarm reaches a person only if a budget/alert email was configured at deploy. A forwarder to an operator Telegram chat is written in CDK but **not deployed** (needs two SSM parameters). |
| **AWS CDK** (TypeScript) | The whole stack as code | Same language as the app. |

---

## 9 PM on a cold-wave night

Rukhsana's night is based on a real one: on **15 January 2026, Safdarjung recorded 2.9°C**, the coldest night of that month, with dense fog ([IMD New Delhi, Jan 2026 report](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)). One shelter has women and children and nothing to cover the floor. Another got sixty blankets from two groups an hour ago.

Why this matters:

- Delhi's shelter board runs **197 shelters with 7,092 beds** ([DUSIB Winter Action Plan 2025-26](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)), plus about **400 winter tents for 4,000 more people** this season ([India Today, 16 Nov 2026](https://www.indiatoday.in/cities/delhi/story/delhi-winter-shelters-400-waterproof-tents-4000-homeless-people-ptag-3040163-2026-11-16)).
- An NGO headcount found **1,54,369 people sleeping on the street** in August 2024 and estimates about **3 lakh** homeless people in total ([SAM:BKS press note](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf)).
- A donation blanket costs about **₹100–300** ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html)). Money is not the bottleneck. Knowing which shelter is out tonight is.
- Groups that don't coordinate keep visiting the same visible spots. DUSIB's own night-shelter director has said some people sleep outside *because* blankets are handed out there ([PTI via Oneindia](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html)).

Blanket Run is the **supply layer**. It doesn't run shelters or rescue. It points to what the city already has: the DUSIB 24×7 control room (**14461**) and emergency **112**. No government system offers an inbound API, so the connection to 112, the police and helplines is through `tel:` links and prefilled text on the user's own phone. Blanket Run does not place calls for you.

---

## Try it in 2 minutes

1. Open **<https://main.d380llrm3jsq1m.amplifyapp.com>** on a laptop and, if you can, a phone. It opens in Hindi; the language buttons (**हिन्दी**, **English**, **Both**) switch it. (If the deployed site is an older build than this repo, some pages below will look different: the owner redeploys it.)
2. Tap **Try the demo / डेमो चलाएँ**. Demo mode loads simulated needs, stock and runs on the real DUSIB shelters, and every simulated item is labelled "Demo data" or "Simulated". No sign-in. You land on the **Dashboard**: tonight's cold level, what to do first, and the four numbers for tonight.
3. Open **Needs** to see every open request ranked, then **Runs** (choose the volunteer role on the Start page). Tap **Take this run**, then **Picked up**. (This is the claim that the database makes impossible to double-book.)
4. In a second window, choose **Shelter (rain basera)** on the Start page, pick your shelter, lower the request for the shelter you were sent to, to less than the volunteer is carrying, then **Yes, send**. Allow about 6 seconds: there is a Cancel window before it goes. The volunteer's screen shows **The plan has changed. See the new run.** with the next-highest need.
5. Open **Reports**, then **Recorded night**, to play 15 Jan 2026 back on the real shelters (needs and volunteers simulated).
6. Also worth a tap: the bell in the header (alerts), **Stock** (nights of cover), **Map**, **Districts and shelters**, **Directory** and **Help**, and on the Dashboard the "tonight's counts" message for WhatsApp.
7. Optional, Telegram (live; see [docs/TELEGRAM-DEMO.md](docs/TELEGRAM-DEMO.md)): message [@BlanketRunDelhi_bot](https://t.me/BlanketRunDelhi_bot) `30 kambal chahiye, 8 bachche hain`. A chat that is not linked gets a demo card and the line that nothing was saved. To save a need for real, link a shelter first with `/start <code>` from a token card (**Reports**, then **Print kit**, prints one) and tap Yes on the confirm card.

---

## Screens

The pages you will see: **Start**, **Dashboard**, **Needs**, **Runs**, **Stock**, **Map**, **Districts and shelters**, **Directory**, **Reports and print** (night report, print kit with token cards, the A4 "how to ask" poster and the delivery slip, and the Recorded night), **Help** (helplines first, "what to say" scripts, rescue and ID-refused cards, SOS builder, donate panel) and the caretaker's **Shelter** flow. The alert bell and the language switch are in the header of every page.

Architecture diagram: [docs/architecture.svg](docs/architecture.svg) (drawn from the CDK stack in `infra/`; check it against what you deployed)..

### Screenshots (20 Dec 2026)
The Start page is the live site (the weather line and cold level are real). The other screens are the app in **demo mode**: the needs, stock, volunteers and the recorded-night events are simulated and labelled "Simulated / Demo" on screen; the shelters are real DUSIB records. The Telegram image is a real reply from the live bot.

| | |
|---|---|
| ![Start page, live weather](docs/media/01-start.jpg) **Start** (live) | ![Dashboard](docs/media/02-dashboard.jpg) **Dashboard** |
| ![Needs ranked, with the reason](docs/media/03-needs.jpg) **Needs**: ranked, with the reason | ![Map with live status line](docs/media/04-map.jpg) **Map** |
| ![Districts and shelters, DUSIB report](docs/media/05-districts.jpg) **Districts and shelters** (real DUSIB report) | ![Directory of helplines](docs/media/06-directory.jpg) **Directory** |
| ![Token card for people with no phone](docs/media/07-token-card.jpg) **Token card** | ![Recorded night, 15 January 2026](docs/media/08-recorded-night.jpg) **Recorded night** |
| ![Volunteer runs](docs/media/09-volunteer-runs.jpg) **Volunteer: Runs** | ![Shelter request](docs/media/10-shelter-request.jpg) **Shelter: ask in one tap** |
| ![Telegram bot confirm card](docs/media/11-telegram-bot.jpg) **Telegram bot** (real reply; nothing saved until Yes) | |


---

## How it works

1. **A shelter asks.** A caretaker taps counts in the app (big + and − buttons, one-tap bundles, no keyboard), reads the summary back, and says Yes; there is a 6-second Cancel before it is sent. Or types a Telegram message to the live bot in Hindi, Hinglish or English: "30 kambal chahiye, 8 bachche hain". The bot reads it back as a confirm card. The caretaker confirms with one tap. (Hindi voice notes in are not available; see [Known limits](#known-limits).)
2. **Code ranks the need.** The score uses tonight's cold level, how much is still missing, and the women/children, elderly and wet-night flags ([weights below](#ranking-weights)).
3. **A volunteer claims a run.** One DynamoDB transaction takes the units from the collection point's stock and from the shelter's need at the same time. If either would go below zero, the whole claim fails. A claim is held for **45 minutes**, then released if nobody picks it up. A volunteer can hold at most 3 active claims.
4. **Plans change on the road.** If the shelter's need drops while a volunteer is driving, DynamoDB Streams triggers a re-rank, and AppSync Events pushes the next-highest need to the volunteer's phone, where it also lands in the alert centre. It reaches a phone that has the app open; there is no push to a closed app. End-to-end redirect latency on AWS has not been measured, so no time is claimed.
5. **The shelter confirms delivery.** The Dashboard shows requests met in the last 24 hours, with those still in progress counted as in progress, not failed.

**For someone with no phone:** a printed token card (QR code plus a short code such as `BR-XXXXXX`) lets any helper file "request for someone else". It records counts only. Every page has one-tap `tel:` hand-offs to **14461** (DUSIB) and **112**, an emergency sheet by situation, and every volunteer run card shows 112, 102, 1091, 181 and 1098.

**For street clusters:** a drop point is a landmark with an approximate head count, never a person. Locations of women/children clusters are blurred for non-coordinators, and sightings fade over time.

---

## Real integrations

| Integration | What is built |
|---|---|
| **DUSIB daily occupancy report** | Parsed for counts and capacity only. The app ships a saved copy of the 18 Dec 2026 report (292 of 383 locations had a head count). Caretaker names and phone numbers are never stored. |
| **NDMA SACHET cold-wave and fog alerts** | Official feed parsed. It can raise the night's level, never lower it. |
| **Open-Meteo** | Tonight's forecast, live current conditions for Delhi (temperature, feels-like, humidity, wind; refreshed every 10 minutes through the public `GET /weather`) and air quality (masks prompt, extra priority for elderly and children). |
| **Goonj** | Listed in the Directory as a collection-centre organisation, with the note that it is not an official partner of this app. |
| **Emergency sheet** | Situation-based `tel:` links (112, 1098, 181, 14461 and others) with a Hindi "what to say", plus "ID refused" and "needs rescue tonight" cards. Numbers not confirmed against a government page are tagged "unverified" (status per number in `data/emergency.json`). Blanket Run does not call for you. |
| **Directory** | 48 helplines and organisations for people on the street in Delhi, each marked verified, other source or unverified with the date it was checked; searchable by name, service, number, district and category. One tap opens the user's own dialer. Not an official registry. |
| **Districts and Map** | The saved DUSIB shelter list (383 locations; 183 with coordinates) and a derived 13-district view, with OpenStreetMap-based boundaries and place names. Straight-line, not road, distances where shown. |
| **WhatsApp / SMS hand-offs** | `wa.me` and `sms:` links with prefilled, counts-only text (tonight's status, a place link). They open the user's own app; nothing is sent by Blanket Run. |
| **Navigation** | Deep links into the user's maps app on each run card. |
| **Donate panel** | Never holds money. Goods receipts say "not an 80G certificate". |

---

## Code decides, AI only reads

- **The AI never decides who gets help.** Priority is a fixed formula in [`core/src/rank.ts`](core/src/rank.ts), and claims are enforced by DynamoDB conditions.
- **Bedrock only reads messages.** Amazon Nova Lite is called with forced tool use, so it can only fill a fixed schema (item counts and flags).
- **Every count is checked against the text.** A count is accepted only if code can find that number in the message, as digits or as a Hindi/Hinglish number word ("tees kambal", "दो सौ"). The code is in [`intake/src/numbers.ts`](intake/src/numbers.ts). "bhej do" ("send it") is not read as the number 2: "do" counts only when a noun follows. If no number is found, the bot asks "कितने कंबल चाहिए?" ("How many blankets?") instead of guessing.
- **The caretaker confirms** every extracted need with one tap before it is saved.
- **Replies use templates.** If the model writes a reply containing a number that doesn't match the stored data, the templated text is sent instead.

**Measured against live Amazon Nova Lite:** 93.2% of 44 Hindi, Hinglish and English test messages were extracted correctly, with **0 invented counts**. The 3 misses became follow-up questions, not wrong needs.

---

## The race test

On a cold night, many volunteers tap **Claim** on the same blankets. The test in [`api/test/race.test.ts`](api/test/race.test.ts) fires **50 claims at once against 10 blankets**:

- exactly **10** succeed, the other 40 are refused for stock;
- stock ends at **0**, never below;
- the shelter's remaining need goes from 100 to **90**.

It runs locally against DynamoDB Local, and against the deployed AWS table with [`scripts/race-aws.ts`](scripts/race-aws.ts) (the script tags its records and deletes them afterwards):

```text
race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms
```

Also tested ([`api/test/repo.test.ts`](api/test/repo.test.ts)): a retried claim with the same `claimId` (a flaky connection) decrements stock once; expiry restores stock and need exactly once; delivery never pushes a need below zero.

**Local load test** (DynamoDB Local on an M2 MacBook; this checks correctness under concurrency, **not AWS throughput**): zero oversells and zero duplicate claims across steady, burst (200 claims on 100 units: exactly 100 won) and retry-storm scenarios. Full tables and what is not covered: [docs/LOADTEST.md](docs/LOADTEST.md).

**Tests:** `npx vitest run` on 20 Dec 2026: **1,292 passed, 1 skipped** (92 test files; the skipped one is the live-AI test, which needs AWS credentials); the web app's own tests (`cd web && npx vitest run`) are 612 of those, in 43 files. **End to end:** the Playwright run on 20 Dec 2026 had **92 passed, 38 skipped, 0 failed**, at phone (375 px) and laptop (1200 px) sizes, plus a 320 px layout check, in `web/e2e`. The 38 skipped are the 320 px checks, which run once (on the phone project) and are skipped on the laptop project by design. They run against the Vite dev server, so they prove in-app behaviour, not the installed-app (service worker) cache ([docs/E2E-REPORT.md](docs/E2E-REPORT.md)). The entry chunk of the deployed (live-API) build is **about 124 kB gzip** (20 Dec 2026; the demo backend loads only when someone taps "Try the demo"); the map, directory, dashboard and other pages load as separate chunks. A GitHub Actions workflow (`.github/workflows/ci.yml`) is set up to run the type checks, the tests (including the race test against DynamoDB Local), the web build and the CDK synth on every push.

---

## Ranking weights

From the header of [`core/src/rank.ts`](core/src/rank.ts). The priority score runs from 0 to 100:

| Part | Points |
|---|---|
| Tonight's cold level | normal 10 · cold 25 · cold wave 40 · severe cold wave 55 |
| Items still missing | +1 for every 2 items not yet delivered, up to +20 |
| Women or children present (flag, or a women/children/family shelter) | +10 |
| Elderly people present | +8 |
| Wet night (need flag, or the night itself is wet) | +7 |

The maximum is 55 + 20 + 10 + 8 + 7 = 100. A closed need scores 0. Runs are sorted by priority, then by shorter distance. Each run comes from the nearest collection point that can cover the whole need; if none can, from the point with the most stock. A run never asks for more than the point has or the shelter still needs.

**Cold levels follow IMD's rules for the plains** ([IMD FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)), in [`core/src/cold.ts`](core/src/cold.ts): cold wave is a minimum of 4°C or less, or 10°C or less with a departure of −4.5°C or more; severe cold wave is 2°C or less, or a departure of −6.4°C or more. The NDMA SACHET feed can raise the level, never lower it.

The weights are our judgement, not a validated model. They should be tuned with NGOs.

---

## Privacy

- **Counts only.** We store how many people and items, never names, faces, ID, religion or nationality, and not the locations of individual homeless people.
- **Clusters, not people.** Women/children cluster locations are blurred for non-coordinators; sightings fade over time.
- **Nothing is shared with enforcement.**
- **Caretaker phone numbers** in the DUSIB source data are dropped on import ([`scripts/clean-shelters.ts`](scripts/clean-shelters.ts); a test checks no phone field survives), and the occupancy sync never stores caretaker contacts.
- **Delete my data:** there is a `DELETE /me` endpoint; claim history stays so stock reconciles, but no longer points at a person.
- **Voice objects** expire from S3 after 7 days. The analytics archive holds counts and opaque ids only.
- **No ID needed** from anyone being helped. ID demands keep people out of shelters ([Frontline, Jan 2025](https://frontline.thehindu.com/society/delhi-election-2025-winter-homeless-shelters-overcrowding-basic-amenities-dusib-dda-demolitions-beautification/article69100222.ece)).
- The Telegram handler logs only an error name on failure, never message text.

---

## What's real vs simulated

| Piece | Status |
|---|---|
| 383 DUSIB locations, 20,900 beds on paper (name, type, purpose, district, capacity, location) | **Real**, from a saved copy of DUSIB's live list (19 Dec 2026). 183 have usable coordinates and appear on the Map; the other 200 have no published location and are never guessed. |
| DUSIB head counts | **Real**, from a saved copy of the 18 Dec 2026 occupancy report: 292 locations filed a count, 91 did not. Self-reported by shelter operators. |
| 13-district view | **Derived** by us from shelter coordinates and OpenStreetMap boundaries; not an official DUSIB list. |
| Directory (48 entries) | **Real public numbers and organisations**, each marked verified, other source or unverified. Not test-called. |
| DUSIB daily occupancy, NDMA SACHET alerts, Open-Meteo forecast and air quality, Goonj centres | **Real feeds** (counts and public data only). |
| 15 Jan 2026 weather (Safdarjung 2.9°C, cold wave, fog) | **Real**, IMD. In the app, the replay reads a bundled sample file, so its temperature is captioned "Simulated / Demo · recorded night", never as a live reading. |
| Live Delhi conditions | A "Delhi now" line on every page, refreshed on the phone every 5 minutes, shown with its source and age and marked old after 45 minutes. A model reading for the city, not a station. Demo mode shows a simulated one, labelled. |
| Temperatures on screen | One function decides what each shows: demo is "Simulated / Demo"; live is "Forecast (Open-Meteo)" with its age and the warm-bias note. |
| **Needs**, volunteers and stock in demo mode and the replay | **Simulated**, labelled in the app. Needs on real shelters are simulated; no shelter has asked through Blanket Run. |
| The collection points | **Simulated**, labelled "Demo collection point". None has agreed to anything. |
| Claims, expiry, redirects, delivery, race protection | **Real code on real AWS** (Sydney), tested. |
| Telegram text intake (Bedrock reads, code verifies, caretaker confirms) and Hindi voice replies (Polly) | **Live on @BlanketRunDelhi_bot** (answered on 20 Dec 2026). Typed Hindi, Hinglish and English. Hindi voice notes in are blocked on this account, and the Hindi voice replies (Polly) are built but were not checked on the live bot. |
| Telegram demo reply for an unlinked chat | Live; saves nothing. |
| WhatsApp intake (same logic behind Meta's webhook) | **Built and tested, not deployed and not connected.** Its own Lambda and webhook URL are in the CDK stack (deploy with `cdk deploy`); it will answer 503 until the owner creates the four Meta values ([docs/WHATSAPP-SETUP.md](docs/WHATSAPP-SETUP.md)). Text only. |
| Alerts: the bell, notifications, vibration | **Real code, in the browser only.** Opt-in; shown while the app is open or in the background; no server push, so nothing reaches a closed app. Demo alerts are labelled "Demo, not a real alert". |
| Hospital and police lists | Bundled OpenStreetMap data feeds the "Help near you" lookup on the Help page. DUSIB landline numbers are unverified. |
| Helpline numbers | Each is marked official (read on or confirmed via a government page on 19 Dec 2026) or unverified in `data/emergency.json`. Not test-called. |
| Delivery slip, A4 poster | **Real**, printable from Reports. The slip is **not an official DUSIB form**. |
| Operator alarm forwarding to Telegram | **Code written, not deployed.** Needs two SSM parameters. |
| Hindi voice notes in | **Not available** (see limits). |
| Token cards and posters | **Real**, printable from the app. |
| Indian phone number, SMS, WhatsApp, USSD, missed-call menu | **Not built.** |
| A pilot with an NGO | **None yet.** |

---

## Known limits

- **Region.** Everything runs in Asia Pacific (Sydney), because AWS's new project-style accounts assign a Region by the country of the contact address (India → Sydney) and it can't be changed. It is not Mumbai. Amazon Bedrock (Nova Lite) is called in us-east-1.
- **No Hindi voice notes in.** Amazon Transcribe is blocked on this AWS account type by an organization-level service control policy. If a caretaker sends a voice note, the bot politely asks them to type. Hindi voice replies through Polly work.
- **Account limits found and handled.** The Lambda concurrent-executions quota is 10 on this new account; an increase request was filed with AWS support and the CDK stack sets no reserved concurrency, so the limit is assumed still 10. SES is in sandbox, so sign-in uses admin-created accounts instead of emailed codes. WAF and CloudFront are not available for this project type, so protection is in-app limits and API throttles.
- **No Indian phone number or SMS.** Sending SMS to Indian numbers needs TRAI DLT registration with an organisation's PAN, TAN, GSTIN and CIN ([AWS docs](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)). A student can't get that. Production needs an NGO or DUSIB partner.
- **No government inbound API.** 112, police and helpline connections are `tel:` links and prefilled text. Blanket Run does not call for you.
- **Open-Meteo runs warm.** Its archive shows Delhi's coldest night of winter 2024-25 at 7.0°C, while ground reports had about 4.2°C ([research/03](docs/research/03-language-money-city.md)). We subtract 3°C from its forecast minimum, a rough correction from one comparison. IMD's own API needs IP whitelisting, which we didn't have time to get.
- **DUSIB's data has flaws.** Latitude and longitude were swapped in the map data (we swap them back); 200 of the 383 locations have no usable coordinates, so they are listed but not mapped; and the capacities in DUSIB's list add up to 20,900 beds on paper against the 7,092 beds in the official Winter Action Plan, which we have not reconciled ([DUSIB map](https://delhishelterboard.in/night-shelter/map/); [Winter Action Plan](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)). 91 locations did not file a head count in the 18 Dec report; "not reported" does not mean empty. We show the data as given. DUSIB's districts are its older 11 labels; the 13-district view is our derivation.
- **Load numbers are local.** The load test did not run against AWS; see [docs/LOADTEST.md](docs/LOADTEST.md).
- **Hindi and English only.** **Not piloted.** Routing is straight-line distance with a navigation link.
- **No push to a closed app.** The alert bell and notifications work while the app is open or in the background. There is no push server, so a phone with the app closed gets nothing. On iPhone, notifications need the app added to the Home Screen (iOS 16.4 or later).
- **"I can't make it" is local.** It hides the run on this phone only. There is no release endpoint; the 45-minute hold ends by itself and the stock returns then.
- **Helplines are not test-called.** Numbers are marked official or unverified from government pages read on 19 Dec 2026. We have not phoned them. Two official Delhi pages disagree about the ambulance number (102 and 1099); the app shows 102. DUSIB landlines are unverified.
- **Hindi has not been read by a native speaker**, and the Hindi Listen button works only on phones that have a Hindi voice (it is hidden otherwise). A sheet of changed strings for a native speaker to check, including the strings added for the redesigned pages (district and hotspot names, phone scripts, Runs, Stock, Needs, Map, Directory), is in [docs/HINDI-REVIEW.md](docs/HINDI-REVIEW.md). Of the 13 district names, only "नई दिल्ली" is marked as confirmed in the data; the rest are translations.
- **Accessibility was audited in Chrome only, and before the redesign.** No real screen reader (VoiceOver, TalkBack, NVDA) was used, and the new pages have not been re-audited; see [docs/A11Y-AUDIT.md](docs/A11Y-AUDIT.md) for what was and was not tested.
- **End-to-end tests run on the dev server**, so the installed-app cache and notifications on a real phone are untested.
- **The delivery slip is not an official DUSIB form**; its fields were not confirmed.

---

## Cost

**Estimate, not a bill:** about **$31 a month for one city** (50 shelters, 500 volunteers, 20,000 messages a month), from the AWS Price List API on 18 Dec 2026. Bedrock is about half of it. The arithmetic is in [research/03, section B3](docs/research/03-language-money-city.md). It was priced for Mumbai (ap-south-1); the deployed Region is Sydney, so the real figure may differ.

Actual hackathon spend: not stated here (see the Cost Explorer figure in the submission writeup, if given).

---

## Research

The ground-reality research behind the design, every fact with a source link, is in [`docs/research/`](docs/research/README.md). It was written before deployment, so its Mumbai and Transcribe assumptions are superseded by [Known limits](#known-limits).

## Data credits and licences

| Data | Source | Licence / terms |
|---|---|---|
| Night shelter list, locations, daily occupancy | [DUSIB](https://delhishelterboard.in/night-shelter/map/) | Public government website. No explicit licence found; used for a non-commercial demo with credit. |
| Daily minimum temperatures, cold-wave rules | [India Meteorological Department](https://mausam.imd.gov.in/) | Public reports, cited. |
| Cold-wave and fog alerts | [NDMA SACHET](https://sachet.ndma.gov.in/) | Public feed. Terms not checked; used read-only for a non-commercial demo. |
| Forecast and air quality | [Open-Meteo](https://open-meteo.com/) | CC BY 4.0, free for non-commercial use (as published by Open-Meteo; check current terms before commercial use). |
| Map tiles and data | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | ODbL, attribution shown on the map. |
| Hospital, police and food-point locations (Help near you, Map) | Derived from [OpenStreetMap](https://www.openstreetmap.org/copyright) via Overpass for the Delhi bounding box (`scripts/fetch-osm.ts`; `data/hospitals.json`, `data/police-stations.json`, `data/food-points.json`) | ODbL 1.0. Contains information from OpenStreetMap, © OpenStreetMap contributors. Attribution and share-alike notes: [data/OSM-ATTRIBUTION.md](data/OSM-ATTRIBUTION.md). A convenience snapshot, not an official register. |
| District boundaries for the 13-district view | Boundaries from OpenStreetMap, point-in-polygon on shelter coordinates (`data/districts.json`) | ODbL 1.0, © OpenStreetMap contributors. The district view is derived by me, not official. |
| Map tiles | `tile.openstreetmap.org` standard tiles, loaded live | © OpenStreetMap contributors, attribution shown on the map. Fine for a demo; heavy use needs another tile provider ([tile usage policy](https://operations.osmfoundation.org/policies/tiles/)). |
| Map library | [Leaflet](https://leafletjs.com/) and [react-leaflet](https://react-leaflet.js.org/) | Leaflet: BSD-2-Clause. react-leaflet and `@react-leaflet/core`: **Hippocratic-2.1** (an ethical-source licence, not OSI-approved MIT; it permits use but carries conduct conditions: read it before reusing this app commercially). |
| Fonts | IBM Plex Sans and IBM Plex Mono (IBM); Noto Sans Devanagari (The Noto Project Authors), self-hosted in `web/public/fonts` | SIL Open Font License 1.1. Licence texts: `web/public/fonts/OFL-IBM-Plex-Sans.txt`, `OFL-IBM-Plex-Mono.txt`, `OFL-Noto-Sans-Devanagari.txt`. The earlier Hind font files were removed. |
| Other npm libraries | React 19, `qrcode-generator` (MIT), the AWS SDK for JavaScript v3 (Apache-2.0), AWS CDK (Apache-2.0), Vite, Vitest and Playwright (MIT / Apache-2.0) | Production dependencies in `package-lock.json` are MIT, Apache-2.0, ISC, BSD-2-Clause, BlueOak-1.0.0, OFL-1.1, 0BSD, plus the Hippocratic-2.1 packages above (checked from the lockfile's licence fields on 20 Dec 2026). |

---

## AI tools used

- **Claude Code** (Claude Opus 5.5 and Sonnet 5.5) wrote most of the code, tests and research from a plan I wrote. I checked the AI-written code by running the tests and live checks (one run of `npx vitest run` before submission).
- **What I decided myself:** the problem and who it is for; "code decides, AI only reads"; counts only, no faces or names; the ranking weights; what to label as simulated; the AWS architecture; and what to cut.
- **In the product:** Amazon Bedrock (Nova Lite) reads caretaker messages into fixed fields. It does not rank needs or make decisions.
- Video narration: see the YouTube description for how it was recorded (own voice, or the text-to-speech tool named there).

---

## Run it locally (no AWS account needed)

Requires Node 22+ and Java 17+ (for DynamoDB Local).

```bash
git clone https://github.com/anshul23102/blanket-run.git && cd blanket-run
npm install
bash scripts/ddb-local.sh &          # DynamoDB Local on :8000 (downloads once)
npx vitest run                       # all tests, including the race test
npm run dev -w web                   # web app (Vite); "Try the demo" runs on built-in mock data, no API needed
```

To run the real API locally too: `npx tsx api/src/local-server.ts` (API on :3001 against DynamoDB Local; see the header of [`api/src/local-server.ts`](api/src/local-server.ts)), and load demo data with `DDB_ENDPOINT=http://localhost:8000 TABLE_NAME=BlanketRun npx tsx scripts/seed.ts` (`--dry-run` prints the counts: 383 shelters, 6 collection points, 15 needs, 11 street spots).

Bedrock is faked in tests. To run the extraction tests against real Bedrock: `BEDROCK_LIVE=1 npx vitest run intake/test/extract.live.test.ts` (needs AWS credentials).

## Deploy

```bash
cd infra
npx cdk bootstrap                    # once per account and Region
npx cdk deploy
# Secrets are created by hand, never by CDK; see docs/ADMIN-ONBOARDING.md
TABLE_NAME=<table output> AWS_REGION=ap-southeast-2 npx tsx scripts/seed.ts
TABLE_NAME=<table output> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts
```

Admin accounts, token-card secrets and Telegram setup: [docs/ADMIN-ONBOARDING.md](docs/ADMIN-ONBOARDING.md). Never enable AWS Organizations, Control Tower or IAM Identity Center on a Free-plan account: the credits stop applying ([research/04](docs/research/04-aws-architecture.md)).

---

## Process and history

Planned 17-18 Dec 2026, built 18-20 Dec (git history: first commit 18 Dec, latest commits 19 Dec; the 19-20 Dec redesign and fixes land in the final commit), committed in a few milestones (so the history is a handful of large commits, not a day-by-day log). Built in Claude Code sessions from my plan; see [AI tools used](#ai-tools-used).

---

## Licence

MIT. See [LICENSE](LICENSE).
