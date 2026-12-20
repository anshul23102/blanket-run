<!--
Draft for AWS Builder Center. Target ~1,000 words in the body.
Title options:
  1. Ten blankets, fifty volunteers: who gets them on a cold Delhi night?
  2. A cold Delhi night, replayed: getting donated blankets to Delhi's shelters on AWS
Description field (one sentence):
  Donated blankets pile up in one place while a shelter across Delhi runs out. How I built a supply layer on AWS that can't double-claim a blanket, reads Hindi and Hinglish requests, and re-routes volunteers mid-drive. Built solo for WeMakeDevs x AWS Winter Hacks.
Tags: hackathon, amazon-dynamodb, aws-lambda, amazon-bedrock, amazon-polly, aws-amplify, aws-cdk
Images (each with a one-line factual caption):
  - dashboard.png: "The Dashboard in demo mode: simulated needs on real DUSIB shelters."  [TO ADD]
  - directory.png: "The Directory: 48 helplines and organisations, each labelled verified, other source or unverified."  [TO ADD]
  - redirect.png: "A volunteer's phone after the shelter's need was met mid-route."  [TO ADD]
  - architecture.svg/png: "One CDK stack in ap-southeast-2. Bedrock in us-east-1."  [TO ADD]
Before publishing, replace the OWNER placeholders in the text (spend, narration source, links) and add the images. The Telegram sentence is already worded as "built and tested, not live"; change it only after you have seen the bot answer. `docs/architecture.svg` now exists (a first version drawn from `infra/`): export it as a PNG for the post.
-->

# Ten blankets, fifty volunteers: who gets them on a cold Delhi night?

On 15 January 2026, Safdarjung recorded **2.9°C**, the coldest night of the month, in dense fog ([IMD](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)). Picture Rukhsana, a volunteer coordinator at a small Delhi NGO, at 9 PM that night. (She is a composite; the night is real.) She is juggling donated blankets in a few places and shelters calling, and she doesn't know which one is out *tonight*. (In the demo, simulated from the seed: 300 blankets in three collection points and 15 open requests.)

Delhi's shelter board has 7,092 beds in 197 shelters in its Winter Action Plan ([DUSIB](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)); its live list is bigger (383 locations, 20,900 beds on paper) and I have not reconciled the two. An NGO headcount estimates about 3 lakh homeless people ([SAM:BKS](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf)). A donation blanket costs ₹100-300 ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html)). Money isn't the bottleneck. Logistics is.

I built **Blanket Run** solo, as a final-year student, for WeMakeDevs × AWS Winter Hacks (team TeamBreezy). Try it with no sign-in: <https://main.d380llrm3jsq1m.amplifyapp.com> (it opens in Hindi; tap "Try the demo"). The Telegram intake handler and its demo reply are built and tested, and the handler is deployed as a Lambda, but the bot does not answer yet: I never set its token or webhook (owner checklist), so I do not claim it is live.

## The idea

Blanket Run is a supply layer. It doesn't run shelters or rescue; DUSIB already has a 24×7 control room (14461). It gets the right item to the right place on the right night:

- **Needs ranked by the cold.** IMD's cold-wave rules, the official NDMA SACHET alert feed (which can raise the night's level, never lower it), unmet count, and women/children, elderly and wet-night flags.
- **Claims that can't overbook.** Two volunteers can never take the same blanket.
- **Hindi and Hinglish requests.** A caretaker taps counts in the app, reads them back and says yes, or (once the bot token and webhook are set; not live today) types "30 kambal chahiye, 8 bachche hain" on Telegram and confirms a card.
- **Mid-route redirect.** If a shelter gets enough while you're driving, your phone sends you to the next one, and the alert stays in a bell in the header. Alerts are opt-in and need the app open or in the background: there is no push to a closed app, and on iPhone they need the app on the Home Screen.
- **A token card** so someone with no phone can be helped through any helper.
- **Real feeds:** DUSIB's daily occupancy (counts and capacity only), Open-Meteo forecast and air quality, Goonj drop-off centres, an emergency sheet with `tel:` links. No government system offers an inbound API, so the link to 112 or helplines is a dial link, not an integration. Blanket Run doesn't call for you.

## What changed in the last 48 hours

The last two days went into making it usable on a bad night, not into new AWS services. On 19 and 20 December I redesigned the whole web app ("Raat Patti", the night strip) after measuring that the old Board page was 11,238 px tall on a phone. It is now separate pages, each with its own address: Dashboard, Needs, Runs, Stock, Map, Districts and shelters, Directory, Reports and print, Help, plus the caretaker's Shelter flow.

- **One language per screen.** Each screen shows the language you chose. Both languages appear together only for safety items (helplines, what to say on the phone, rescue and ID-refused cards, hold-expiry warnings), or when you tap "Both". The design doc and policy are in the repo.
- **All 383 DUSIB locations.** I had been using 237. The saved DUSIB list has 383 locations and 20,900 beds on paper. 183 have coordinates and appear on the map. In the latest occupancy report I saved (18 Dec), 292 locations filed a head count and 91 did not; the app says "not reported", never "empty". DUSIB's own districts are its older 11 labels; a 13-district view (Delhi's new districts, from 1 January 2026) is derived by me from the coordinates and covers only shelters that have them.
- **A Directory** of 48 helplines and organisations, each labelled verified (19), from another source (20) or unverified (9). Unverified and conflicting entries are hidden unless you ask. Two official Delhi pages disagree on the ambulance number; the app shows 102.
- **Helplines on every run:** 112, 102, 1091, 181, 1098, each marked official or unverified from the government pages I read on 19 Dec. I have not phoned them.
- **One temperature.** An audit found different screens showing 7.5, 3 and 2.9°C. Now one function decides the number, its source and its age, and demo values say "Simulated / Demo".
- **Dashboard and Needs:** a "What to do first" list worked out by code (not a model), every open request ranked with the reason it ranks there, and a counts-only text for the WhatsApp group.
- **Runs and Stock:** open runs for volunteers; for a coordinator, runs on the way and how long each hold has left; each collection point's stock as "nights of cover". Caretaker bundles come with a read-back and a Cancel window; a volunteer's take, picked up and delivered have an undo and a hold meter. "Hand back" hides the run on that phone only, because the server has no release call: the 45-minute hold still ends by itself.
- **Hindi Listen button**, shown only when the phone has a Hindi voice.
- **Paper:** a delivery slip (not an official DUSIB form) and an A4 "how to ask" poster, plus "ID refused" and "needs rescue tonight" cards that prefill what to say on the phone.
- **Offline shell and install hint**, and an accessibility audit with fixes. That audit was done before the redesign and has not been repeated on the new pages (`docs/A11Y-AUDIT.md` in the repo).
- **Telegram demo reply:** a chat that isn't linked gets a labelled demo card and "nothing was saved".
- **Alarm forwarding, written but not deployed:** CDK code that sends the dead-letter-queue alarm, Lambda error alarms and the budget alert to an operator Telegram chat. It needs two SSM parameters I haven't created, so today an alarm reaches a person only if a budget email was set.

The "Help near you" lookup (nearest hospitals, police and shelters with space) now sits on the Help page, below the accordions. It sorts by distance only after you tap "use my location" or pick an area, and the location stays on the phone.

## Code decides, AI only reads

Amazon Bedrock (Nova Lite) is called with forced tool use, so it can only fill a fixed schema of item counts and flags. Then code checks every count against the text: a number must appear as digits or as a Hindi/Hinglish number word, or the bot asks "कितने कंबल चाहिए?" instead of guessing. The caretaker confirms with one tap.

I measured this live against Nova Lite: **93.2% of 44 Hindi, Hinglish and English test messages** were read correctly, with **0 invented counts**. The 3 misses became follow-up questions, not wrong needs.

Priority is a documented formula, not a model: cold level (10-55 points), missing items (up to 20), women or children (+10), elderly (+8), wet night (+7). We store counts only: no names, faces, ID, religion or nationality. Women/children cluster locations are blurred for non-coordinators, sightings fade, nothing is shared with enforcement, and there is a Delete-my-data endpoint.

## How it runs on AWS

Everything is in **Asia Pacific (Sydney), ap-southeast-2**. That wasn't my choice: AWS's new project-style accounts assign a Region by the country of the contact address (India → Sydney), and it can't be changed. Bedrock is called in us-east-1.

| Service | What it does here, and why |
|---|---|
| DynamoDB (single table) | Stock, needs, claims. `TransactWriteItems` makes "no negative stock" a database rule. |
| Lambda (TypeScript, arm64) | API, stream fan-out, expiry, cold check, feeds, Telegram. Free at idle. |
| API Gateway HTTP API + Cognito | Front door with a JWT check and per-route throttles. Admin-created accounts. |
| DynamoDB Streams → Lambda | Re-ranks needs and finds over-committed claims. |
| AppSync Events | Pushes the board and redirects to phones, with polling as fallback. |
| EventBridge Scheduler | Releases a claim at 45 minutes; checks the cold; syncs official feeds. |
| Bedrock, Polly | Reads text into fixed fields; speaks Hindi back. |
| S3 | A voice bucket (objects expire after 7 days) and a counts-only analytics archive (versioned, Object Lock). |
| Amplify Hosting | The web app. |
| SQS DLQ, CloudWatch | Failures are visible. |
| CDK | One stack. |

The claim is one transaction with three conditions:

```text
Stock  POINT#p1   available.blanket >= :q        → available.blanket -= :q
Need   NEED#n7    status = open AND remaining.blanket >= :q → remaining.blanket -= :q
Claim  CLAIM#c42  attribute_not_exists(PK)       → put
ClientRequestToken = claimId   (a retry on a flaky connection doesn't claim twice)
```

If any condition fails, nothing changes. I ran the race against the deployed table: 50 volunteers claim 1 blanket each from a stock of 10.

```text
race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms
```

## What fought back

Each of these really happened.

**1. The shelter map had its coordinates swapped.** DUSIB's public map data had latitude and longitude the wrong way round, and after fixing that, many shelters still had no usable location (today, 200 of 383). I flagged those "location unknown" and left them off the map rather than send a volunteer to a point outside the city, or guess. *Lesson:* never trust a public dataset's coordinates; check them against the city's bounding box.

**2. The first deploy rolled back.** The API stage's per-route throttles were created before the routes they name. Explicit dependencies between the stage and the routes fixed it. *Lesson:* CloudFormation order is not obvious; read the failure event, not the summary.

**3. The board's outcome tiles were empty on the real API.** The server sent `metrics` while the screen read `outcomes`, so only the demo worked. I fixed the contract. *Lesson:* a demo that uses a mock backend can hide a broken contract; test against the deployed API.

**4. "do" is a number and a verb.** In Hinglish "do kambal" is two blankets, but "bhej do" means "send it". The number reader first read it as 2. Now "do" counts only when a noun follows. *Lesson:* test with real phrasing, not just clean sentences.

**5. A new rule broke an old test.** After adding "max 3 active claims per volunteer", an integration test that reused the same volunteer names failed on its 4th run. Unique names per run fixed it. *Lesson:* a business rule changes what "independent test" means.

**6. The account fought back too.** I found, by testing each service before building on it, that AWS showed "verification" errors and that an organization-level policy blocks Amazon Transcribe on this account type. So Hindi voice notes in don't work: the bot politely asks the sender to type. Hindi voice replies through Polly do work. Lambda concurrency is capped at 10 (I filed an increase request with AWS support; the stack sets no reserved concurrency, so I assume it is still 10), SES is in sandbox so sign-in uses admin-created accounts, and WAF/CloudFront aren't available for this project type, so I added in-app limits and API throttles. *Lesson:* test the platform's limits on day one.

## Numbers

- **1,274** automated tests pass, 1 skipped (90 files; the live-AI test needs credentials); `npx vitest run` on 20 Dec 2026. **92** Playwright end-to-end checks pass, 0 fail, at phone and laptop sizes, on the dev server (so they don't cover the installed-app cache); 38 more are skipped by design (the 320 px checks run once). Built entry chunk: 142.8 kB gzip.
- Race test on AWS: 50 attempts, **10 won**, stock **0**, need remaining **90**, 2972 ms.
- Local load test (DynamoDB Local on an M2 MacBook; checks correctness, not AWS throughput): zero oversells and zero duplicate claims; 200 simultaneous claims on 100 units gave exactly 100 wins. See `docs/LOADTEST.md`.
- Extraction: 93.2% of 44 messages, 0 invented counts.
- Cost: about **$31 a month for one city** (50 shelters, 500 volunteers, 20,000 messages) is an **estimate** priced for Mumbai from the AWS Price List API, not a bill; Sydney prices may differ. Actual hackathon spend: SPEND_TO_BE_ADDED_BY_OWNER_FROM_COST_EXPLORER.
- Redirect latency on AWS: not measured, so I make no latency claim.

## Honest limits

It's not piloted with any NGO. Needs on real shelters are simulated and labelled; official feeds are real. The Hindi hasn't been read by a native speaker (the 13 district names are translations, and only New Delhi's is marked confirmed), and the accessibility audit used Chrome, not a real screen reader, and was run before the redesign. Notifications don't reach a closed app, and I haven't tried them on a real iPhone. There is no Indian phone number, SMS, WhatsApp or USSD, because SMS to Indian numbers needs DLT registration an NGO partner would have to hold. Hindi voice notes in are blocked on this account. The priority weights are my judgement. Hindi and English only. Next: one NGO for the rest of this winter.

## How I built it

Solo, 17-20 December. Claude Code (Claude Opus 5.5 and Sonnet 5.5) wrote most of the code, tests and research from a plan I wrote. I checked the AI-written code by running the tests and live checks. I decided the problem, the "code decides, AI only reads" rule, counts-only privacy, the weights, the architecture, and what to cut. The video narration is NARRATION_SOURCE_TO_BE_CONFIRMED_BY_OWNER (own voice, or name the text-to-speech tool).

**Links:** [Video: VIDEO_URL] · [Repo](https://github.com/anshul23102/blanket-run) · [Live app](https://main.d380llrm3jsq1m.amplifyapp.com) · Telegram bot (not live yet; handler and tests are in the repo)

*Built for AWS Winter Hacks, part of the WeMakeDevs × AWS Builder Center Bharat Builds Tour.*
