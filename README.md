# Blanket Run

**Gets donated blankets to the Delhi night shelter that is out of them tonight, without two volunteers driving to the same one.**

Built solo by TeamBreezy for AWS Winter Hacks (WeMakeDevs × AWS), 17–20 Dec 2026.

**Live app (no sign-in): <https://main.d380llrm3jsq1m.amplifyapp.com>** (opens in Hindi; tap **Try the demo**)
**Telegram bot: <https://t.me/BlanketRunDelhi_bot>** (`@BlanketRunDelhi_bot`)
[Demo video (under 3:00): VIDEO_URL] · [Builder Center post: BLOG_URL] · [Repo: REPO_URL]

> Every statistic links to its source. Anything not yet measured or checked is marked `[TO VERIFY]`. See [What's real vs simulated](#whats-real-vs-simulated) and [Known limits](#known-limits).

---

## In 20 seconds

**Who it is for.** Rukhsana, a coordinator at a small Delhi NGO (a composite; the night is real). It is 9 PM on a cold-wave night. She has **40 volunteers** in a WhatsApp group, about **300 blankets** in three places, and **12 shelters** calling. She is working out who is out *tonight* from phone calls and memory.

**What it does.** Shelter needs are ranked by tonight's cold, by what is still missing, and by who is there (women, children, elderly). A volunteer claims a run, and the database makes sure two volunteers cannot take the same blanket. If a shelter's need is met while a volunteer is driving, the volunteer's phone sends them to the next-highest need. A shelter caretaker can also ask through a Telegram bot, in Hindi or Hinglish. Counts only: no names, faces or ID. Beyond blankets, a shelter can ask for 17 winter-survival items in four groups (warmth, food and drink, hygiene and health, children): see [`docs/ITEMS.md`](docs/ITEMS.md).

**Proof that claims cannot overbook** (50 volunteers, 10 blankets, run against the deployed AWS database in Sydney, `scripts/race-aws.ts`):

```text
race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms
```

**Try it:** open the live link, tap **Try the demo / डेमो देखें**. No sign-in; every simulated item is labelled. **592 automated tests pass** (1 live-AI test is skipped because it needs credentials).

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
| **Amazon EventBridge Scheduler** | Releases a claim after 45 minutes; hourly cold check; official-feed sync | Schedules fire on the minute; DynamoDB TTL can lag. |
| **Amazon Bedrock** (Amazon Nova Lite, `us-east-1`) | Reads a caretaker's message into fixed fields: item counts and flags | Forced tool use plus code checks. It reads; it never ranks. |
| **Amazon Polly** (Hindi) | Speaks the confirmation back in Hindi | For caretakers who prefer listening to reading. |
| **Amazon S3** | Voice and analytics buckets with lifecycle rules | Deletes old objects automatically. |
| **AWS Amplify Hosting** | Serves the web app | HTTPS and a CDN. |
| **AWS Systems Manager Parameter Store** | Token-card key, chat-id pepper, Telegram secrets | SecureString, kept out of the code. |
| **Amazon SQS** (dead-letter queue) + **CloudWatch** | Catches failed stream and scheduler events | A failed redirect or expiry is visible, not silent. |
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

1. Open **<https://main.d380llrm3jsq1m.amplifyapp.com>** on a laptop and a phone. It opens in Hindi; switch language in the app if you prefer.
2. Tap **Try the demo / डेमो देखें**. Demo mode loads simulated needs on the real DUSIB shelters, and every simulated item is labelled. No sign-in.
3. On the laptop pick **Coordinator**: needs ranked by tonight's cold, live stock, and who is carrying what.
4. On the phone pick **Volunteer**: claim the top run, then mark it picked up.
5. On the laptop, open that shelter as **Shelter** and lower its need. The phone gets a "plan changed" card with the next-highest need. `[TO VERIFY]` exact button labels on each screen.
6. Open **Replay** to watch 15 Jan 2026 played back on the real shelters.
7. On Telegram open [@BlanketRunDelhi_bot](https://t.me/BlanketRunDelhi_bot) and type `30 kambal chahiye, 8 bachche hain`. The bot reads it back as a confirm card; tap to confirm. Telegram needs a chat link made with a token card from the app first. `[TO VERIFY]` the first-time linking steps for a new tester.

---

## Screens

| Coordinator board | Volunteer run | Shelter request | Token card |
|---|---|---|---|
| `docs/screens/board.png` `[TO ADD]` | `docs/screens/volunteer.png` `[TO ADD]` | `docs/screens/shelter.png` `[TO ADD]` | `docs/screens/token.png` `[TO ADD]` |

Architecture diagram: `docs/architecture.svg` `[TO ADD]`

---

## How it works

1. **A shelter asks.** A caretaker taps counts in the app (big + and − buttons, no keyboard), or types a Telegram message in Hindi, Hinglish or English: "30 kambal chahiye, 8 bachche hain". The bot reads it back as a confirm card. The caretaker confirms with one tap. (Hindi voice notes in are not available; see [Known limits](#known-limits).)
2. **Code ranks the need.** The score uses tonight's cold level, how much is still missing, and the women/children, elderly and wet-night flags ([weights below](#ranking-weights)).
3. **A volunteer claims a run.** One DynamoDB transaction takes the units from the collection point's stock and from the shelter's need at the same time. If either would go below zero, the whole claim fails. A claim is held for **45 minutes**, then released if nobody picks it up. A volunteer can hold at most 3 active claims.
4. **Plans change on the road.** If the shelter's need drops while a volunteer is driving, DynamoDB Streams triggers a re-rank, and AppSync Events pushes the next-highest need to the volunteer's phone. `[TO VERIFY]` end-to-end redirect latency on AWS: not measured yet.
5. **The shelter confirms delivery.** The board shows outcome tiles, not just totals.

**For someone with no phone:** a printed token card (QR code plus a short code such as `BR-XXXXXX`) lets any helper file "request for someone else". It records counts only. Every screen has one-tap `tel:` hand-offs to **14461** (DUSIB) and **112**, and an emergency sheet by situation.

**For street clusters:** a drop point is a landmark with an approximate head count, never a person. Locations of women/children clusters are blurred for non-coordinators, and sightings fade over time.

---

## Real integrations

| Integration | What is built |
|---|---|
| **DUSIB daily occupancy report** | Parsed for counts and capacity only. Caretaker names and phone numbers are never stored. |
| **NDMA SACHET cold-wave and fog alerts** | Official feed parsed. It can raise the night's level, never lower it. |
| **Open-Meteo** | Forecast and air quality (masks prompt, extra priority for elderly and children). |
| **Goonj drop-off centres** | A list of Delhi-NCR centres, labelled "not a partner unless confirmed". |
| **Emergency sheet** | Situation-based `tel:` links (112, 1098, 181, 14461 and others) with a Hindi "what to say". Blanket Run does not call for you. |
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

**Tests:** 592 automated tests pass; 1 live-AI test is skipped because it needs credentials. A GitHub Actions workflow (`.github/workflows/ci.yml`) runs the type checks, the tests (including the race test against DynamoDB Local), the web build and the infrastructure synth on every push.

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
- **Voice and analytics buckets** use lifecycle rules to expire old objects.
- **No ID needed** from anyone being helped. ID demands keep people out of shelters ([Frontline, Jan 2025](https://frontline.thehindu.com/society/delhi-election-2025-winter-homeless-shelters-overcrowding-basic-amenities-dusib-dda-demolitions-beautification/article69100222.ece)).
- Logs carry ids and counts, not message text `[TO VERIFY]`.

---

## What's real vs simulated

| Piece | Status |
|---|---|
| 237 DUSIB shelters (name, type, purpose, district, capacity, location) | **Real**, from DUSIB's public map. 183 have usable coordinates; 54 fall outside Delhi and are shown as "location unknown", not mapped. |
| DUSIB daily occupancy, NDMA SACHET alerts, Open-Meteo forecast and air quality, Goonj centres | **Real feeds** (counts and public data only). |
| 15 Jan 2026 weather (Safdarjung 2.9°C, cold wave, fog) | **Real**, IMD. |
| **Needs**, volunteers and stock in demo mode and the replay | **Simulated**, labelled in the app. Needs on real shelters are simulated; no shelter has asked through Blanket Run. |
| The collection points | **Simulated**, labelled "Demo collection point". None has agreed to anything. |
| Claims, expiry, redirects, delivery, race protection | **Real code on real AWS** (Sydney), tested. |
| Telegram text intake (Bedrock reads, code verifies, caretaker confirms) and Hindi voice replies (Polly) | **Real**, deployed. |
| Hindi voice notes in | **Not available** (see limits). |
| Token cards and posters | **Real**, printable from the app. |
| Indian phone number, SMS, WhatsApp, USSD, missed-call menu | **Not built.** |
| A pilot with an NGO | **None yet.** |

---

## Known limits

- **Region.** Everything runs in Asia Pacific (Sydney), because AWS's new project-style accounts assign a Region by the country of the contact address (India → Sydney) and it can't be changed. It is not Mumbai. Amazon Bedrock (Nova Lite) is called in us-east-1.
- **No Hindi voice notes in.** Amazon Transcribe is blocked on this AWS account type by an organization-level service control policy. If a caretaker sends a voice note, the bot politely asks them to type. Hindi voice replies through Polly work.
- **Account limits found and handled.** The Lambda concurrent-executions quota is 10 on this new account; an increase request is with AWS support `[TO VERIFY: limit raised?]`. SES is in sandbox, so sign-in uses admin-created accounts instead of emailed codes. WAF and CloudFront are not available for this project type, so protection is in-app limits and API throttles.
- **No Indian phone number or SMS.** Sending SMS to Indian numbers needs TRAI DLT registration with an organisation's PAN, TAN, GSTIN and CIN ([AWS docs](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)). A student can't get that. Production needs an NGO or DUSIB partner.
- **No government inbound API.** 112, police and helpline connections are `tel:` links and prefilled text. Blanket Run does not call for you.
- **Open-Meteo runs warm.** Its archive shows Delhi's coldest night of winter 2024-25 at 7.0°C, while ground reports had about 4.2°C ([research/03](docs/research/03-language-money-city.md)). We subtract 3°C from its forecast minimum, a rough correction from one comparison. IMD's own API needs IP whitelisting, which we didn't have time to get.
- **DUSIB's data has flaws.** Latitude and longitude were swapped in the map data (we swap them back), 54 shelters still fall outside Delhi, and capacities add up to 15,938 against the official 7,092 ([DUSIB map](https://delhishelterboard.in/night-shelter/map/); [Winter Action Plan](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)). We show the data as given.
- **Load numbers are local.** The load test did not run against AWS; see [docs/LOADTEST.md](docs/LOADTEST.md).
- **Hindi and English only.** **Not piloted.** Routing is straight-line distance with a navigation link.

---

## Cost

**Estimate, not a bill:** about **$31 a month for one city** (50 shelters, 500 volunteers, 20,000 messages a month), from the AWS Price List API on 18 Dec 2026. Bedrock is about half of it. The arithmetic is in [research/03, section B3](docs/research/03-language-money-city.md). It was priced for Mumbai (ap-south-1); the deployed Region is Sydney, so the real figure may differ.

Hackathon spend to date: `[TO VERIFY from Cost Explorer: $__ over __ days]`.

---

## Research

The ground-reality research behind the design, every fact with a source link, is in [`docs/research/`](docs/research/README.md). It was written before deployment, so its Mumbai and Transcribe assumptions are superseded by [Known limits](#known-limits).

## Data credits and licences

| Data | Source | Licence / terms |
|---|---|---|
| Night shelter list, locations, daily occupancy | [DUSIB](https://delhishelterboard.in/night-shelter/map/) | Public government website. `[TO VERIFY]` no explicit licence found; used for a non-commercial demo with credit. |
| Daily minimum temperatures, cold-wave rules | [India Meteorological Department](https://mausam.imd.gov.in/) | Public reports, cited. |
| Cold-wave and fog alerts | [NDMA SACHET](https://sachet.ndma.gov.in/) | Public feed. `[TO VERIFY]` terms. |
| Forecast and air quality | [Open-Meteo](https://open-meteo.com/) | CC BY 4.0, free for non-commercial use. `[TO VERIFY]` current terms. |
| Map tiles and data | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | ODbL, attribution shown on the map. |
| Map library | [Leaflet](https://leafletjs.com/) | BSD-2-Clause |

---

## AI tools used

- **Claude Code** (Claude Opus 5.5 and Sonnet 5.5) wrote most of the code, tests and research from a plan I wrote. I reviewed the AI-written code by running the tests and live checks.
- **What I decided myself:** the problem and who it is for; "code decides, AI only reads"; counts only, no faces or names; the ranking weights; what to label as simulated; the AWS architecture; and what to cut.
- **In the product:** Amazon Bedrock (Nova Lite) reads caretaker messages into fixed fields. It does not rank needs or make decisions.
- `[TO VERIFY]` video narration: recorded in my own voice. If text-to-speech is used instead, name the tool here.

---

## Run it locally (no AWS account needed)

Requires Node 22+ and Java 17+ (for DynamoDB Local).

```bash
git clone [REPO_URL] && cd blanket-run
npm install
bash scripts/ddb-local.sh &          # DynamoDB Local on :8000 (downloads once)
npx vitest run                       # all tests, including the race test
npx tsx scripts/seed.ts              # [TO VERIFY] loads shelters, demo stock and needs
npx tsx api/src/local-server.ts      # [TO VERIFY] API on :3001
npm run dev -w web                   # [TO VERIFY] web app on :5173
```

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

## Licence

MIT. See [LICENSE](LICENSE).
