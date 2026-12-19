# Blanket Run: demo video script (target 2:54, hard limit under 3:00)

The spine is one real night, **15 Jan 2026, Safdarjung 2.9°C**, and one proof: **50 volunteers, 10 blankets, 10 winners, on the real AWS database.** The race result is teased inside the first 20 seconds and shown in full right after. Sources: `docs/research/05-video-and-blog.md` and the verified figures below.

**Rules**
- Judges see only this video. A feature not in it does not count.
- The problem must be clear within 15 seconds, and the strongest hook (50 against 10) lands by 0:20. No team intro.
- Every proof beat opens with a text chip saying its claim, so a muted viewer follows. Captions 36 px or larger at 1080p. The live URL chip stays in a bottom corner for the whole video.
- Never show one thing and talk about another. **Show only screens that exist in the app** (listed per shot below; each was checked in `web/src`).
- Every spoken number is on the verified list below, or the line is cut.
- Narration is about 370 words (about 2:35 calmly) over 2:54 of picture. If a take runs long, trim the Shot 3 and Shot 5 lines first.
- Narration source (own voice or text-to-speech) must be stated in the YouTube description and README. **Owner to confirm.**
- Every on-screen label below is the real English label from the app (`web/src/i18n/*.en.json`). The app opens in Hindi by default: switch to English once before recording, or record Hindi with the English captions burned in.
- The app you record must be the **new build**. If the Amplify site has not been redeployed (owner step), record from the local dev server (`npm run dev -w web`) instead, in demo mode.

**Verified numbers you may say or show**
- 996 automated tests pass, 1 skipped (73 files; `npx vitest run`, 19 Dec 2026), and 56 end-to-end browser checks pass at phone and laptop sizes. (Re-run the unit tests before recording and use the real count if it differs.)
- Race test on the deployed AWS database (Sydney): `race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms`.
- Hindi/Hinglish extraction on live Nova Lite: 93.2% of 44 messages, 0 invented counts.
- 15 Jan 2026, Safdarjung 2.9°C (IMD). Delhi shelter board: 7,092 beds (DUSIB). Blanket ₹100-300.
- Everything runs in Sydney (ap-southeast-2); Bedrock is called in us-east-1.

---

## Shot list (9 shots, 2:54 including the end card; 2:36 if the Telegram shot is cut)

### Shot 1 · 0:00-0:20 · Hook: the night, the problem, the race
| | |
|---|---|
| **On screen** | Black. White text, one line each: "15 January 2026." / "Safdarjung: 2.9 °C." Cut to the **Recorded night** screen (title "Recorded night: 15 Jan 2026"), shelter dots on the map, paused. At 0:12 title card 2 s: **Blanket Run**. At 0:15 a 3 s flash of the terminal race result: **50 volunteers · 10 blankets · 10 won**. |
| **Text** | Corner label `REPLAY · real weather, real shelters` then `Which shelter is out tonight?` |
| **Voiceover** | "Fifteenth of January. Delhi falls to two point nine degrees. Rukhsana, an NGO coordinator, has three hundred blankets, forty volunteers on WhatsApp, and twelve shelters calling. Which one is out tonight? This is Blanket Run. And this is what happens when fifty volunteers tap Claim at once." |
| **Record** | Text cards in the editor; Replay screen from the app (paused); the terminal flash is cut from the Shot 2 recording. The replay temperature is captioned "Simulated / Demo" in the app: leave that caption visible. |

### Shot 2 · 0:20-0:42 · The race test on AWS
| | |
|---|---|
| **On screen** | Terminal, large font. Run `TABLE_NAME=<table> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts`. The real output line appears. Big counters beside it: **10 won · 40 refused · stock 0**. 2 s cut to the DynamoDB item in the console. |
| **Text** | `50 volunteers tap Claim at once · 10 blankets` then `10 won · stock 0 · need 90 left` and `996 tests pass` |
| **Voiceover** | "Fifty claims hit ten blankets at the same moment, on the real AWS database in Sydney. Exactly ten win. Stock stops at zero. The guarantee comes from the database, not my app code: one DynamoDB transaction with conditions." |
| **Record** | Run it live and show the real output; do not retype it. Blur the table name if it shows an account id. |
| **Do not cut** | This beat stays even if you are over time. |

### Shot 3 · 0:42-1:04 · Tonight's board
| | |
|---|---|
| **On screen** | Home, tap **Try the demo**. Lands on **Tonight's board**: the **What to do first** strip, needs ranked, stock, the "Simulated / Demo" temperature caption. Tap a district filter once. Scroll to the **Tonight's status for the WhatsApp group** box and show the counts-only text. |
| **Text** | `Blanket ₹100-300` · `Code ranks. No AI in the ranking.` · `Real DUSIB shelters · simulated needs` · `Counts only` |
| **Voiceover** | "Tap Try the demo, no sign-in. The board ranks shelters by tonight's cold, how much is missing, and who is there. A strip at the top says what to do first, worked out by code. One tap writes tonight's status for the WhatsApp group: counts only. The shelters are real DUSIB records; the needs are simulated and labelled." |
| **Record** | Live app in demo mode. Zoom in the editor, not in the browser. Do not tap "Open WhatsApp" on camera. Confirm the board shows one need ranked above the others before recording. |

### Shot 4 · 1:04-1:34 · Claim and redirect on two windows
| | |
|---|---|
| **On screen** | Two phone-size windows side by side: **Volunteer** and **Shelter (rain basera)**. Volunteer taps **Take this run**, then **Picked up** (a 6-second undo shows). Shelter: pick the shelter, lower the request below what the volunteer carries, read the summary, **Yes, send** (6-second Cancel counts down). The volunteer's window shows **The plan has changed. See the new run.** and the next-highest need. Open the bell: the alert is in the list. |
| **Text** | `DynamoDB Streams → Lambda re-rank → AppSync Events → phone` (the app's demo uses an in-browser mock; say "on AWS" only for the diagram chip, not for this screen) · `Alerts need the app open: no push to a closed app` |
| **Voiceover** | "A volunteer takes the top run and picks up. Meanwhile the shelter caretaker lowers the request: they read it back, say yes, and there is a six-second cancel. Before the volunteer wastes the trip, their phone says the plan has changed, and the bell keeps the alert. It sends them to the next-highest need." |
| **Record** | Demo mode, two windows, allow about 6 seconds for the send. Say only what the card shows. Do not state a redirect time: it has not been measured. **Do not tap "I can't make it" on camera** and never say a hand-back frees stock: it only hides the run on that phone, and the hold ends by itself on the server. |

### Shot 5 · 1:34-1:54 · Helplines and Help near you
| | |
|---|---|
| **On screen** | The volunteer's run card with the row of helplines (112, 102, 1091, 181, 1098). Then **Help and phone numbers**, **Help near you**: pick an area from the list (do not tap "Use my location" on camera); hospitals, police and shelters with space appear, with an "Unverified" chip on police. |
| **Text** | `One tap opens your own dialer` · `Location stays on this phone` · `Unverified = we could not confirm it` |
| **Voiceover** | "Every run shows the helplines: 112, 102, 1091, 181 and 1098. One tap opens your own dialer; Blanket Run never places the call. Help near you lists the nearest hospital, police and shelter with space. Your location stays on your phone, and anything we could not confirm says unverified." |
| **Record** | Demo mode. Show no phone number you did not verify on `data/emergency.json`. Do not say the numbers were test-called: they were not. |

### Shot 6 · 1:54-2:12 · The Telegram bot (**CUT THIS SHOT if the bot is not live**)
| | |
|---|---|
| **On screen** | iPhone mirrored, Telegram, @BlanketRunDelhi_bot, from an **unlinked** chat (the demo reply). Type `30 kambal chahiye, 8 bachche hain`. The bot replies with a demo card: 30 कंबल, a women-and-children flag, and "nothing was saved". If you also have a linked chat, show the confirm card with Yes and the saved message. |
| **Text** | Chips in order: `Telegram text` → `Bedrock Nova (reads only)` → `code checks every number` → `you confirm`. Label: `Demo message · nothing saved`. |
| **Voiceover** | "A caretaker can also just type, in Hindi or Hinglish. Bedrock only reads the message. Code checks that every number is really in the text, and says plainly that this unlinked chat saved nothing. On forty-four test messages, ninety-three percent were read right, with no invented counts." |
| **Record** | iPhone via QuickTime or iPhone Mirroring (never film a screen with another phone). **Owner-only:** the bot token and webhook must be set, and the intake Lambda redeployed for the unlinked demo reply (see the owner checklist in `docs/SUBMISSION.md` and `docs/TELEGRAM-DEMO.md`). Record the reply wording as it actually appears. Keep any chat id, name or phone number out of frame. |
| **Do not claim** | Voice notes in (not available). That the bot is "live" unless you have just seen it answer. |
| **If cut** | Delete this shot and its VO; the video drops to about 2:36. Remove the bot from the end card, the YouTube description and the README. |

### Shot 7 · 2:12-2:24 · Paper: token card, slip, poster
| | |
|---|---|
| **On screen** | **Token cards and posters**, then a printed card held to camera. Quick cut to the **Delivery slip** page and the A4 "how to ask for a blanket" poster. |
| **Text** | `For people who have no phone` · `Counts only. No names, no faces.` · `Slip: not an official DUSIB form` |
| **Voiceover** | "No phone? A printed token card lets any helper file a request. A delivery slip and a how-to-ask poster print from the app. Counts only, never names or faces." |
| **Record** | Print one card from the app. Film landscape, one take, your own hands only. |

### Shot 8 · 2:24-2:40 · AWS architecture with a console cut-in
| | |
|---|---|
| **On screen** | Animated diagram (`docs/architecture.svg`, **owner to create; it does not exist yet**), nodes lighting in request order. One 2 s console cut-in: the DynamoDB table or EventBridge Scheduler. |
| **Text** | Service names as they light. Final chip: `One CDK stack · ap-southeast-2 (Sydney) · Bedrock in us-east-1` |
| **Voiceover** | "All serverless, in Sydney. API Gateway and Lambda take every claim. DynamoDB is the source of truth. Streams re-rank needs and AppSync Events pushes them to phones. EventBridge Scheduler expires old claims. Bedrock reads, Polly speaks Hindi. One CDK stack." |
| **Record** | Blur the account id in every console clip; never open a secret's value. Do not say a cost figure unless you say it is an estimate (about thirty-one dollars a month for one city, estimated). Do not show or mention alarms reaching a phone: that code is written but not deployed. |

### Shot 9 · 2:40-2:54 · Honest limits and call to action
| | |
|---|---|
| **On screen** | End card: live URL, QR, `Try the demo · no sign-in`, the Telegram bot (only if live), repo link. |
| **Text** | `https://main.d380llrm3jsq1m.amplifyapp.com` · `t.me/BlanketRunDelhi_bot` (only if live) · `Not piloted. No phone line or SMS. No push to a closed app. Hindi voice-in blocked on this account.` |
| **Voiceover** | "It is not piloted, there is no phone line, alerts do not reach a closed app, and Hindi voice notes in are blocked on this account. But it works today. Try it. No sign-in." |
| **Record** | Hold the end card 3 s after the voice ends, keeping the total under 2:55. |

**Timing guard:** hard cap 2:55 at export. If over, cut in this order: the console cut-in, the Shot 3 filter and WhatsApp step, the Shot 7 slip and poster cut, the Shot 6 accuracy sentence. Never cut the race test or the redirect.

**Replay.** The Recorded night screen is the background of Shot 1. If there is time left after the timing check, add 6 s of it at fastest speed before the end card, with `REPLAY · real weather, real shelters, simulated volunteers and needs`, and show no scoreboard number unless you read it from that run.

**Not in this video on purpose:** the Hindi Listen button (it appears only on phones with a Hindi voice, so it may not show on your phone), low-battery mode, notifications on a locked phone (not tested on a real phone), and the operator alarm forwarding (not deployed).

---

## Do not say
- No "saves lives" or fewer deaths. Say "gets blankets to shelters".
- No cost-per-blanket figure. A monthly cost only as an estimate.
- Do not say Hindi voice notes work. Say typed messages work; voice replies work; voice-in is blocked on this account.
- Do not say a phone line, missed call, SMS, WhatsApp bot or USSD exists. The only WhatsApp feature is a counts-only status text the coordinator copies or opens in their own WhatsApp.
- Do not say "AI decides" or "AI prioritises". Say "code ranks; Bedrock only reads the message".
- Do not say "Mumbai". Say Sydney.
- Do not say it is piloted, in use, or live with an NGO. Do not say it connects to 112 or police systems: it opens your dialer.
- Do not say "real-time" or give a redirect time (not measured).
- Do not say "coldest night of the winter"; say "of the month".
- Do not say "237 shelters on the map": 183 have usable locations.
- Do not quote AWS throughput from the load test: it ran locally.
- Do not say alerts or notifications reach a phone that has the app closed, or "push notifications". Say "alerts while the app is open".
- Do not say "I can't make it" or a hand-back releases stock or cancels the claim. It hides the run on that phone only.
- Do not say the Telegram bot is live unless you have just watched it answer. Do not say alarms reach a phone.
- Do not call the delivery slip an official DUSIB form. Do not say the helplines or DUSIB landlines were test-called or verified by phone.
- Do not say the Hindi Listen button speaks on every phone: it shows only where a Hindi voice is installed.
- Do not say the Hindi has been checked by a native speaker.
- Do not say accessibility was tested with a screen reader. It was audited in Chrome.
- No hype words: "revolutionary", "game-changing", "seamless", "cutting-edge".
- No real homeless people's faces or voices. Stock night footage is labelled "illustrative".

---

## Recording checklist (solo student, MacBook + iPhone)

**Before**
- [ ] Demo data shows 300 blankets at one point and three shelters at zero.
- [ ] Do Not Disturb on, bookmarks bar hidden, browser zoom 110-125%, clean desktop, notifications off on the iPhone.
- [ ] **Owner:** the new web build is deployed (or you record from the local dev server), and the Telegram bot token and webhook are set; dry-run `30 kambal chahiye, 8 bachche hain` once from an unlinked chat (and from a linked chat if you will show the confirm card). If it does not answer, cut Shot 6.
- [ ] Open the bell once so you know what the alert list looks like in demo mode; clear it before recording.
- [ ] Terminal font 18 pt+; AWS credentials set; `scripts/race-aws.ts` runs once off-camera (it cleans up its own records).
- [ ] AWS console open on the DynamoDB table and EventBridge; account id will be blurred in the edit.
- [ ] Print one token card.

**Screen and phone**
- [ ] iPhone: QuickTime Player → File → New Movie Recording → choose the iPhone, or iPhone Mirroring. Never film a screen with a phone.
- [ ] Mac: Cmd+Shift+5 (Record Selected Portion, show mouse clicks), or OBS at 1920×1080, 30 fps. One clip per shot.
- [ ] Two Chrome windows at 390×844 (one Volunteer, one Shelter) in the same demo session, or two real phones. Both must be in demo mode on the same browser profile so they share the demo state (check this once before recording).
- [ ] Token-card shot: iPhone in landscape, desk lamp, one take.

**Order:** race → board → claim and redirect with the bell → helplines and Help near you → Telegram bot (only if live) → token card, slip and poster → replay (hook background) → architecture and console cut-ins → voiceover last.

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
- **Description:** one-line pitch; live link; Telegram bot (only if live); repo; Builder Center post; "Needs and volunteers in the demo are simulated, on real DUSIB shelters; the 15 Jan 2026 replay uses a bundled sample of the recorded night"; narration disclosure if text-to-speech; music credit.
- **Chapters:** 0:00 15 Jan 2026 · 0:20 Race test on AWS · 0:42 Tonight's board · 1:04 Claim and redirect · 1:34 Helplines and Help near you · 1:54 Telegram bot (drop if cut; shift later chapters) · 2:12 Token card, slip, poster · 2:24 AWS · 2:40 Limits and try it
- **Visibility:** unlisted or public, as the form asks.
