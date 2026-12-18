# Blanket Run: demo video script (target 2:50, hard limit under 3:00)

Based on `research/05-video-and-blog.md` (what past winners did) and the plan's Task 10. The spine is one real night, **15 Jan 2026, Safdarjung 2.9°C**, replayed on the real DUSIB shelters.

**Rules for the whole video**
- The judges see only this video. A feature that isn't in it doesn't count.
- The problem must be clear within 15 seconds. No team intro.
- Every proof beat opens with a text chip saying its claim, so a muted viewer still follows.
- Never show one thing and talk about another.
- Every number spoken must come from `research/01–04` or a measured run. Each `[measured]` must be replaced with the real figure, or the line cut.
- Narration is about 340 words (about 2:25 at a calm pace), leaving about 25 s for the voice note, the Polly reply and pauses.
- Record the voiceover in your own voice if you can. If you use text-to-speech, say so in the README and the YouTube description.

---

## Shot list

### Shot 1 · 0:00–0:12 · Cold open

| | |
|---|---|
| **On screen** | Black. White text, one line at a time: "15 January 2026." / "Safdarjung: 2.9 °C." / "The coldest night of the month." Cut to the replay board: shelter dots on the Delhi map, blue cold-wave banner. |
| **Text on screen** | Corner label: `REPLAY · real weather, real shelters` |
| **Voiceover** | "Fifteenth of January, this year. Delhi fell to two point nine degrees. The city has about seven thousand shelter beds, and lakhs of people sleeping outside." |
| **Record** | Text cards made in the editor. A 4 s screen clip of the Replay screen paused at 18:00, at 1920×1080. |
| **Sources** | 2.9°C: IMD Jan 2026 report. ~7,000 beds: DUSIB Winter Action Plan (7,092). "Lakhs": SAM:BKS (1.5 lakh counted, ~3 lakh estimated). |

Note: research/01 calls 15 Jan "lowest of the month", not "of the winter". Say "coldest night of the month", or check IMD before saying "winter".

### Shot 2 · 0:12–0:27 · The tension

| | |
|---|---|
| **On screen** | The board zooms in: one collection point with 300 blankets (green), three shelters at 0 (red). Then the title card, 2 s: **Blanket Run**. |
| **Text on screen** | Chip: `Blanket ₹100–300` · then `Which shelter is out tonight?` |
| **Voiceover** | "A blanket costs about a hundred rupees. Money isn't the problem. Rukhsana has three hundred blankets, forty volunteers on WhatsApp, and twelve shelters calling. Which one is out *tonight*? This is Blanket Run." |
| **Record** | Coordinator board with the demo seed set so one point shows 300 blankets and three shelters show 0. Slow zoom in the editor, not in the browser. |

### Shot 3 · 0:27–0:52 · Proof 1: a Hindi voice note becomes a need

| | |
|---|---|
| **On screen** | Split screen. Left: the caretaker's phone in Telegram, recording and sending a voice note. Right: the coordinator board. The voice note plays (about 5 s). Callout shows the Hindi line in Devanagari with English below. The structured need card appears on the board: **Need · 25 blankets · children ✓ · Yamuna Bazar**. The caretaker taps ✅. Polly's Hindi reply plays for 2 s. |
| **Voice note (Hindi, recorded for the demo)** | "यमुना बाज़ार शेल्टर, आज रात पच्चीस कंबल चाहिए, छह बच्चे हैं।" |
| **Text on screen** | Callout: `यमुना बाज़ार शेल्टर, आज रात पच्चीस कंबल चाहिए, छह बच्चे हैं` / `Yamuna Bazar shelter: 25 blankets tonight, 6 children`. Lower-third chips in order: `Transcribe hi-IN` → `Bedrock Nova (reads only)` → `code checks every number` → `DynamoDB`. Small label: `Voice note recorded for the demo` |
| **Voiceover** | "Caretakers don't fill in forms. They send a voice note in Hindi. Amazon Transcribe writes it down. Bedrock only reads it into fields. Code checks every number against what was said, and the caretaker confirms with one tap." |
| **Record** | Real phone via iPhone Mirroring / QuickTime (iPhone) or `scrcpy` (Android), never filmed with another phone. Board in a Chrome window. Record both in one OBS scene. Optional 2 s cut-in: the Transcribe job in the console, account ID blurred. |
| **Check before recording** | Use DUSIB shelter `S098` "Yamuna Bazar Old Bridge" (in `data/shelters.json`, location known). Make sure the demo seed links the Telegram chat to it. `[TO VERIFY]` that Polly replies by voice in Telegram. |

### Shot 4 · 0:52–1:15 · Proof 2: the race test

| | |
|---|---|
| **On screen** | Terminal on the left, big counters on the right. Run the race against the deployed table. Counters fill: **10 succeeded · 40 refused · stock 0 · never negative**. Cut for 2 s to the DynamoDB item in the console showing `available: 0`. Then 1 s on the CI badge or the test name. |
| **Text on screen** | `50 volunteers tap Claim at once · 10 blankets` → `10 won · 40 refused · stock 0` |
| **Voiceover** | "On a cold night, many volunteers can race for the same blankets. Here, fifty claims hit ten blankets at the same moment. Exactly ten win. Stock never goes below zero. The database guarantees it, not my app code: one DynamoDB transaction with conditions." |
| **Record** | Terminal at a large font (18 pt+). Command: `[TO VERIFY]` race script against AWS (the test file is `api/test/race.test.ts`; it runs against DynamoDB Local). Counters can be a simple web page or an editor overlay showing the real output. Console: DynamoDB → Tables → BlanketRun → Explore items. |
| **Do not cut** | This beat stays even if you're over time. |

### Shot 5 · 1:15–1:45 · Proof 3: mid-route redirect

| | |
|---|---|
| **On screen** | Two phone frames side by side (Volunteer A, shelter caretaker), board behind. A has claimed 20 for Shelter X and tapped "Picked up". The caretaker at X lowers the need ("Need met"). About a second later, A's phone shows a full-screen card: **"Plan changed → Shelter Y · 3.1 km · 14 still needed · women & children"**. A taps Accept. The line on the board moves. |
| **Text on screen** | Chip: `DynamoDB Streams → Lambda re-rank → AppSync Events → phone`. Timer chip: `redirect in [measured] s` |
| **Voiceover** | "Plans change while volunteers are on the road. This shelter just got enough. Before Amir wastes the trip, his phone sends him to the next-highest need, three kilometres away, where there are women and children." |
| **Record** | Two Chrome windows at 390×844 (device toolbar), each in its own Chrome profile (Volunteer A, Caretaker), tiled left and right, board in a third window. Or one real phone plus one window. `[TO VERIFY]` the real distance, count and flags on the card, then change the voiceover to match. `[TO VERIFY]` "Accept" exists, or say what the volunteer actually taps. |

### Shot 6 · 1:45–2:02 · Proof 4: the token card (no phone needed)

| | |
|---|---|
| **On screen** | **Physical shot:** a hand holds a printed card with a QR code and the code `BR-4K7`. A helper's phone scans it and fills "Request for someone else": 2 adults, 1 elderly, counts only. The "Call 14461" button is visible. |
| **Text on screen** | `Card printed from the app` · `Counts only. No names, no faces.` · `14461 · 112` |
| **Voiceover** | "The people we're helping often have no phone, no internet, no ID. They don't need one. A printed card, or any helper, files the request. We store counts, never names or faces. Emergencies go straight to 14461 and 112." |
| **Record** | Print one A6 card from the app. Film on your phone, landscape, under a desk lamp, 5 s, one take. Then screen-record the phone form via mirroring. Use your own hands only. |

### Shot 7 · 2:02–2:25 · Proof 5: AWS architecture

| | |
|---|---|
| **On screen** | Animated diagram (`docs/architecture.svg`), nodes lighting up in request order. Two 2 s console cut-ins: the EventBridge Scheduler schedule group, and the CloudWatch alarms or dashboard. |
| **Text on screen** | Each service name as it lights. Final chip: `One CDK stack · ap-south-1 (Mumbai)` and `≈ $[measured]/month` |
| **Voiceover** | "It's all serverless in Mumbai. Amplify serves the app. API Gateway and Lambda, behind Cognito, take every claim. DynamoDB is the single source of truth. Streams re-rank needs and push them live through AppSync Events. EventBridge Scheduler checks tonight's forecast against IMD cold-wave rules and releases expired claims. Telegram voice goes through Transcribe and Bedrock, and Polly answers in Hindi. One CDK stack, about [measured] a month." |
| **Record** | Diagram animation (keynote/HTML/editor). Console clips with the account ID blurred, never a secret value. `[TO VERIFY]` the Bedrock region and say "Bedrock in us-east-1" on screen if that's where it runs. For the cost: say a measured idle cost, or "about thirty-one dollars a month for one city, estimated" (research/03). Don't say both. |

### Shot 8 · 2:25–2:40 · Proof 6: replay of 15 Jan 2026

| | |
|---|---|
| **On screen** | The replay plays fast: the clock runs 18:00 → 23:59, the cold-wave banner fires, needs rank by cold, flags and unmet count, dots turn red → amber → green. Scoreboard: **"Shelters reached by midnight: [measured] · blankets delivered [measured] · duplicate runs 0"**. |
| **Text on screen** | Corner label: `REPLAY · real weather, real shelters, simulated volunteers` |
| **Voiceover** | "Replay the real night: real weather, the real DUSIB shelters, simulated volunteers. The coldest, neediest shelters go first, and nobody drives the same run twice." |
| **Record** | Replay screen at its fastest speed. `[TO VERIFY]` the scoreboard numbers from the actual replay. Say "the real DUSIB shelters" rather than "237" unless the replay uses all 237 (only 183 have usable coordinates). |

### Shot 9 · 2:40–2:50 · Honest limit and call to action

| | |
|---|---|
| **On screen** | End card: live URL, QR to the app, `Try without login · Replay 15 Jan 2026`, repo link. |
| **Text on screen** | `[LIVE_URL]` · `github.com/[REPO]` · `Not piloted yet. Phone line and SMS: designed, not live.` |
| **Voiceover** | "It's not piloted yet, and the phone line is only a design. But every blanket in Delhi can find the shelter that needs it tonight. Try it. No login needed." |
| **Record** | End card in the editor. Hold it 3 s after the voice ends. |

**Timing guard:** if over time, cut the Polly reply (2 s) first, then the console cut-ins. **Never cut the voice note or the race test.** If 10 s are spare, add a "second night" beat: the same shelter's need repeats the next night and ranks before anyone calls.

---

## Do not say

- No "saves lives" and no claim of fewer deaths. Say "gets blankets to shelters".
- No cost-per-blanket or cost-per-delivery figure you didn't measure.
- Don't say the phone line, missed call or SMS works. Say "designed".
- Don't say "AI decides" or "AI prioritises". Say "code ranks; Bedrock only reads the message".
- Don't say it's live with an NGO, or piloted, or in use.
- Don't say "real-time" for the redirect unless you show the measured seconds.
- Don't say "coldest night of the winter" for 15 Jan 2026 unless IMD confirms it; say "coldest night of the month".
- Don't say "237 shelters on the map" (183 have usable locations).
- Don't use hype words: "revolutionary", "game-changing", "seamless", "cutting-edge".
- No real homeless people's faces or voices anywhere in the video. The Hindi voice note is your own voice or a consenting friend or family member's, labelled "Voice note recorded for the demo".
- Any stock street footage at night is labelled "illustrative footage".

---

## Recording checklist (solo, MacBook)

**Before**
- [ ] Seed the demo data so the board matches Shot 2 (300 blankets at one point, three shelters at 0).
- [ ] Do Not Disturb on, bookmarks bar hidden, browser zoom 110–125%, clean desktop.
- [ ] Two Chrome profiles (Volunteer A, Caretaker) for the side-by-side phones.
- [ ] AWS console: account ID will be blurred in the edit. Never open a secret's value.
- [ ] Dry run of every beat once.

**Screen and phone**
- [ ] macOS: Cmd + Shift + 5 → Record Selected Portion, "Show mouse clicks" on, for single windows.
- [ ] OBS Studio for composed shots, 1920×1080, 30 fps. One clip per beat.
- [ ] Real phone on screen via iPhone Mirroring / QuickTime (iPhone) or `scrcpy` (Android). Never film a screen with a phone.
- [ ] Physical token-card shot: phone in landscape, desk lamp, 5 s, one take.

**Order of recording:** race → voice note → redirect → token card → replay → architecture and console cut-ins.

**Audio**
- [ ] Voiceover recorded after picture lock, reading from this script. Quiet, soft room (sitting under a blanket kills echo), mic about 15 cm away.
- [ ] Hindi voice note recorded on the phone through the real Telegram flow.
- [ ] Polly reply: download the MP3 the bot sends, or capture system audio with OBS + BlackHole.
- [ ] Music optional, about −20 dB under the voice, licensed and credited (e.g. Kevin MacLeod CC BY, YouTube Audio Library).

**Captions**
- [ ] Write `blanket-run.en.srt` by hand from this script. For each Hindi line: Devanagari on one line, English on the next (Noto Sans Devanagari).
- [ ] Burn in: `ffmpeg -i cut.mp4 -vf subtitles=blanket-run.en.srt out.mp4`. Also upload the `.srt` to YouTube.

**Export and check**
- [ ] 1080p H.264, **under 2:55**. Check the duration on YouTube after processing.
- [ ] Watch once muted (do the chips tell the story?) and once audio only (does the voice stand alone?).
- [ ] Open the YouTube link signed out, on a phone.

---

## YouTube page

- **Title:** Blanket Run: getting donated blankets to Delhi's night shelters on the coldest nights (AWS Winter Hacks)
- **Description:** one-line pitch; live link; repo; Builder Center post; "Needs and volunteers in the demo are simulated, on the real DUSIB shelter list and real IMD weather"; narration disclosure if TTS; music credit.
- **Chapters:**
  - 0:00 15 Jan 2026
  - 0:27 Hindi voice note
  - 0:52 Race test
  - 1:15 Redirect
  - 1:45 Token card
  - 2:02 AWS
  - 2:25 Replay
- **Visibility:** unlisted or public, as the form asks.
