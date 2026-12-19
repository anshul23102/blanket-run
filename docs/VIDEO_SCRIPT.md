# Blanket Run: demo video script (target 2:50, hard limit under 3:00)

The spine is one real night, **15 Jan 2026, Safdarjung 2.9°C**, replayed on the real DUSIB shelters. Sources: `docs/research/05-video-and-blog.md` and the verified figures below.

**Rules**
- Judges see only this video. A feature not in it does not count.
- The problem must be clear within 15 seconds. No team intro.
- Every proof beat opens with a text chip saying its claim, so a muted viewer follows.
- Never show one thing and talk about another.
- Every spoken number is on the verified list below, or the line is cut.
- Narration is about 330 words (about 2:25 calmly), leaving room for the bot demo and pauses.
- Narration: `[TO VERIFY]` recorded in your own voice. If you use text-to-speech instead, say so in the README and the YouTube description.

**Verified numbers you may say or show**
- 592 automated tests pass.
- Race test on the deployed AWS database (Sydney): `race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms`.
- Hindi/Hinglish extraction on live Nova Lite: 93.2% of 44 messages, 0 invented counts.
- 15 Jan 2026, Safdarjung 2.9°C (IMD). Delhi shelter board: 7,092 beds (DUSIB). Blanket ₹100-300.
- Everything runs in Sydney (ap-southeast-2); Bedrock is called in us-east-1.

---

## Shot list

### Shot 1 · 0:00-0:12 · Cold open
| | |
|---|---|
| **On screen** | Black. White text, one line at a time: "15 January 2026." / "Safdarjung: 2.9 °C." / "The coldest night of the month." Cut to the Replay screen: shelter dots on the Delhi map, cold-wave banner. |
| **Text** | Corner label `REPLAY · real weather, real shelters` |
| **Voiceover** | "Fifteenth of January, this year. Delhi fell to two point nine degrees. The city has about seven thousand shelter beds, and lakhs of people sleeping outside." |
| **Record** | Text cards in the editor. 4 s of the Replay screen paused at 18:00. |

### Shot 2 · 0:12-0:27 · The tension
| | |
|---|---|
| **On screen** | Coordinator board in demo mode: one collection point with 300 blankets, three shelters at zero. Title card 2 s: **Blanket Run**. |
| **Text** | `Blanket ₹100-300` then `Which shelter is out tonight?` |
| **Voiceover** | "A blanket costs about a hundred rupees. Money isn't the problem. Rukhsana has three hundred blankets, forty volunteers on WhatsApp, and twelve shelters calling. Which one is out tonight? This is Blanket Run." |
| **Record** | Live app, "Try the demo". Zoom in the editor, not in the browser. |

### Shot 3 · 0:27-0:50 · The live Telegram bot
| | |
|---|---|
| **On screen** | Split screen. Left: the iPhone running Telegram with @BlanketRunDelhi_bot. You type `30 kambal chahiye, 8 bachche hain`. The bot replies with a **confirm card** (30 blankets, 8 children). You tap confirm. Right: the coordinator board, the new need appearing. |
| **Text** | Chips in order: `Telegram text` → `Bedrock Nova (reads only)` → `code checks every number` → `you confirm` → `DynamoDB`. Label: `Live bot · demo message`. |
| **Voiceover** | "A shelter caretaker just types, in Hindi or Hinglish. Bedrock only reads it into fields. Code checks that every number really is in the message, and the caretaker confirms with one tap. On forty-four test messages, ninety-three percent were read right, and none had an invented count." |
| **Record** | iPhone via QuickTime or iPhone Mirroring (never film a screen with another phone). Chat must already be linked to a shelter with a token card before recording. `[TO VERIFY]` the exact confirm-card wording on the day, and that the need shows on the board. |
| **Do not claim** | Voice notes in. They are not available (see Do not say). |

### Shot 4 · 0:50-1:12 · The race test on AWS
| | |
|---|---|
| **On screen** | Terminal, large font. Run `TABLE_NAME=<table> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts`. The real output line appears. Big counters beside it: **10 won · 40 refused · stock 0**. 2 s cut to the DynamoDB item in the console. |
| **Text** | `50 volunteers tap Claim at once · 10 blankets` then `10 won · stock 0 · need 90 left` |
| **Voiceover** | "On a cold night, many volunteers race for the same blankets. Here, fifty claims hit ten blankets at the same moment, on the real AWS database. Exactly ten win. Stock stops at zero. The database guarantees it, not my app code: one DynamoDB transaction with conditions." |
| **Record** | Run it live and show the real output; do not retype it. Blur the table name if it shows an account id. |
| **Do not cut** | This beat stays even if you are over time. |

### Shot 5 · 1:12-1:40 · Redirect on two phones
| | |
|---|---|
| **On screen** | Two phone frames side by side (Volunteer, Shelter caretaker), board behind. The volunteer has claimed a run and tapped picked up. The caretaker lowers the need. The volunteer's phone shows a "plan changed" card with the next-highest need. |
| **Text** | `DynamoDB Streams → Lambda re-rank → AppSync Events → phone` |
| **Voiceover** | "Plans change on the road. This shelter just got enough. Before the volunteer wastes the trip, their phone sends them to the next-highest need." |
| **Record** | One real phone (mirrored) plus one Chrome window at 390×844, or two Chrome windows in separate profiles. `[TO VERIFY]` the real distance, count and flags on the card, and say only what the card shows. Do not state a redirect time: it has not been measured. |

### Shot 6 · 1:40-1:58 · The token card
| | |
|---|---|
| **On screen** | A hand holds a printed card with a QR code. A helper's phone scans it and files "request for someone else": counts only. The call buttons for 14461 and 112 are visible. |
| **Text** | `Card printed from the app` · `Counts only. No names, no faces.` · `14461 · 112` |
| **Voiceover** | "The people we're helping often have no phone and no ID. They don't need one. A printed card, or any helper, files the request. We store counts, never names or faces. Emergencies go straight to your phone's dialer for 14461 and 112." |
| **Record** | Print one card from the app. Film landscape, one take, your own hands only. |

### Shot 7 · 1:58-2:22 · AWS architecture with a console cut-in
| | |
|---|---|
| **On screen** | Animated diagram (`docs/architecture.svg`), nodes lighting in request order. Two 2 s console cut-ins: EventBridge Scheduler and CloudWatch or the DynamoDB table. |
| **Text** | Service names as they light. Final chip: `One CDK stack · ap-southeast-2 (Sydney) · Bedrock in us-east-1` |
| **Voiceover** | "It's all serverless, in Sydney, the Region AWS assigns new accounts from India. Amplify serves the app. API Gateway and Lambda take every claim. DynamoDB is the single source of truth. Streams re-rank needs and push them live through AppSync Events. EventBridge Scheduler releases expired claims and checks tonight's cold, including the official NDMA alerts. Bedrock reads messages, Polly answers in Hindi. One CDK stack." |
| **Record** | Blur the account id in every console clip; never open a secret's value. Do not say a cost figure unless you say it is an estimate (about thirty-one dollars a month for one city, estimated). |

### Shot 8 · 2:22-2:38 · Replay of 15 Jan 2026
| | |
|---|---|
| **On screen** | Replay at its fastest speed: clock 18:00 to 23:59, cold-wave banner, needs ranked, dots red to amber to green. |
| **Text** | `REPLAY · real weather, real shelters, simulated volunteers and needs` |
| **Voiceover** | "Replay the real night: real weather, the real DUSIB shelters, simulated volunteers. The coldest, neediest shelters go first, and nobody drives the same run twice." |
| **Record** | `[TO VERIFY]` any scoreboard numbers from the actual replay before showing or saying them; otherwise show no number. |

### Shot 9 · 2:38-2:50 · Honest limits and call to action
| | |
|---|---|
| **On screen** | End card: live URL, QR, `Try the demo · no sign-in`, the Telegram bot, repo link. |
| **Text** | `https://main.d380llrm3jsq1m.amplifyapp.com` · `t.me/BlanketRunDelhi_bot` · `Not piloted. No phone line or SMS. Hindi voice-in blocked on this account.` |
| **Voiceover** | "It's not piloted yet, there's no phone line, and Hindi voice notes in are blocked on this account, so the bot asks you to type. But every blanket in Delhi can find the shelter that needs it tonight. Try it. No sign-in." |
| **Record** | Hold the end card 3 s after the voice ends. |

**Timing guard:** if over time, cut the console cut-ins first, then the Shot 3 accuracy sentence. Never cut the race test.

---

## Do not say
- No "saves lives" or fewer deaths. Say "gets blankets to shelters".
- No cost-per-blanket figure. A monthly cost only as an estimate.
- Do not say Hindi voice notes work. Say typed messages work; voice replies work; voice-in is blocked on this account.
- Do not say a phone line, missed call, SMS, WhatsApp or USSD exists.
- Do not say "AI decides" or "AI prioritises". Say "code ranks; Bedrock only reads the message".
- Do not say "Mumbai". Say Sydney.
- Do not say it is piloted, in use, or live with an NGO. Do not say it connects to 112 or police systems: it opens your dialer.
- Do not say "real-time" or give a redirect time (not measured).
- Do not say "coldest night of the winter"; say "of the month".
- Do not say "237 shelters on the map": 183 have usable locations.
- Do not quote AWS throughput from the load test: it ran locally.
- No hype words: "revolutionary", "game-changing", "seamless", "cutting-edge".
- No real homeless people's faces or voices. Stock night footage is labelled "illustrative".

---

## Recording checklist (solo student, MacBook + iPhone)

**Before**
- [ ] Demo data shows 300 blankets at one point and three shelters at zero.
- [ ] Do Not Disturb on, bookmarks bar hidden, browser zoom 110-125%, clean desktop, notifications off on the iPhone.
- [ ] Telegram chat on the iPhone is already linked to a shelter (token card) and works; dry-run `30 kambal chahiye, 8 bachche hain` once.
- [ ] Terminal font 18 pt+; AWS credentials set; `scripts/race-aws.ts` runs once off-camera (it cleans up its own records).
- [ ] AWS console open on the DynamoDB table and EventBridge; account id will be blurred in the edit.
- [ ] Print one token card.

**Screen and phone**
- [ ] iPhone: QuickTime Player → File → New Movie Recording → choose the iPhone, or iPhone Mirroring. Never film a screen with a phone.
- [ ] Mac: Cmd+Shift+5 (Record Selected Portion, show mouse clicks), or OBS at 1920×1080, 30 fps. One clip per shot.
- [ ] Two Chrome profiles (Volunteer, Caretaker) at 390×844 if you are not using two real phones.
- [ ] Token-card shot: iPhone in landscape, desk lamp, one take.

**Order:** race → Telegram bot → redirect → token card → replay → architecture and console cut-ins → voiceover last.

**Audio**
- [ ] Voiceover after picture lock, own voice, quiet soft room, mic 15 cm away.
- [ ] Optional music about -20 dB under the voice, licensed and credited.

**Captions**
- [ ] Hand-write `blanket-run.en.srt` from this script; burn in with `ffmpeg -i cut.mp4 -vf subtitles=blanket-run.en.srt out.mp4`; upload the `.srt` to YouTube too.

**Export and check**
- [ ] 1080p H.264, under 2:55 (YouTube must show under 3:00).
- [ ] Watch once muted and once audio only.
- [ ] Open the YouTube link signed out, on a phone.

---

## YouTube page
- **Title:** Blanket Run: getting donated blankets to Delhi's night shelters on the coldest nights (AWS Winter Hacks)
- **Description:** one-line pitch; live link; Telegram bot; repo; Builder Center post; "Needs and volunteers in the demo are simulated, on real DUSIB shelters and real IMD weather"; narration disclosure if text-to-speech; music credit.
- **Chapters:** 0:00 15 Jan 2026 · 0:27 Telegram bot · 0:50 Race test on AWS · 1:12 Redirect · 1:40 Token card · 1:58 AWS · 2:22 Replay
- **Visibility:** unlisted or public, as the form asks.
