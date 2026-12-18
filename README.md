# Blanket Run

**Gets donated blankets to the Delhi night shelter that is out of them tonight, without two volunteers driving to the same one.**

Built solo for AWS Winter Hacks (WeMakeDevs × AWS), 17–20 Dec 2026.

[Live app: LIVE_URL] · [Demo video (2:50): VIDEO_URL] · [Builder Center post: BLOG_URL] · [Replay 15 Jan 2026, no login: LIVE_URL/replay]

> Every statistic below links to its source. Anything not yet measured or checked against the deployed system is marked `[TO VERIFY]`. See also [What's real vs simulated](#whats-real-vs-simulated).

---

## 9 PM on a cold-wave night

It is 9 PM and Delhi is heading for 3°C. Rukhsana coordinates volunteers for a small NGO. She has 40 volunteers in a WhatsApp group, about 300 donated blankets in three places, and twelve shelters calling. One shelter has women and children and nothing to cover the floor. Another got sixty blankets from two different groups an hour ago. She is working out who is out *tonight* from phone calls and memory.

(Rukhsana is a composite. The night is real: on **15 January 2026, Safdarjung recorded 2.9°C**, the coldest night of that month, with dense fog ([IMD New Delhi, Jan 2026 report](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)).)

Why this matters:

- Delhi's shelter board runs **197 shelters with 7,092 beds** ([DUSIB Winter Action Plan 2025-26](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)), plus about **400 winter tents for 4,000 more people** this season ([India Today, 16 Nov 2026](https://www.indiatoday.in/cities/delhi/story/delhi-winter-shelters-400-waterproof-tents-4000-homeless-people-ptag-3040163-2026-11-16)).
- An NGO headcount found **1,54,369 people sleeping on the street** in August 2024 and estimates about **3 lakh** homeless people in total ([SAM:BKS press note](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf)).
- The Centre for Holistic Development counted **474 homeless deaths in 56 days** of winter 2024-25, and the NHRC took notice ([PIB / NHRC](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2097653); [ETV Bharat](https://www.etvbharat.com/en/!bharat/474-homeless-people-died-in-delhi-cold-chd-director-draws-authorities-attention-in-letter-enn25011200971)). These are NGO counts of unidentified bodies; the government disputes them.
- A donation blanket costs **₹100–300** ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html); [ASF appeal](https://asf.org.in/blanket-donation-drive-2022/)). Money is not the bottleneck. Getting the right item to the right place on the right night is.
- Groups that don't coordinate keep visiting the same visible spots. DUSIB's own night-shelter director has said some people sleep outside *because* blankets are handed out there ([PTI via Oneindia](https://www.oneindia.com/india/homeless-prefer-delhi-streets-over-unhygienic-night-shelters-1597505.html)).

Blanket Run is the **supply layer**. It doesn't run shelters or rescue. It plugs into what the city already has: the DUSIB 24×7 control room (**14461**) and its rescue vans ([Winter Action Plan](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)).

---

## Try it in 2 minutes

1. Open **[LIVE_URL]** on a laptop and a phone. No account needed.
2. Tap **Try the demo / डेमो देखें**. Demo mode loads simulated needs on the real DUSIB shelters, with every simulated item labelled.
3. On the laptop pick **Coordinator**: needs ranked by tonight's cold, live stock, and who is carrying what.
4. On the phone pick **Volunteer**: tap **Claim / ले लिया** on the top run, then **Picked up / उठा लिया**.
5. Back on the laptop, open that shelter as **Shelter** and lower its need. The phone gets a **"Plan changed"** card sending it to the next-highest need.
6. Open **Replay** to watch 15 Jan 2026 played back on the real shelters.

`[TO VERIFY]` the button labels and the demo-mode route once Task 7 (web) is finished.

---

## Screens

| Coordinator board | Volunteer run | Shelter request | Token card |
|---|---|---|---|
| `docs/screens/board.png` [TO ADD] | `docs/screens/volunteer.png` [TO ADD] | `docs/screens/shelter.png` [TO ADD] | `docs/screens/token.png` [TO ADD] |

Architecture diagram: `docs/architecture.svg` [TO ADD]

---

## How it works

1. **A shelter asks.** A caretaker taps counts in the app (big + and − buttons, no keyboard), or sends a Telegram text or Hindi voice note: "यमुना बाज़ार, आज रात पच्चीस कंबल चाहिए, छह बच्चे हैं" ("Yamuna Bazar, 25 blankets tonight, 6 children"). The bot reads it back. The caretaker taps ✅ to confirm.
2. **Code ranks the need.** The score uses tonight's IMD cold-wave level, how much is still missing, and the women/children, elderly and wet-night flags (weights [below](#ranking-weights)).
3. **A volunteer claims a run.** One DynamoDB transaction takes the units from the collection point's stock and from the shelter's need at the same time. If either would go below zero, the whole claim fails. The claim is held for **45 minutes**, then released automatically if nobody picks it up.
4. **Plans change on the road.** If the shelter's need drops while a volunteer is driving, DynamoDB Streams triggers a re-rank. The volunteer's phone is sent to the next-highest need over AppSync Events. `[TO VERIFY]` end-to-end redirect latency: `[measured] s`.
5. **The shelter confirms delivery.** The board shows outcome numbers, not totals: shelter requests met within 24 hours, and street clusters covered before 11 PM on cold-wave nights `[TO VERIFY: shown on the board]`.

**For someone with no phone:** a printed token card or poster (QR code plus a short code such as `BR-4K7`) lets any helper file "request for someone else". It records counts only. Every screen has a one-tap hand-off to **14461** (DUSIB) and **112** (emergency).

**For street clusters:** a drop point can be a landmark with an approximate head count ("AIIMS subway ≈ 40"), never a person. If a run heads to a spot already covered within about 200 m tonight, the volunteer gets a warning. "Quiet mode" logs "+1 covered (asleep)" in one tap, with no photo and no name `[TO VERIFY: built]`.

---

## Code decides, AI only reads

- **The AI never decides who gets help.** Priority is a fixed formula in [`core/src/rank.ts`](core/src/rank.ts), and claims are enforced by DynamoDB conditions.
- **Bedrock only reads messages.** Amazon Nova is called with forced tool use, so it can only fill a fixed schema (item counts and flags).
- **Every count is checked against the text.** A count is accepted only if code can find that number in the message, as digits or as a Hindi/Hinglish number word ("tees kambal", "दो सौ"). That code is in [`intake/src/numbers.ts`](intake/src/numbers.ts). If no number is found, the bot asks "कितने कंबल चाहिए?" ("How many blankets?") instead of guessing.
- **The caretaker confirms** every extracted need with one tap before it is saved.
- **Replies use templates.** If the model writes a reply containing a number that doesn't match the stored data, the templated text is sent instead.

Measured extraction accuracy on the fixture set of Hindi, Hinglish and English caretaker messages: `[TO VERIFY: n messages, x% with live Bedrock]`.

---

## Why each AWS service

Everything runs in **ap-south-1 (Mumbai)**, except the Bedrock call (see the note under the table).

| Service | What it does here | Why this one |
|---|---|---|
| **Amazon DynamoDB** (one table, on-demand, Streams, TTL) | Stock, needs, claims, deliveries, audit log | `TransactWriteItems` with conditions makes "no double claim, no negative stock" a database guarantee, not an app-code hope. Idle cost is near zero. |
| **AWS Lambda** (Node 22, TypeScript, arm64, Powertools) | HTTP API, stream fan-out, claim expiry, cold-night check, Telegram bot | Costs nothing at idle. Powertools gives structured logs (no personal data), metrics and tracing. |
| **Amazon API Gateway** (HTTP API) | The app's API, with per-route throttling | Cheapest front door, with a built-in JWT authorizer. |
| **Amazon Cognito** (Essentials, email one-time code) | Sign-in, with coordinator, volunteer, shelter and collection-point groups | 10,000 monthly users free. Email codes avoid Indian SMS registration (DLT), which a student project can't get ([AWS docs](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)). |
| **DynamoDB Streams → Lambda** | Re-ranks needs and detects over-committed claims (redirects) | One place turns data changes into live pushes. |
| **AWS AppSync Events** | Pushes the live board and redirect alerts to phones | Pub/sub over WebSocket with no connection table to manage. The app falls back to polling every 20 s. |
| **Amazon EventBridge Scheduler** | Releases a claim at exactly 45 minutes; checks the cold forecast every hour | One-time schedules fire on the minute. DynamoDB TTL can lag. |
| **Amazon Transcribe** (`hi-IN`) | Turns Hindi voice notes into text | Caretakers can speak instead of type. Accepts Telegram's OGG/Opus audio. |
| **Amazon Bedrock** (Amazon Nova Lite) | Reads the text into fixed fields: item counts and flags | Forced tool use plus code checks. It reads; it never ranks. |
| **Amazon Polly** (Kajal, Hindi) | Speaks the confirmation back in Hindi | For caretakers who prefer listening to reading. |
| **Amazon S3** | Holds voice notes for Transcribe | 7-day lifecycle deletion, public access blocked. |
| **AWS Amplify Hosting** | Serves the installable web app | HTTPS and a CDN from a git push. |
| **AWS Systems Manager Parameter Store** | Telegram bot token and webhook secret | SecureString, free at standard tier. |
| **Amazon SQS** (dead-letter queue) + **Amazon CloudWatch** alarms + **AWS X-Ray** | Catches failed stream and scheduler events; alarms when any land | A failed redirect or expiry is visible, not silent. |
| **AWS Budgets** | Alarm at $20 | Keeps the hackathon account safe. |
| **AWS CDK** (TypeScript) | The whole stack as code | Same language as the app; the stack doubles as documentation. |

Bedrock note: the plan calls `amazon.nova-lite-v1:0` with a plain model ID in `us-east-1` (`BEDROCK_REGION`), because our research found no in-region on-demand Nova model in Mumbai at the time ([research/04](../research/04-aws-architecture.md)). `[TO VERIFY]` in the console which region the deployed stack actually uses, and update this note.

---

## The race test

On a cold night, many volunteers can tap **Claim** on the same blankets. The test in [`api/test/race.test.ts`](api/test/race.test.ts) fires **50 claims at the same moment against 10 blankets**:

- exactly **10** succeed;
- the other 40 fail with reason `stock`;
- stock ends at **0**, never below;
- the shelter's remaining need goes from 100 to **90**.

It runs against DynamoDB Local in CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml) `[TO VERIFY: exists and green]`) and against the deployed table for the video.

```text
[PASTE REAL OUTPUT HERE, e.g. from `npx vitest run api/test/race.test.ts`]
race: 50 attempts, __ won, stock __
```

Other guarantees tested in [`api/test/repo.test.ts`](api/test/repo.test.ts): a retried claim with the same `claimId` (a flaky 2G connection) decrements stock once; expiry restores stock and need exactly once; delivery never pushes a reduced need below zero.

Test count: `[TO VERIFY: total tests passing]`.

---

## Ranking weights

From the header of [`core/src/rank.ts`](core/src/rank.ts). The priority score runs from 0 to 100:

| Part | Points |
|---|---|
| Tonight's cold (IMD level) | normal 10 · cold 25 · cold wave 40 · severe cold wave 55 |
| Items still missing | +1 per 2 items not yet delivered, up to +20 |
| Women or children present (flag, or a women/children/family shelter) | +10 |
| Elderly people present | +8 |
| Wet night (need flag, or the night itself is wet) | +7 |

The maximum is 55 + 20 + 10 + 8 + 7 = 100. A closed need scores 0. Runs are sorted by priority, then by shorter distance. Each run comes from the nearest collection point that can cover the whole need; if none can, from the point with the most stock. A run never asks for more than the point has or the shelter still needs.

**Cold levels follow IMD's rules for the plains** ([IMD FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)), in [`core/src/cold.ts`](core/src/cold.ts):

- **Cold wave:** minimum ≤ 4°C, or ≤ 10°C with a departure from normal of −4.5°C or more.
- **Severe cold wave:** minimum ≤ 2°C, or a departure of −6.4°C or more.

The weights are our judgement, not a validated model. They should be tuned with NGOs.

---

## Privacy

- **Counts only.** We store how many people and items there are, never names, faces, photos, phone numbers, Aadhaar numbers or the locations of individual homeless people.
- **Clusters, not people.** Street drop points are landmarks with an approximate head count, visible only to signed-in coordinators. Times and places of drops are never published.
- **Shelter caretaker phone numbers** in the DUSIB source data are dropped on import ([`scripts/clean-shelters.ts`](scripts/clean-shelters.ts); a test checks that no phone field survives).
- **Voice notes** from caretakers are deleted after 7 days by an S3 lifecycle rule.
- **Logs** carry ids and counts, not message text `[TO VERIFY]`.
- **No ID needed** from anyone being helped. ID demands keep people out of shelters ([Frontline, Jan 2025](https://frontline.thehindu.com/society/delhi-election-2025-winter-homeless-shelters-overcrowding-basic-amenities-dusib-dda-demolitions-beautification/article69100222.ece)).

---

## What's real vs simulated

| Piece | Status |
|---|---|
| 237 DUSIB shelters (name, type, purpose, district, capacity, location) | **Real**, from DUSIB's public map. 183 have usable coordinates; 54 fall outside Delhi and are listed as "location unknown", not mapped. |
| 15 Jan 2026 weather (Safdarjung 2.9°C, cold wave, fog) | **Real**, IMD. |
| Tonight's cold level | **Real** forecast from Open-Meteo, corrected for warm bias (see limits). |
| Needs, volunteers and stock in demo mode and the replay | **Simulated**, labelled "Simulated needs on real shelters" in the app. |
| The 6 collection points | **Simulated**, labelled "Demo collection point". They are real places, but none of them has agreed to anything. |
| Claims, expiry, redirects, delivery | **Real code on real AWS**, `[TO VERIFY: deployed]`. |
| Telegram text and Hindi voice intake (Transcribe, Bedrock, Polly) | **Real** `[TO VERIFY: deployed and working end to end]`. The voice note in the video is recorded for the demo by a consenting adult, not by a shelter caretaker. |
| Token cards and posters | **Real**, printable from the app. |
| Missed-call voice menu (Amazon Connect) | **Design only.** No Indian number. |
| SMS, WhatsApp, USSD | **Not built.** Roadmap. |
| A pilot with an NGO | **None yet.** |

---

## Known limits

- **No Indian phone number or SMS yet.** Sending SMS to Indian numbers needs TRAI DLT registration with an organisation's PAN, TAN, GSTIN and CIN ([AWS docs](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html); [TRAI](http://trai.gov.in/advice-to-senders)). A student can't get that. Production needs an NGO or DUSIB partner that owns the registration. Until then, caretakers use the app or Telegram.
- **Open-Meteo runs warm.** Its archive shows Delhi's coldest night of winter 2024-25 at 7.0°C, while ground reports had about 4.2°C ([research/03](../research/03-language-money-city.md); [CHD](https://www.linkedin.com/posts/chdindia_delhiwinter-homelessness-publichealth-activity-7416426801301848064-0P11)). We subtract 3°C from the forecast minimum. That is a rough correction from one comparison, not a calibration. IMD's own API needs IP whitelisting, which we didn't have time to get ([api.imd.gov.in](https://api.imd.gov.in/public/api_reference.html)).
- **DUSIB's data has flaws.** In the public map, latitude and longitude were swapped in 65 rows, 54 shelters still fall outside Delhi, and the capacities add up to 15,938 against the official 7,092 ([DUSIB map](https://delhishelterboard.in/night-shelter/map/); [Winter Action Plan](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)). The date of the data is unknown. We show it as given and let caretakers add their own timestamped count next to it.
- **Hindi and English only.** Transcribe has no Urdu, Bhojpuri or Maithili speech ([Transcribe languages](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)).
- **Not piloted.** No NGO has used it yet. The priority weights are our judgement.
- **Routing is straight-line distance**, not road distance. The volunteer gets a "Navigate" link to a maps app `[TO VERIFY]`.
- **Telegram** needs a smartphone and data. It is for caretakers, not for the people being helped.

---

## Cost

Our estimate for **one city (50 shelters, 500 volunteers, 20,000 messages a month) is about $31 a month** in Mumbai, from the AWS Price List API on 18 Dec 2026. Bedrock is about half of it; using the in-region Nova Lite v1 model brings it to about $18. The full arithmetic is in [research/03, section B3](../research/03-language-money-city.md). This is an estimate, not a bill.

Measured spend for the hackathon (from AWS Cost Explorer): `[TO VERIFY: $__ over __ days]`.

---

## Data credits and licences

| Data | Source | Licence / terms |
|---|---|---|
| Night shelter list and locations | [Delhi Urban Shelter Improvement Board (DUSIB) map](https://delhishelterboard.in/night-shelter/map/) | Public government website. `[TO VERIFY]` no explicit licence found; used for a non-commercial demo with credit. |
| Daily minimum temperatures, cold-wave rules | [India Meteorological Department](https://mausam.imd.gov.in/) (monthly reports, [cold-wave FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)) | Public reports, cited. |
| Forecasts | [Open-Meteo](https://open-meteo.com/) | CC BY 4.0. Free for non-commercial use. `[TO VERIFY]` current terms. |
| Map tiles and data | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | ODbL. The attribution is shown on the map. |
| Map library | [Leaflet](https://leafletjs.com/) | BSD-2-Clause |

Ground-reality research (shelter conditions, NGO practice, Hindi UX) is in [`../research/`](../research) with a source link on every fact `[TO VERIFY: copy research/ into the repo, or link it, before submitting]`.

---

## AI tools used

- **Claude Code** (Anthropic) was the coding agent. It wrote most of the code and tests from a plan I wrote, and helped with the research and these documents.
- **What I decided myself:** the problem and the people it's for; "code decides, AI only reads"; counts only, no faces or names; the ranking weights; what to label as simulated; the AWS architecture; and what to cut.
- **In the product:** Amazon Bedrock (Nova Lite) reads caretaker messages into fixed fields. It does not rank needs or make decisions.
- `[TO VERIFY]` if the video narration uses text-to-speech, name the tool here.

---

## Run it locally (no AWS account needed)

Requires Node 22+ and Java 17+ (for DynamoDB Local).

```bash
git clone [REPO_URL] && cd blanket-run
npm install
bash scripts/ddb-local.sh &          # DynamoDB Local on :8000 (downloads from AWS once)
npx vitest run                       # all tests, including the race test
npx tsx scripts/seed.ts              # [TO VERIFY] loads shelters, demo stock and needs
npx tsx api/src/local-server.ts      # [TO VERIFY] API on :3001
npm run dev -w web                   # [TO VERIFY] web app on :5173
```

Bedrock is faked in tests. To run the extraction tests against real Bedrock: `BEDROCK_LIVE=1 npx vitest run intake/test/extract.live.test.ts` (needs AWS credentials).

## Deploy

```bash
cd infra
npx cdk bootstrap                    # once per account and region
npx cdk deploy                       # [TO VERIFY] stack name and outputs
# Create the Telegram secrets by hand (not in CDK):
aws ssm put-parameter --name /blanket-run/telegram-token  --type SecureString --value '<token>'
aws ssm put-parameter --name /blanket-run/telegram-secret --type SecureString --value '<random>'
npx tsx scripts/seed.ts --aws        # [TO VERIFY] flag name
curl "$API_URL/night"                # smoke test: returns 200
```

Never enable AWS Organizations, Control Tower or IAM Identity Center on a Free-plan account: the credits stop applying ([research/04](../research/04-aws-architecture.md)).

---

## Licence

`[TO VERIFY]` choose a licence (e.g. MIT) and add `LICENSE`.
