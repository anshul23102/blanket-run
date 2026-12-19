<!--
Draft for AWS Builder Center. Target ~1,000 words in the body.
Title options:
  1. Ten blankets, fifty volunteers: who gets them on Delhi's coldest night?
  2. The coldest night of the month, replayed: getting donated blankets to Delhi's shelters on AWS
Description field (one sentence):
  Donated blankets pile up in one place while a shelter across Delhi runs out. How I built a supply layer on AWS that can't double-claim a blanket, reads Hindi and Hinglish requests, and re-routes volunteers mid-drive. Built solo for WeMakeDevs x AWS Winter Hacks.
Tags: hackathon, amazon-dynamodb, aws-lambda, amazon-bedrock, amazon-polly, aws-amplify, aws-cdk
Images (each with a one-line factual caption):
  - board.png: "The coordinator board on the replay of 15 Jan 2026."  [TO ADD]
  - redirect.png: "A volunteer's phone after the shelter's need was met mid-route."  [TO ADD]
  - architecture.svg/png: "One CDK stack in ap-southeast-2. Bedrock in us-east-1."  [TO ADD]
Every [TO VERIFY] must be filled with a real figure or the sentence cut before publishing.
-->

# Ten blankets, fifty volunteers: who gets them on Delhi's coldest night?

On 15 January 2026, Safdarjung recorded **2.9°C**, the coldest night of the month, in dense fog ([IMD](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)). Picture Rukhsana, a volunteer coordinator at a small Delhi NGO, at 9 PM that night. (She is a composite; the night is real.) She has about 300 donated blankets in three places, 40 volunteers in a WhatsApp group, and twelve shelters calling. She doesn't know which one is out *tonight*.

Delhi's shelter board has 7,092 beds in 197 shelters ([DUSIB](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)). An NGO headcount estimates about 3 lakh homeless people ([SAM:BKS](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf)). A donation blanket costs ₹100-300 ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html)). Money isn't the bottleneck. Logistics is.

I built **Blanket Run** solo, as a final-year student, for WeMakeDevs × AWS Winter Hacks (team TeamBreezy). Try it with no sign-in: <https://main.d380llrm3jsq1m.amplifyapp.com> (it opens in Hindi; tap "Try the demo"). The Telegram bot is at <https://t.me/BlanketRunDelhi_bot>.

## The idea

Blanket Run is a supply layer. It doesn't run shelters or rescue; DUSIB already has a 24×7 control room (14461). It gets the right item to the right place on the right night:

- **Needs ranked by the cold.** IMD's cold-wave rules, the official NDMA SACHET alert feed (which can raise the night's level, never lower it), unmet count, and women/children, elderly and wet-night flags.
- **Claims that can't overbook.** Two volunteers can never take the same blanket.
- **Hindi and Hinglish requests.** A caretaker types "30 kambal chahiye, 8 bachche hain" on Telegram and confirms a card.
- **Mid-route redirect.** If a shelter gets enough while you're driving, your phone sends you to the next one.
- **A token card** so someone with no phone can be helped through any helper.
- **Real feeds:** DUSIB's daily occupancy (counts and capacity only), Open-Meteo forecast and air quality, Goonj drop-off centres, an emergency sheet with `tel:` links. No government system offers an inbound API, so the link to 112 or helplines is a dial link, not an integration. Blanket Run doesn't call for you.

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
| S3 | Voice and analytics buckets with lifecycle rules. |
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

**1. The shelter map had its coordinates swapped.** DUSIB's public map data had latitude and longitude the wrong way round, and after fixing that, 54 of 237 shelters still landed outside Delhi. I cleaned the data and flagged those shelters "location unknown" rather than send a volunteer to a point outside the city. *Lesson:* never trust a public dataset's coordinates; check them against the city's bounding box.

**2. The first deploy rolled back.** The API stage's per-route throttles were created before the routes they name. Explicit dependencies between the stage and the routes fixed it. *Lesson:* CloudFormation order is not obvious; read the failure event, not the summary.

**3. The board's outcome tiles were empty on the real API.** The server sent `metrics` while the screen read `outcomes`, so only the demo worked. I fixed the contract. *Lesson:* a demo that uses a mock backend can hide a broken contract; test against the deployed API.

**4. "do" is a number and a verb.** In Hinglish "do kambal" is two blankets, but "bhej do" means "send it". The number reader first read it as 2. Now "do" counts only when a noun follows. *Lesson:* test with real phrasing, not just clean sentences.

**5. A new rule broke an old test.** After adding "max 3 active claims per volunteer", an integration test that reused the same volunteer names failed on its 4th run. Unique names per run fixed it. *Lesson:* a business rule changes what "independent test" means.

**6. The account fought back too.** I found, by testing each service before building on it, that AWS showed "verification" errors and that an organization-level policy blocks Amazon Transcribe on this account type. So Hindi voice notes in don't work: the bot politely asks the sender to type. Hindi voice replies through Polly do work. Lambda concurrency is capped at 10 (an increase request is with AWS support `[TO VERIFY: raised?]`), SES is in sandbox so sign-in uses admin-created accounts, and WAF/CloudFront aren't available for this project type, so I added in-app limits and API throttles. *Lesson:* test the platform's limits on day one.

## Numbers

- **592** automated tests pass (1 live-AI test is skipped because it needs credentials).
- Race test on AWS: 50 attempts, **10 won**, stock **0**, need remaining **90**, 2972 ms.
- Local load test (DynamoDB Local on an M2 MacBook; checks correctness, not AWS throughput): zero oversells and zero duplicate claims; 200 simultaneous claims on 100 units gave exactly 100 wins. See `docs/LOADTEST.md`.
- Extraction: 93.2% of 44 messages, 0 invented counts.
- Cost: about **$31 a month for one city** (50 shelters, 500 volunteers, 20,000 messages) is an **estimate** priced for Mumbai from the AWS Price List API, not a bill; Sydney prices may differ. Hackathon spend so far: `[TO VERIFY from Cost Explorer]`.
- Redirect latency on AWS: `[TO VERIFY: not measured]`.

## Honest limits

It's not piloted with any NGO. Needs on real shelters are simulated and labelled; official feeds are real. There is no Indian phone number, SMS, WhatsApp or USSD, because SMS to Indian numbers needs DLT registration an NGO partner would have to hold. Hindi voice notes in are blocked on this account. The priority weights are my judgement. Hindi and English only. Next: one NGO for the rest of this winter.

## How I built it

Solo, 17-20 December. Claude Code (Claude Opus 5.5 and Sonnet 5.5) wrote most of the code, tests and research from a plan I wrote. I reviewed the AI-written code by running the tests and live checks. I decided the problem, the "code decides, AI only reads" rule, counts-only privacy, the weights, the architecture, and what to cut. `[TO VERIFY: narration is my own voice; if text-to-speech, name the tool.]`

**Links:** [Video: VIDEO_URL] · [Repo: REPO_URL] · [Live app](https://main.d380llrm3jsq1m.amplifyapp.com) · [Telegram bot](https://t.me/BlanketRunDelhi_bot)

*Built for AWS Winter Hacks, part of the WeMakeDevs × AWS Builder Center Bharat Builds Tour.*
