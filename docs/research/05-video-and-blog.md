# 05 — Demo video and Builder Center blog: what past winners did, and the plan for Blanket Run

Researched 18 Dec 2026. Judges see a YouTube video (under 3 minutes), the repo and the writeup. Environmental Hacks was scored by 32 judges on **idea and impact, how well it was built on AWS, design and usability, execution, and a three-minute demo video** (WeMakeDevs recap, https://www.wemakedevs.org/blogs/environmental-hacks-recap-what-india-built-for-the-planet). Winter Hacks is the next stop on the same tour, so expect the same rubric.

## How this was gathered

- **Transcripts:** pulled for all six videos from YouTube caption tracks, with timings (Firecrawl Alexandria `youtube-com/videos/video_transcript`). JunkSnap has a manual English track. The other five have only auto-generated (ASR) tracks.
- **Lengths:** taken from the end of the last caption cue, so they may be a few seconds short of the true runtime.
- **Visuals (face, music, on-screen text):** I could not watch frames myself. Visual claims come from:
  - the teams' own repo documents: Vayu's `docs/VIDEO.md` (https://github.com/hrsh-kr/the-vayu-project/blob/main/docs/VIDEO.md) and Teesri Shikayat's edit decision list `video/edl.json` plus the README credits (https://github.com/aryangorde6/teesri-shikayat);
  - a frame-by-frame study of the First Commit winners that the WristHeat team committed to their repo (https://github.com/varad-oss/wristheat/blob/HEAD/docs/hackathon/round2/01_WINNER_VIDEO_ANALYSIS.md). It covers FreshTrace, Expressive Captions, Beacon, Suraksha, CampusEvac, Magpie and Factcade.
- **Labels:** where a visual claim is inferred rather than sourced, it is marked *(inferred)*.
- **Which event each video is from:**
  - JunkSnap, Vayu and WristHeat were track winners at Environmental Hacks, and Teesri Shikayat was a runner-up (https://www.wemakedevs.org/aws/env/projects).
  - FreshTrace and Expressive Captions were runners-up at the first stop, First Commit (per the WristHeat analysis).

---

## Part 1 — The six videos

### Summary table

| Video | Length | Problem clear by | Voice | Face on camera | Captions | Music | Live product shown | AWS shown |
|---|---|---|---|---|---|---|---|---|
| JunkSnap (winner, Waste) https://youtu.be/cdspylgoFm4 | ~2:43 | 0:05 ("this is a dump site") | Human VO | *(inferred)* yes, team on location in Jodhpur | Manual English track uploaded | unknown | 1:18 onward: app tour (map, pins, filters, activity, rejected-image check with blur) | Last 12 s, spoken list: S3, Rekognition, EKS, Bedrock, DynamoDB |
| The Vayu Project (winner, Air) https://youtu.be/Pz4peN0KGp4 | ~3:14 | 0:10 (two photos, both AQI 215) | Human VO, solo builder | Planned only at the end ("the unit on the desk, or me") | Plan says burned-in; YouTube has ASR only | unknown | 0:08 onward, almost all live: add place, detect location, voice log, own IoT device, map, AIR Lens camera, "Try without login" replay of Diwali | 2:33–3:14: spoken architecture over an animated diagram (`docs/architecture-30s.html`), with ~2 s AWS console cut-ins planned per segment |
| WristHeat (winner, Heat & Water) https://youtu.be/km2n0f3IRJk | ~3:55 (over the limit and still won) | 0:15 (death numbers, then "one city number, but bodies differ") | Human VO, plus Polly audio played in the demo | Yes: the presenter runs outdoors with the watch | ASR only | unknown | 1:20 onward: calibration on a real watch, a real run, AMBER, recovery; group console with simulated trainees; Polly Hindi/English alert heard; Step Functions escalation after 90 s | 3:08–3:32, services each given a job ("API Gateway receives every reading…") |
| Teesri Shikayat (runner-up) https://youtu.be/L0UteWpltyw | ~2:52 (README says 2:54) | 0:20 (Indore: 36 died) | Synthetic narration (Chatterbox TTS, disclosed) | No; phone screen recordings in a box with callouts | English callouts burned in, with Hindi lines shown in Devanagari and English | Yes: "Immersed" by Kevin MacLeod (CC BY), plus whoosh and notification sound effects | 0:46 phone join flow; 0:57 a Hindi voice note played *into the phone*; ring map; Cedar denial; case reopens | 2:22–2:35, one sentence of services plus a cost figure: "about 1 rupee per incident" |
| FreshTrace (runner-up, First Commit) https://www.youtube.com/watch?v=2fs2fxV5wJw | ~2:59 | 0:05 (55 kg of food wasted per person) | Two human voices, off camera | Hands and hardware | No captions | unknown | 0:00: live dashboard; 0:54 physical swap from fresh to rotten tomatoes moves the score to "SPOILED" | 1:55–2:59, a long spoken tour: IoT Core, EC2, RDS, S3, SNS. Screens filmed on a phone (weakness) |
| Expressive Captions (runner-up, First Commit) https://youtu.be/D836OKdoY2g | ~3:00 | 0:15 (short-form editing is too hard) | Human, on camera | Yes | The video's own captions are the product's output | Product presets | 0:56 onward: live voice-command editing, Hinglish and sentiment-reactive captions; three-panel comparison against a competitor's default at ~1:12 | 2:24–3:00 animated architecture plus Terraform, ending on "It's live right now" |

### Per-video notes

**JunkSnap (2:43)**
- **Hook (0:00–0:15):**
  - "This is Jodhpur, the city our team lives in. And this is a dump site."
  - Real footage of their own city, then "waste here, waste there", then the product name at ~0:12.
- **Structure:**
  - 0:00 place and problem;
  - 0:15 how it works (snap, ML checks, blur faces, Bedrock Nova verify, pin, 10 reports make it verified, draft a letter to the authority);
  - 1:18 app walkthrough;
  - 2:31 one AWS sentence.
- **AWS:** only the final ~12 s, as a compressed list ("photos go to a private S3, Rekognition blurs faces, EKS and Bedrock verify the waste, and DynamoDB logs it").
- **Closing:** it ends on the AWS sentence. There is no call to action.
- **Takeaway:** a real place and a pilot city did the work. The judges' recap praised that it was "already piloted in Jodhpur". The AWS section is thin, so it won on impact and realism.

**The Vayu Project (~3:14; built solo)**
- **Hook:** two photos side by side. "On the left you can clearly see what AQI makes, but can you guess it for the right picture? It is also 215."
  - The creator's plan (`docs/VIDEO.md`) was a black card instead: "8:00 am, 21 Oct 2025. The morning after Diwali." The final cut changed the opening but kept the Diwali replay later, at ~2:12.
- **Structure:**
  - 0:08 straight into creating an account and the live app (no intro);
  - 0:41 their own IoT sensor and purifier connected live;
  - 1:03 exposure and voice assistant ("I went for a 30-minute walk, please log it");
  - 1:36 map, and reporting a fire;
  - 1:54 AIR Lens camera;
  - 2:07 "try without login", which replays real recorded days (Diwali, hazardous alerts);
  - 2:33 architecture.
- **AWS:** a dense, well-written passage that gives each service a job:
  - "CloudFront serves the app from a private S3 bucket… one Lambda with DynamoDB behind it. EventBridge Scheduler refreshes… Bedrock behind a guardrail only words it. Every number is checked. Polly speaks. Throttles, daily caps, a kill switch, and eight alarms keep it near $4.50 a month. One CDK stack in Mumbai."
- **Closing:** the CDK and Mumbai line. The plan also had an "honest limits" beat and an ending of "Open it. No account needed."
- **Takeaways from the creator's own `VIDEO.md`:**
  - "The first video ran 4:00, was a tour of features, never said 'AWS' and had no numbers. This one is built on one moment."
  - Record each segment as its own clip.
  - Use 1080p and the real clock, with no edited timestamps.
  - Blur the account number in the console header.
  - Keep a "Do not say" list of claims you cannot back.
  - Recorded replay days let anyone check the claim.

**WristHeat (~3:55)**
- **Hook (0:00–0:21):**
  - Numbers first: "about 4 lakh 90 thousand people die from heat", 12 recruitment candidates in Jharkhand, 23 students, 1,300 pilgrims.
  - Then the tension: "a heat warning gives an entire city one single number, but our bodies are different."
- **Structure:**
  - 0:21 product in one sentence (GREEN, AMBER, RED);
  - 0:41 the obstacle story ("nothing we found streams it live… so we built our own Wear OS app");
  - 1:20 individual live demo (calibrate, run, "slow down", recovering, green);
  - 2:13 group demo with simulated trainees;
  - 2:35 the Polly alert is *heard* in English and Hindi;
  - 2:50 Step Functions escalates after 90 s, and the case stays open until the data confirms recovery;
  - 3:08 AWS;
  - 3:37 honest limits ("research prototype, not a medical device… a trend, not a thermometer");
  - 3:50 "code and live demo linked below".
- **AWS:** each service is named with its job, plus "deploys with one CDK command".
- **Takeaway:**
  - The strongest moment is physical and real: a real run on a real watch triggers an alert.
  - Simulated people are labelled SIMULATED on screen (per their blog).
  - It ran ~55 s over and still won, so the judges were lenient. Don't rely on that.

**Teesri Shikayat (~2:52; solo; closest analogue to Blanket Run)**
- **Hook (0:00–0:27):**
  - "Every monsoon in Mumbai, the water from my tap turns dirty." A personal line over stock tap footage labelled "illustrative footage".
  - Then a survey card ("I asked 11 people in six cities"), then the Indore card ("36 died").
  - The title arrives at ~0:25.
- **Structure (from `video/edl.json`):**
  - 0:00 stock clip (7 s);
  - 0:07 survey card;
  - 0:17 Indore card;
  - 0:25 title card, then a zoom into the live map ring;
  - 0:37 Mumbai statistic;
  - 0:46 phone join flow (with a QR callout "Scan to try it");
  - 0:55 **Hindi voice note played into the phone**, Devanagari and English callouts, Transcribe, then Gemma extracting colour, smell, duration and who is sick;
  - ~1:15 the third report triggers the tripwire;
  - 1:22 the agent briefs a volunteer, who approves with one tap;
  - ~1:35 the Polly Hindi warning is heard ("20 of these homes never complained");
  - 1:53 the agent emails the ward ("names and numbers never leave the lane");
  - ~2:00 the ward says "Resolved", the agent tries to close the case, Cedar denies it, residents say no, and the case reopens;
  - 2:15 a replay on Indore's timeline ("would have raised the alarm about 10 days before the first person fell ill");
  - 2:22 AWS in one sentence plus "about 1 rupee per incident";
  - 2:35 tagline "closed at the tap, not on paper".
- **Production:**
  - Everything is generated by `scripts/build_video.py` from the edit list: real phone recordings, HTML callouts, motion cards, sound effects and music.
  - The narration is Chatterbox TTS, disclosed in the README and the blog.
- **Takeaways:**
  - The voice note → structured record moment is exactly the one Blanket Run needs. They play the audio and show the Hindi text and the English translation together.
  - The "denied" moment (Cedar) is a strong visual proof of safety.
  - It ends on a tagline, not a URL. The URL is in the README.

**FreshTrace (~2:59)**
- **Hook:** "In India, we waste 55 kilos of food per person annually just because we are not sure if it's safe." Within 5 s the live dashboard is on screen.
- **Structure:**
  - 0:00 problem and dashboard;
  - 0:17 hardware explained (ESP32, sensors);
  - 0:54 **the physical swap** from fresh tomatoes to rotten ones, with the graph plummeting and an 80% alert;
  - 1:34 the maths;
  - 1:55–2:59 a slow AWS tour, one service at a time with claimed numbers ("sub-15 ms", "under 100 ms").
- **Weaknesses (WristHeat analysis):**
  - screens filmed on a phone;
  - unsupported numbers;
  - no captions;
  - it ends on the SNS console.
- **Takeaway:** a physical cause leading to a visible effect, in one take, is memorable.

**Expressive Captions (~3:00)**
- **Hook:** "Hello. This is team Meet Sleep…". The team intro comes before the problem, which is an anti-pattern. The problem arrives at ~0:15.
- **Structure:**
  - 0:00 intro and problem;
  - 0:27 Hinglish and sentiment captions explained;
  - 0:56 live demo by voice ("I want each next word to be bigger…");
  - ~1:12 three-panel comparison against a named competitor's default on the same clip;
  - 1:36 Hinglish and anger tests;
  - 2:24 architecture (Lambda, App Runner, S3, DynamoDB, Bedrock, Transcribe Hindi, Rekognition, Fargate, Terraform in Mumbai);
  - ends with "It's live right now".
- **Takeaway:**
  - The video's own captions are the product output, so the demo proves itself.
  - The same input compared against the status quo makes the improvement obvious.

### Also: Beacon (2nd at First Commit)

https://github.com/Prashant-thakur77/Beacon

- **README:** puts "Film (4:48)", "Deck" and "Captions: SRT (made by AssemblyAI)" links right under the title. That 4:48 film is the later AssemblyAI-hackathon cut. The judged First Commit video was ~3:23 (WristHeat analysis).
- **Film:**
  - `video/` explains how it is made: "Chatterbox narration, three.js scenes, Playwright captures, ffmpeg".
  - The README points judges to a timestamp: "in the film at **1:50**: an approval heard at 75 % is refused… That was not staged."
- **Lessons for Blanket Run:**
  - Put the film, captions file and "what's real vs simulated" in the README header.
  - Name the timestamp of the proof moment in the README.
  - Beacon's winning beat was **the second identical incident handled without waking anyone**. That beat is "show the second time".

### Patterns across the winners (what to copy)

1. **Problem in 15 seconds, as a real place, date or number.** Examples: Jodhpur's dump, the morning after Diwali, 4.9 lakh heat deaths, Indore's 36 deaths. Never open with the team's names.
2. **One memorable proof moment that is physical or real.** Examples: tomato swap, real run on a watch, real phone ringing (Suraksha), Cedar denying the close.
3. **Hindi audio heard, with English on screen.** WristHeat (Polly) and Teesri (voice note in, Polly out) both did this. It also signals "built for India" to the judges.
4. **A replay of real past days** that anyone can check (Vayu's seven days, Teesri's Indore replay). Blanket Run's 15 Jan 2026 replay fits this pattern exactly.
5. **AWS as services-with-jobs over a diagram, in 15–40 s**, plus one cost figure ($4.50 a month, ₹1 per incident) and "one CDK stack in Mumbai". Short console cut-ins (~2 s) prove it is deployed.
6. **Label what is simulated, and state one honest limit.** WristHeat says "not a medical device" and Vayu says "no pilot yet". Candour did not hurt placement.
7. **End on a URL, "try without login", or a QR.** JunkSnap, Teesri and FreshTrace didn't, and those endings are the weakest.
8. **Anti-patterns:**
   - team intros;
   - phone-filmed screens;
   - long spoken AWS lists;
   - unsupported numbers;
   - narration that contradicts the screen;
   - going over 3:00 (WristHeat got away with it; don't count on it).

---

## Part 2 — Blanket Run: recommended 2:50 script

**Spine:** one real night, 15 Jan 2026, Safdarjung 2.9 °C, replayed on the 237 real DUSIB shelters. Every proof moment hangs off that night. The person is Rukhsana, a volunteer coordinator, at 9 PM (DESIGN.md §1).

**Narration:** ~340 words, about 2:25 at a calm pace, leaving ~25 s for audio-only beats (voice note, Polly) and pauses. Record it in your own voice if you can; a Delhi student's own voice is an authenticity asset. If you use TTS, disclose it as Teesri did.

**Before recording:** every number in the voiceover must come from `research/01–04` or a measured run. Replace each `[measured]` placeholder with the real figure or cut the line.

| Time | On screen (shot) | Voiceover (draft) | Proof / AWS on screen |
|---|---|---|---|
| **0:00–0:12** Cold open | Black. White text, one line at a time: "15 January 2026." "Safdarjung: 2.9 °C." "Delhi's coldest night of the winter." Cut to the replay board: 237 shelter dots, blue cold-wave banner. | "Fifteenth of January, this year. Delhi fell to two point nine degrees. The city has about seven thousand shelter beds, and lakhs of people sleeping outside." | none (replay label visible: "REPLAY · real weather, real shelters") |
| **0:12–0:27** The tension | Board zooms in: one collection point with 300 blankets (green), three shelters at 0 (red). Text chip: "Blanket ₹100–300". | "A blanket costs a hundred rupees. Money isn't the problem. Rukhsana has three hundred blankets, forty volunteers on WhatsApp, and twelve shelters calling. Which one is out *tonight*? This is Blanket Run." | Title card, 2 s. |
| **0:27–0:52** **Proof 1: Hindi voice note → structured need** | Split: left, the caretaker's phone (Telegram) records and sends a voice note; right, the coordinator board. Burned-in callout shows the Devanagari line and English below it. Audio plays (~5 s), e.g. "यमुना पुश्ता शेल्टर, आज रात पच्चीस कंबल चाहिए, छह बच्चे हैं" / "Yamuna Pushta shelter, 25 blankets tonight, 6 children." The structured card pops onto the board: **Need · 25 blankets · children ✓ · Yamuna Pushta**. Caretaker taps ✅ Confirm. Polly's Hindi reply plays for 2 s. | "Caretakers don't fill forms. They send a voice note in Hindi. Amazon Transcribe writes it down. Bedrock only reads it into fields; code checks every field, and the caretaker confirms with one tap." | Lower-third chips: `Transcribe hi-IN` → `Bedrock Nova (reads only)` → `code validates` → `DynamoDB`. Optional 2 s cut: the Transcribe job in the console. |
| **0:52–1:15** **Proof 2: the race test** | Terminal on the left, big counter on the right. Run `race` live against the deployed table: "50 volunteers tap Claim at once · 10 blankets". Counters fill: **10 succeeded · 40 refused · stock 0 · never negative**. Cut for 2 s to the DynamoDB item (`available: 0`). | "On a cold night, ten volunteers can race for the same ten blankets. Here, fifty claims hit ten blankets at the same moment. Exactly ten win. Stock never goes below zero. The database guarantees it, not my code: one DynamoDB transaction, with conditions." | DynamoDB console item. Show the CI badge or test name for 1 s. |
| **1:15–1:45** **Proof 3: mid-route redirect** | Two phones side by side (Volunteer A and the shelter caretaker), board in the background. A has claimed 20 for Shelter X and is "Picked up", with the map route. The caretaker at X taps "Need met". About 1 s later A's phone buzzes with a red banner: **"Redirect → Shelter Y · 3.1 km · 14 still needed · women & children"**. A taps Accept; the board's line moves. | "Plans change while volunteers are on the road. This shelter just got enough. Before Amir wastes the trip, his phone sends him to the next-highest need, three kilometres away, where women and children are waiting." | Chips: `DynamoDB Streams → Lambda re-rank → AppSync Events → phone`. |
| **1:45–2:02** **Proof 4: the token card (no phone needed)** | **Physical shot:** a printer feeds out a card, or a hand holds a printed card with QR and code `BR-4K7`. A helper's phone scans it and fills "Request for someone else": 2 adults, 1 elderly, counts only. A one-tap "Call 14461" hand-off is visible. | "The people we're helping often have no phone, no internet, no ID. They don't need one. A printed card, or any helper, files the request. We store counts, never names or faces. Medical emergencies go straight to 14461 and 112." | Label "Card printed from the app". |
| **2:02–2:25** **Proof 5: architecture** | An animated diagram, nodes lighting up in request order. Two 2 s console cut-ins (Step Functions or Scheduler rule; CloudWatch dashboard). | "It's all serverless in Mumbai. Amplify serves the app. API Gateway and Lambda, behind Cognito, take every claim. DynamoDB is the single source of truth. Streams re-rank needs and push them live. EventBridge Scheduler checks tonight's forecast against IMD cold-wave rules and releases expired claims. Telegram voice goes through Transcribe and Bedrock; Polly answers in Hindi. One CDK stack, about `[measured]` a month." | Diagram plus console. Blur the account ID. |
| **2:25–2:40** **Proof 6: replay of 15 Jan 2026** | The replay runs at 60×: the clock moves 18:00 → 23:59, the cold-wave banner fires from the forecast, needs rank by cold, flags and unmet count, and dots turn red → amber → green. Scoreboard: **"Shelters reached by midnight: `[measured]`/237 · blankets delivered `[measured]` · duplicate runs 0"**. | "Replay the real night: real weather, the real two hundred thirty-seven shelters, simulated volunteers. The coldest, neediest shelters go first, and nobody drives the same run twice." | Corner label: "REPLAY · volunteers simulated". |
| **2:40–2:50** **Honest limit and call to action** | End card: live URL, QR to the app, "Try without login · Replay 15 Jan 2026", repo link. | "Not piloted yet, and the phone line is a design. But every blanket in Delhi can find the shelter that needs it tonight. Try it, no login needed." | none |

**Pacing rules**
- Every proof beat is 15–30 s and opens with its on-screen claim as a text chip, so a muted viewer still gets it.
- Never show a screen and talk about something else.
- If you're over time, cut the Polly reply (2 s), then the 1.2 s console cut-ins. **Never cut the race test or the voice note.**
- If you have 10 s spare, add a "second night" beat (the Beacon lesson): the same shelter's need repeats the next night, and the system ranks it before anyone calls.

**What not to say** (in the style of Vayu's "Do not say" list)
- No "saves lives" or death-reduction claims.
- No cost-per-blanket figure you didn't measure.
- Don't say the phone line or SMS works; say "designed".
- Don't say "AI decides priority".
- No real homeless people's faces or voices in the video at all. For the caretaker's Hindi voice, use a friend or family member with consent, or your own voice, and label it "voice note recorded for the demo".
- If you use stock street footage at night, label it "illustrative footage" (as Teesri did).

**YouTube page**
- Title: "Blanket Run — getting donated blankets to Delhi's night shelters on the coldest nights (AWS Winter Hacks)". A descriptive title, not "Demo video".
- Description: live link, repo, Builder Center blog, a "what's real vs simulated" line, and chapters:
  - 0:00 15 Jan 2026
  - 0:27 Hindi voice note
  - 0:52 Race test
  - 1:15 Redirect
  - 1:45 Token card
  - 2:02 AWS
  - 2:25 Replay
- Upload the English `.srt` as well as burning captions in.
- Visibility: unlisted or public, whichever the form asks for.
- Check it signed out, on a phone.

---

## Part 3 — Recording checklist (solo, MacBook)

**Screen capture**
- [ ] **macOS screenshot toolbar** (Cmd + Shift + 5 → Record Selected Portion) is good enough for single-window clips. Set "Options → Show mouse clicks".
- [ ] **OBS Studio** (free) for composed shots: two phone windows plus the board in one scene, at 1920×1080, 30 fps. Record each beat as its own clip (the Vayu lesson: a retake costs one clip).
- [ ] **Two phones side by side without two phones:**
  - two Chrome windows using the device toolbar at 390 × 844 (Cmd + Opt + I → Cmd + Shift + M);
  - each in a **separate profile** (Volunteer A, Caretaker), so the sessions don't clash;
  - tiled left and right, board in a third window.
- [ ] **A real phone on screen:**
  - iPhone: macOS iPhone Mirroring, or QuickTime → New Movie Recording → choose the iPhone (over USB) as the camera;
  - Android: `scrcpy`.
  - Never film a screen with another phone (the FreshTrace weakness).
- [ ] **Physical shots** (the printer and token card, a hand with the phone buzzing on redirect): shoot on your phone in landscape, under a desk lamp, for 5 s, in one take.
- [ ] Turn on Do Not Disturb, hide the bookmarks bar, set browser zoom to 110–125%, and use a clean desktop.
- [ ] Blur the AWS account ID in console shots. Never open a secret's value.

**Audio**
- [ ] Record the voiceover separately, after picture lock, reading from the script table.
  - The built-in MacBook mic in a quiet, soft room is acceptable. Sitting under a blanket is a real trick that kills echo, and fitting for this project.
  - A ₹1,000–2,000 USB or lavalier mic is better.
  - Keep the mic ~15 cm away, at a steady level.
- [ ] Record the Hindi voice note on the phone (the real Telegram flow), so it is genuine product input. Play it into the edit at full volume, and duck the music under it.
- [ ] Polly reply: capture system audio with OBS (macOS needs a loopback device such as BlackHole, free), or download the MP3 the bot sends.
- [ ] Music: optional, quiet (−20 dB under the voice), credited and licensed. Examples: Kevin MacLeod CC BY (as Teesri), YouTube Audio Library.

**Captions (English for the Hindi audio)**
- [ ] Write an `.srt` by hand from the script table; that's faster than fixing ASR.
- [ ] For each Hindi audio line, put Devanagari on one line and English on the next. Use Noto Sans Devanagari in callouts (as Teesri did).
- [ ] Burn the captions into the video: in iMovie or DaVinci Resolve (free), or with `ffmpeg -i cut.mp4 -vf subtitles=blanket-run.en.srt out.mp4`. Also upload the same `.srt` to YouTube as English captions.
- [ ] Optional cross-check: run the final audio through Amazon Transcribe and compare it with your `.srt`.

**Edit and export**
- [ ] Editor: iMovie (quickest) or DaVinci Resolve (free; better for text and split screen).
- [ ] Export at 1080p H.264, **under 2:55**. Check the duration on YouTube after processing.
- [ ] Watch it once muted (do the chips tell the story?) and once audio-only (does the VO stand alone?).

**Day-of order (about 3 hours)**
1. Seed the demo data.
2. Do a dry run of each beat.
3. Record the beats in this order: race, voice note, redirect, token card, replay, then the architecture animation and console cut-ins.
4. Record the voiceover.
5. Make the captions.
6. Edit.
7. Export, upload, and check signed out on a phone.
8. Paste the link in the README, the blog and the form.

---

## Part 4 — AWS Builder Center blog outline (~900 words)

**What the reference posts share:**
- Vayu: https://builder.aws.com/content/3KZptnsls9p0kveqVHy6FGCWdWP/do-we-walk-to-school-today-one-answer-for-one-place-in-delhis-air-built-on-aws
- WristHeat: https://builder.aws.com/content/3KYZIqiseHRSfzaBh86upmYBAU1/we-almost-got-bitten-by-a-snake-yet-the-hard-part-was-streaming-the-heart-rate
- Teesri Shikayat: https://builder.aws.com/content/3KYOE7QsILh1qS2cN5fbcCJDLzy/three-complaints-one-warning-a-dirty-water-tripwire-on-aws (source text: https://github.com/aryangorde6/teesri-shikayat/blob/HEAD/docs/blog.md)

They all follow the same pattern:
- a **title that is a question or a scene**, not a product name;
- a one-sentence description;
- an opening scene with a real date and number;
- "built solo/in four days for WeMakeDevs × AWS";
- a **services table with "what it does here, and why"**;
- a **"What fought back" / "What went wrong, and what it taught me"** section with three to five concrete bugs;
- numbers you measured (cost, latency, tests);
- **honest limits**;
- **AI tools disclosed**, with Claude Code named, plus what the author decided themselves;
- links at the end.

The tone is plain, short sentences, first person. It sounds like an engineer, not marketing.

**Title options**
- "Ten blankets, fifty volunteers: who gets them on Delhi's coldest night?"
- "The coldest night of the year, replayed: getting donated blankets to Delhi's shelters on AWS"

**Description (for the field):** "Donated blankets pile up in one place while a shelter across Delhi runs out. How I built a supply layer on AWS that can't double-claim a blanket, takes requests as Hindi voice notes, and re-routes volunteers mid-drive. Built solo for WeMakeDevs × AWS Winter Hacks."

**Tags:** hackathon, amazon-dynamodb, aws-lambda, amazon-transcribe, amazon-bedrock, amazon-polly, aws-amplify, aws-cdk

| Section | ~Words | Content |
|---|---|---|
| **Opening scene** | 120 | 15 Jan 2026, Safdarjung 2.9 °C, Rukhsana at 9 PM (say it's a composite; "the night is real"). The cost of a blanket against the shelter beds and the homeless count, with sources. One line: "Money isn't the bottleneck. Logistics is." Live link, plus "Replay 15 Jan without login". |
| **The idea** | 120 | A supply layer that plugs into what exists (DUSIB control room, 14461, rescue vans). Five bullets: ranked needs by cold and flags; claims that can't overbook; Hindi voice intake; mid-route redirect; a token card for people with no phone. Image: board plus phone collage. |
| **Code decides, AI only reads** | 90 | Transcribe hi-IN, then Bedrock with forced tool use fills a fixed schema, code validates it, and the caretaker confirms. Priority is a documented formula, not a model. No names or faces, counts only. |
| **How it runs on AWS** | 200 | One table, "Service · what it does here, and why": Amplify, API Gateway HTTP API + Cognito, Lambda (TS, Powertools, arm64), DynamoDB (single table, `TransactWriteItems`, Streams), AppSync Events, EventBridge Scheduler, Transcribe, Bedrock, Polly (Kajal), S3 (7-day voice expiry), CloudWatch, SQS DLQ, X-Ray, Budgets, CDK, ap-south-1. Image: the architecture diagram. Short code block: the conditional transaction (3–4 lines of pseudo-JSON). |
| **What fought back** | 220 | Three to four real bugs from the build, each with a "What I learned" line. Likely candidates (keep only the ones that actually happen): Bedrock availability or quota in Mumbai; Open-Meteo minimums running warm compared with IMD Safdarjung, and how you corrected for it; DUSIB shelter coordinates outside Delhi; a Streams or AppSync ordering or latency surprise in the redirect; Telegram voice format (OGG/Opus) for Transcribe. |
| **Numbers** | 80 | Race test: 50 claims, 10 succeed, 0 negative, in CI. Replay result for 15 Jan. Redirect latency in seconds (measured). Cost per month idle and per night (Pricing API, "not a bill"). Test count. |
| **Honest limits / what's next** | 50 | No pilot yet; the phone line is designed, not live; volunteers in the replay are simulated; Hindi only so far; next is a pilot with one NGO this winter. |
| **How I built it, and links** | 40 | Solo, three days; Claude Code as the coding agent; what you decided yourself. Links: video, repo, live, replay. The footer line "Built for AWS Winter Hacks, part of the WeMakeDevs × AWS Builder Center Bharat Builds Tour." |

Upload two or three images: the board, the redirect on the phone, and the architecture. Give each image a one-line caption that states a fact, the way Vayu and WristHeat do.

---

## Sources

- Videos: https://youtu.be/cdspylgoFm4 · https://youtu.be/Pz4peN0KGp4 · https://youtu.be/km2n0f3IRJk · https://youtu.be/L0UteWpltyw · https://www.youtube.com/watch?v=2fs2fxV5wJw · https://youtu.be/D836OKdoY2g (transcripts via YouTube caption tracks)
- Winners and judging: https://www.wemakedevs.org/aws/env/projects · https://www.wemakedevs.org/blogs/environmental-hacks-recap-what-india-built-for-the-planet
- Repos: https://github.com/Girish-Garg/JunkSnap · https://github.com/hrsh-kr/the-vayu-project (docs/VIDEO.md) · https://github.com/varad-oss/wristheat (docs/hackathon/round2/01_WINNER_VIDEO_ANALYSIS.md) · https://github.com/aryangorde6/teesri-shikayat (video/edl.json, docs/blog.md) · https://github.com/Prashant-thakur77/Beacon
- Blogs: the three builder.aws.com links in Part 4.
