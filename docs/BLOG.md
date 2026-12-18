<!--
Draft for AWS Builder Center. Target ~900 words in the body.
Title options:
  1. Ten blankets, fifty volunteers: who gets them on Delhi's coldest night?
  2. The coldest night of the month, replayed: getting donated blankets to Delhi's shelters on AWS
Description field (one sentence):
  Donated blankets pile up in one place while a shelter across Delhi runs out. How I built a supply layer on AWS that can't double-claim a blanket, takes requests as Hindi voice notes, and re-routes volunteers mid-drive. Built solo for WeMakeDevs × AWS Winter Hacks.
Tags: hackathon, amazon-dynamodb, aws-lambda, amazon-transcribe, amazon-bedrock, amazon-polly, aws-amplify, aws-cdk
Images to upload (each with a one-line factual caption):
  - board.png: "The coordinator board on the replay of 15 Jan 2026: needs ranked by cold, flags and unmet count."
  - redirect.png: "A volunteer's phone after the shelter's need was met mid-route."
  - architecture.svg/png: "One CDK stack in ap-south-1. Bedrock in [region]."
Every [measured] and [TO VERIFY] must be filled with a real figure or the sentence cut before publishing.
-->

# Ten blankets, fifty volunteers: who gets them on Delhi's coldest night?

On 15 January 2026, Safdarjung recorded **2.9°C**, the coldest night of the month, in dense fog ([IMD](https://mausam.imd.gov.in/newdelhi/archive/2026-02-03/press_release_en.pdf)). Picture Rukhsana, a volunteer coordinator at a small Delhi NGO, at 9 PM that night. (She is a composite; the night is real.) She has about 300 donated blankets in three places, 40 volunteers in a WhatsApp group, and twelve shelters calling. She doesn't know which one is out *tonight*.

Delhi's shelter board has 7,092 beds in 197 shelters ([DUSIB](https://delhishelterboard.in/main/wp-content/uploads/2025/11/Final-Winter-Action-Plan-2025-26.pdf)). An NGO headcount estimates about 3 lakh homeless people ([SAM:BKS](https://hlrn.org.in/documents/Press_Note_Homeless_Headcount_2024_SAM_BKS.pdf)). A donation blanket costs ₹100–300 ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html)). Money isn't the bottleneck. Logistics is.

I built **Blanket Run** solo in three days for WeMakeDevs × AWS Winter Hacks. Try it without logging in: [LIVE_URL], or replay 15 Jan 2026: [LIVE_URL/replay].

## The idea

Blanket Run is a supply layer. It doesn't run shelters or rescue; DUSIB already has a 24×7 control room (14461) and rescue vans. It gets the right item to the right place on the right night:

- **Needs ranked by the cold.** IMD's cold-wave rules, unmet count, and women/children, elderly and wet-night flags.
- **Claims that can't overbook.** Two volunteers can never take the same blanket.
- **Hindi voice intake.** A shelter caretaker sends a voice note on Telegram.
- **Mid-route redirect.** If a shelter gets enough while you're driving, your phone sends you to the next one.
- **A token card** so someone with no phone can be helped through any helper.

## Code decides, AI only reads

A caretaker says "यमुना बाज़ार, आज रात पच्चीस कंबल चाहिए, छह बच्चे हैं" ("Yamuna Bazar, 25 blankets tonight, 6 children"). Amazon Transcribe (`hi-IN`) writes it down. Amazon Bedrock (Nova Lite) is called with forced tool use, so it can only fill a fixed schema of item counts and flags. Then code checks every count against the text: a number must appear as digits or as a Hindi/Hinglish number word, or the bot asks "कितने कंबल चाहिए?" instead of guessing. The caretaker confirms with one tap.

Priority is a documented formula, not a model: cold level (10–55 points), missing items (up to 20), women or children (+10), elderly (+8), wet night (+7). We store counts only: no names, faces or ID numbers.

## How it runs on AWS

| Service | What it does here, and why |
|---|---|
| DynamoDB (single table) | Stock, needs, claims. `TransactWriteItems` makes "no negative stock" a database rule. |
| Lambda (TypeScript, arm64, Powertools) | API, stream fan-out, expiry, cold check, Telegram. Free at idle. |
| API Gateway HTTP API + Cognito | Front door with a JWT check. Email codes, because Indian SMS needs DLT registration. |
| DynamoDB Streams → Lambda | Re-ranks needs and finds over-committed claims. |
| AppSync Events | Pushes the board and redirects to phones, with polling as fallback. |
| EventBridge Scheduler | Releases a claim at exactly 45 minutes; checks the forecast hourly. |
| Transcribe, Bedrock, Polly (Kajal) | Hindi voice in, fixed fields out, Hindi voice back. |
| S3 | Voice notes, deleted after 7 days. |
| Amplify Hosting | The installable web app. |
| SQS DLQ, CloudWatch, X-Ray, Budgets | Failures are visible; spend is capped. |
| CDK | One stack in ap-south-1. |

The claim is one transaction with three conditions:

```text
Stock  POINT#p1   available.blanket >= :q        → available.blanket -= :q
Need   NEED#n7    status = open AND remaining.blanket >= :q → remaining.blanket -= :q
Claim  CLAIM#c42  attribute_not_exists(PK)       → put
ClientRequestToken = claimId   (a retry on flaky 2G doesn't claim twice)
```

If any condition fails, nothing changes.

## What fought back

<!-- Keep only bugs that actually happened. Three or four, each with "What I learned". Candidates from the research, to confirm or replace: -->

**1. [TO VERIFY: real bug] Open-Meteo runs warm.** Its archive put Delhi's coldest night of winter 2024-25 at 7.0°C; ground reports said about 4.2°C. A forecast that's 3°C warm turns a cold wave into a "cold" night, and the ranking drops. I subtract 3°C and say so in the README. *What I learned:* [one line].

**2. DUSIB's shelter coordinates.** The public map had latitude and longitude swapped in 65 rows, and 54 of 237 shelters still landed outside Delhi. The importer swaps them back, drops anything outside Delhi's box, and lists those shelters as "location unknown" rather than routing volunteers to a point outside the city. *What I learned:* [one line].

**3. [TO VERIFY: real bug] [Bedrock region / quota, or a Streams/AppSync ordering surprise in the redirect, or Telegram's OGG voice format for Transcribe].** [What happened, what I changed.] *What I learned:* [one line].

**4. [TO VERIFY: real bug] ["do" means two, or "give"].** In Hinglish "do kambal" is two blankets, but "bhej do" is "send it". The number reader treats "do" as 2 only before a noun. [Describe what failed first.] *What I learned:* [one line].

## Numbers

- Race test: 50 claims at once against 10 blankets. **[measured] won**, stock **[measured]**, never negative. Runs in CI against DynamoDB Local.
- Redirect, from the shelter's tap to the volunteer's phone: **[measured] s**.
- Replay of 15 Jan 2026: **[measured]** shelters reached by midnight, **0** duplicate runs [TO VERIFY].
- Hindi/Hinglish extraction: **[measured]%** of [n] test messages correct with live Bedrock.
- Tests: **[measured]** passing.
- Cost: estimated about $31 a month for one city (50 shelters, 500 volunteers, 20,000 messages), from the AWS Price List API; about $18 with in-region Nova Lite v1. This is arithmetic, not a bill. Hackathon spend: [measured].

## Honest limits

It's not piloted with any NGO yet. The missed-call phone line is a design, not live, and there's no SMS until a partner with DLT registration signs up. Volunteers and needs in the replay are simulated, on real shelters and real weather. The priority weights are my judgement. Hindi and English only. Next: one NGO for the rest of this winter.

## How I built it

Solo, 17–20 December. Claude Code was my coding agent: it wrote most of the code and tests from a plan I wrote, and helped with research and these docs. I decided the problem, the "code decides, AI only reads" rule, counts-only privacy, the weights, the architecture, and what to cut. [TO VERIFY: if the video narration is TTS, name the tool here.]

**Links:** [Video: VIDEO_URL] · [Repo: REPO_URL] · [Live: LIVE_URL] · [Replay 15 Jan 2026: LIVE_URL/replay]

*Built for AWS Winter Hacks, part of the WeMakeDevs × AWS Builder Center Bharat Builds Tour.*
