# Blanket Run: demo video script (target 2:53, hard limit under 3:00)

The spine is one real night, **15 Jan 2026, Safdarjung 2.9°C**, and one proof: **50 volunteers, 10 blankets, 10 winners, on the real AWS database.** The race result is teased inside the first 20 seconds and shown in full right after. Sources: `docs/research/05-video-and-blog.md` and the verified figures below.

**Rules**
- Judges see only this video. A feature not in it does not count.
- The problem must be clear within 15 seconds, and the strongest hook (50 against 10) lands by 0:20. No team intro.
- Every proof beat opens with a text chip saying its claim, so a muted viewer follows. Captions 36 px or larger at 1080p. The live URL chip stays in a bottom corner for the whole video.
- Never show one thing and talk about another. **Show only screens that exist in the app** (listed per shot below; each was checked in `web/src`).
- Every spoken number is on the verified list below, or the line is cut.
- Narration is 305 words (counted from the nine Voiceover lines below; about 2:07 at a calm 2.4 words a second) over 2:53 of picture, so there is air for the console shots. If a take runs long, trim the Shot 3 and Shot 5 lines first.
- **AWS must be visible, and those shots are not cuttable.** Four real console shots, 4-5 seconds each, marked **AWS SHOT** below (A1 DynamoDB, A2 Lambda and API Gateway, A3 Amplify, A4 Bedrock). Blur the account id in every one. The architecture diagram `docs/architecture.svg` exists (see Shot 8).
- Narration source (own voice or text-to-speech) must be stated in the YouTube description and README. **Owner to confirm.**
- Every on-screen label below is the real English label from the app (`web/src/i18n/*.en.json`). The app opens in Hindi by default and shows one language per screen: tap **English** in the language switch once before recording, or record Hindi with the English captions burned in. Do not turn on "Both" for the recording.
- The app was redesigned into separate pages on 19-20 Dec 2026 (Dashboard, Needs, Runs, Stock, Map, Districts and shelters, Directory, Reports, Help). The old Board and Volunteer screens are gone: do not name them on screen or in the voiceover. "Help near you" now lives on the Help page.
- The app you record must be the **new build**. If the Amplify site has not been redeployed (owner step), record from the local dev server (`npm run dev -w web`) instead, in demo mode.

**Verified numbers you may say or show**
- 1,292 automated tests pass, 1 skipped (92 files; `npx vitest run`, 20 Dec 2026), and 92 end-to-end browser checks pass (38 more skipped by design) at phone and laptop sizes. (Re-run the unit tests before recording and use the real count if it differs.)
- Demo scenario figures (the seeded demo, `web/src/mock.ts`; **simulated**): 300 blankets at three collection points (140, 90, 70), 15 open requests (shelters and street spots). The demo has no simulated volunteers and no fixed number of shelters calling, so the old "forty volunteers, twelve shelters" line is gone from the voiceover.
- Race test on the deployed AWS database (Sydney): `race on AWS (ap-southeast-2): 50 attempts, 10 won, stock 0, need remaining 90, 2972 ms`.
- Hindi/Hinglish extraction on live Nova Lite: 93.2% of 44 messages, 0 invented counts.
- 15 Jan 2026, Safdarjung 2.9°C (IMD). Delhi's Winter Action Plan: 7,092 beds (DUSIB). DUSIB's saved live list: 383 locations, 183 with coordinates. Blanket ₹100-300.
- Everything runs in Sydney (ap-southeast-2); Bedrock is called in us-east-1.

---

## Shot list (9 shots, 2:53 including the end card; 2:30 if Shots 6 and 7 are cut)

### Shot 1 · 0:00-0:18 · Hook: the night, the problem, the race
| | |
|---|---|
| **On screen** | Black. White text, one line each: "15 January 2026." / "Safdarjung: 2.9 °C." Cut to the **Recorded night** screen (**Reports**, then **Recorded night**; title "Recorded night: 15 Jan 2026"), shelter dots on the map, paused. At 0:11 title card 2 s: **Blanket Run**. At 0:14 a 3 s flash of the terminal race result: **50 volunteers · 10 blankets · 10 won**. |
| **Text** | Corner label `REPLAY · real weather, real shelters` then `Demo night: simulated needs` |
| **Voiceover** (41 words) | "Fifteenth of January. Delhi falls to two point nine degrees. In my demo, a simulated night: three hundred blankets in three places, fifteen open requests. Which shelter is out tonight? This is Blanket Run. Now fifty volunteers tap Claim at once." |
| **Record** | Text cards in the editor; Replay screen from the app (paused); the terminal flash is cut from the Shot 2 recording. The replay temperature is captioned "Simulated / Demo" in the app: leave that caption visible. The 300 blankets and 15 open requests are the demo's simulated figures: keep the word "simulated" in the voiceover. |

### Shot 2 · 0:18-0:40 · The race test on AWS (contains AWS SHOT A1)
| | |
|---|---|
| **On screen** | 0:18-0:33 terminal, large font. Run `TABLE_NAME=<table> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts`. The real output line appears. Big counters beside it: **10 won · 40 refused · stock 0**. **0:33-0:38 AWS SHOT A1 (5 s, never cut):** DynamoDB console, the table's **Explore items**: one `CLAIM#` item (status `held`) and the `POINT#` stock item showing blanket 0. Chip: `One TransactWriteItems: stock ≥ qty · need open · claim not exists`. 0:38-0:40 back to the counters. |
| **Text** | `50 volunteers tap Claim at once · 10 blankets` then `10 won · stock 0 · need 90 left` and `1,234 tests pass` |
| **Voiceover** (37 words) | "Fifty claims hit ten blankets at the same moment, on the real AWS database in Sydney. Exactly ten win. Stock stops at zero. One DynamoDB transaction with conditions guarantees it. Here is the claim item it wrote." |
| **Record** | Run it live and show the real output; do not retype it. Blur the account id and any table ARN in the console. Run the race first, then open the console on the item. |
| **Do not cut** | This whole shot, including A1, stays even if you are over time. |

### Shot 3 · 0:40-1:00 · Dashboard and Needs
| | |
|---|---|
| **On screen** | Start page, tap **Try the demo**. Lands on the **Dashboard**: the Night Strip, the **What to do first** list, the "Simulated" label. Tap **See all needs**: the **Needs** page, every open request ranked, with the reason each ranks there. Tap a district filter once. Optional if time: back on the Dashboard, scroll to **Share tonight's counts** and show the counts-only message. |
| **Text** | `Blanket ₹100-300` · `Code ranks. No AI in the ranking.` · `Real DUSIB shelters · simulated needs` · `Counts only` |
| **Voiceover** (44 words) | "Tap Try the demo, no sign-in. The Dashboard says what to do first, worked out by code. The Needs page ranks shelters by cold, what is missing and who is there, and says why. Shelters are real DUSIB records; needs are simulated and labelled." |
| **Record** | Live app in demo mode. Zoom in the editor, not in the browser. Do not tap "Send on WhatsApp" on camera. Confirm the Dashboard shows one need ranked above the others before recording. |

### Shot 4 · 1:00-1:30 · Claim and redirect on two windows
| | |
|---|---|
| **On screen** | Two phone-size windows side by side: **Runs** (choose **Volunteer** on the Start page first, so the page shows only the volunteer's view; the coordinator view also lists runs on the way) and **Shelter (rain basera)**. Volunteer taps **Take this run**, then **Picked up** (an undo shows). Shelter: pick the shelter, lower the request below what the volunteer carries, read the summary, **Yes, send** (a Cancel countdown of about 6 seconds runs first). The volunteer's window shows **The plan has changed. See the new run.** and the next-highest need. Open the bell: the alert is in the list. |
| **Text** | `DynamoDB Streams → Lambda re-rank → AppSync Events → phone` (the app's demo uses an in-browser mock; say "on AWS" only for the diagram chip, not for this screen) · `Alerts need the app open: no push to a closed app` |
| **Voiceover** (40 words) | "A volunteer takes the top run and picks up. The shelter caretaker lowers the request, reads it back, says yes. Before the volunteer wastes the trip, their phone says the plan has changed, and sends them to the next-highest need." |
| **Record** | Demo mode, two windows, allow about 6 seconds for the send. Say only what the card shows. Do not state a redirect time: it has not been measured. **Do not tap "I can't make it" or "Hand back" on camera** and never say a hand-back frees stock: it only hides the run on that phone, and the hold ends by itself on the server. |

### Shot 5 · 1:30-1:45 · Helplines and the Directory
| | |
|---|---|
| **On screen** | The volunteer's run card with the row of helplines (112, 102, 1091, 181, 1098). Then **Directory**: the "Start here" list, then pick a district in the filter; the **Verified**, **Other source** and **Unverified** labels are visible. |
| **Text** | `One tap opens your own dialer` · `Verified / Other source / Unverified` · `Numbers can change: if a call does not connect, dial 112` |
| **Voiceover** (30 words) | "Every run shows the helplines: 112, 102, 1091, 181, 1098. One tap opens your own dialer. The Directory lists forty-eight helplines and organisations, each marked verified, other source, or unverified." |
| **Record** | Demo mode. Show no phone number you did not verify on `data/emergency.json` or in `data/directory.json`. Do not say the numbers were test-called: they were not. Do not tap "Show unverified" on camera. |

### Shot 6 · 1:45-2:01 · Telegram intake (the bot is live: @BlanketRunDelhi_bot answered on 20 Dec 2026)
| | |
|---|---|
| **Fallback only if the bot does not answer on the day** | Terminal, large font: `npx vitest run intake` passing, then the file `intake/src/` handler in the editor for 2 s, and the demo-reply text from `docs/TELEGRAM-DEMO.md` (**"nothing was saved"**). Chips in order: `Telegram text` → `Bedrock Nova (reads only)` → `code checks every number` → `you confirm`. Label: `Handler and tests · bot token not set in this submission`. |
| **Use this (the bot token and webhook are set; re-check it answers just before recording)** | iPhone mirrored, Telegram, @BlanketRunDelhi_bot, from an **unlinked** chat (the demo reply). Type `30 kambal chahiye, 8 bachche hain`. Show the demo card: 30 कंबल, a women-and-children flag, and "nothing was saved". Label: `Demo message · nothing saved`. |
| **Voiceover** (40 words) | "A caretaker can also type in Hindi or Hinglish. Bedrock only reads. Code checks every number is in the text. Of forty-four test messages, ninety-three percent were read right, none with invented counts. Here it is answering." If the bot does not answer on the day, use the fallback and say instead: "The handler is built and tested; the live bot needs its token set." |
| **Record** | The token and webhook are set and the bot answered on 20 Dec 2026. An unlinked chat gets the demo reply (nothing saved); a linked shelter chat saves a real need, so film the unlinked one. For the live variant: iPhone via QuickTime or iPhone Mirroring (never film a screen with another phone); keep any chat id, name or phone number out of frame. |
| **Do not claim** | That the bot answers live unless you have just seen it answer on the day. Voice notes in (not available). |
| **If cut** | Delete this shot and its VO; the video drops by 16 s. Remove the bot from the end card, the YouTube description and the README's bot line. |

### Shot 7 · 2:01-2:08 · Paper: token card
| | |
|---|---|
| **On screen** | **Reports**, then **Print kit**: the token card, then a printed card held to camera. |
| **Text** | `For people who have no phone` · `Counts only. No names, no faces.` |
| **Voiceover** (14 words) | "No phone? A printed token card lets any helper file a request. Counts only." |
| **Record** | Print one card from the app. Film landscape, one take, your own hands only. The delivery slip and poster are not in the video (say nothing about them). |

### Shot 8 · 2:08-2:34 · AWS: the architecture and three console shots (never cut)
| | |
|---|---|
| **On screen** | 2:08-2:16 `docs/architecture.svg` full screen, the nodes lighting in request order (animate in the editor). **2:16-2:21 AWS SHOT A2 (5 s):** Lambda console, the function list (API, fan-out, expiry), then the API Gateway **Routes** list showing `POST /claims`. **2:21-2:26 AWS SHOT A3 (5 s):** Amplify console, the app's latest deployment on branch `main` with status **Deployed**, and its live domain. **2:26-2:31 AWS SHOT A4 (5 s):** Amazon Bedrock console in **us-east-1**, **Model access** showing **Amazon Nova Lite** granted. 2:31-2:34 diagram again with the final chip. |
| **Text** | Service names as they light. Each console shot gets a chip naming it: `Lambda + API Gateway`, `Amplify Hosting`, `Bedrock Nova Lite · us-east-1`. Final chip: `One CDK stack · ap-southeast-2 (Sydney) · Bedrock in us-east-1` |
| **Voiceover** (31 words) | "All serverless, in Sydney. API Gateway and Lambda take every claim. DynamoDB is the source of truth. Amplify hosts the app. Bedrock Nova Lite reads messages, in us-east-1. One CDK stack." |
| **Record** | **Blur the account id** in every console clip (top-right menu, ARNs, URLs); never open a secret's value. Record the A2, A3 and A4 clips beforehand, each held still for 5 s so it can be cut to length. Do not say a cost figure unless you say it is an estimate (about thirty-one dollars a month for one city, estimated). Do not show or mention alarms reaching a phone: that code is written but not deployed. |
| **Do not cut** | A2, A3 and A4 are the proof that AWS is in use. If the video is over time, cut elsewhere. |

### Shot 9 · 2:34-2:53 · Honest limits and call to action
| | |
|---|---|
| **On screen** | End card: live URL, QR, `Try the demo · no sign-in`, the Telegram bot (only if it answers live), repo link. |
| **Text** | `https://main.d380llrm3jsq1m.amplifyapp.com` · `t.me/BlanketRunDelhi_bot` (only if live) · `Not piloted. No phone line or SMS. No push to a closed app. Hindi voice-in blocked on this account.` |
| **Voiceover** (28 words) | "Not piloted. No phone line. No alerts to a closed app. Hindi voice notes in are blocked on this account. But it works today. Try it, no sign-in." |
| **Record** | Hold the end card 3 s after the voice ends, keeping the total under 2:55. |

**Timing guard (counted):** 18 + 22 + 20 + 30 + 15 + 16 + 7 + 26 + 19 = 173 s = 2:53. Hard cap 2:55 at export. If over, cut in this order: Shot 7 (7 s), the optional "Share tonight's counts" step in Shot 3, Shot 6 (16 s), the Directory half of Shot 5. Cutting Shots 6 and 7 gives 2:30. **Never cut** the race test (Shot 2, with A1), the redirect (Shot 4), or the AWS shots A2-A4 (Shot 8).

**Live weather (optional, 3 s).** On the live site (not the demo) the "Delhi now" line under the night strip is a real Open-Meteo reading refreshed every 10 minutes; if you show it, show it in the signed-in or Start screen of the live link and say "live Delhi weather" only if the caption on screen says Open-Meteo, not Simulated / Demo.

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
- Do not say "coldest night of the winter"; say "the coldest of the month" (Safdarjung, 15 Jan 2026). The blog title says "on a cold Delhi night" to stay inside this rule.
- Do not say "383 shelters on the map": 383 are listed, but only 183 have coordinates. Do not say "237 shelters" (the old count) or give 20,900 beds as capacity in use: it is beds on paper.
- Do not say "the Board" or "Tonight's board": those screens were retired.
- Do not quote AWS throughput from the load test: it ran locally.
- Do not say alerts or notifications reach a phone that has the app closed, or "push notifications". Say "alerts while the app is open".
- Do not say "I can't make it" or a hand-back releases stock or cancels the claim. It hides the run on that phone only.
- Do not say the Telegram bot is live unless you have just watched it answer. Say: "the handler and its demo reply are built and tested; the live bot needs the owner to set the token and webhook". Do not say alarms reach a phone.
- Do not call the delivery slip an official DUSIB form. Do not say the helplines or DUSIB landlines were test-called or verified by phone.
- Do not say the Hindi Listen button speaks on every phone: it shows only where a Hindi voice is installed.
- Do not say the Hindi has been checked by a native speaker.
- Do not say accessibility was tested with a screen reader. It was audited in Chrome.
- No hype words: "revolutionary", "game-changing", "seamless", "cutting-edge".
- No real homeless people's faces or voices. Stock night footage is labelled "illustrative".

---

## Recording checklist (solo student, MacBook + iPhone)

**Before**
- [ ] Demo data shows 300 blankets in three places (140, 90, 70) and three collection points at zero (P2, P4, P6).
- [ ] Do Not Disturb on, bookmarks bar hidden, browser zoom 110-125%, clean desktop, notifications off on the iPhone.
- [ ] **Owner:** the new web build is deployed (or you record from the local dev server). **Telegram (owner checklist):** set the bot token and webhook (`docs/TELEGRAM-DEMO.md`), dry-run `30 kambal chahiye, 8 bachche hain` once from an unlinked chat. If it does not answer, use the default Shot 6 (handler and tests) or cut it.
- [ ] Open the bell once so you know what the alert list looks like in demo mode; clear it before recording.
- [ ] Terminal font 18 pt+; AWS credentials set; `scripts/race-aws.ts` runs once off-camera (it cleans up its own records).
- [ ] AWS console tabs ready, each held still 5 s, **account id blurred in the edit**: (A1) DynamoDB table, Explore items, a `CLAIM#` item and the `POINT#` stock at 0; (A2) Lambda function list, then API Gateway Routes with `POST /claims`; (A3) Amplify app, latest deployment on `main`, status Deployed; (A4) Bedrock in us-east-1, Model access, Nova Lite granted.
- [ ] **Owner:** `docs/architecture.svg` is drawn (an accurate first version is in the repo); open it full screen for Shot 8 and check it against what you deployed.
- [ ] Print one token card.

**Screen and phone**
- [ ] iPhone: QuickTime Player → File → New Movie Recording → choose the iPhone, or iPhone Mirroring. Never film a screen with a phone.
- [ ] Mac: Cmd+Shift+5 (Record Selected Portion, show mouse clicks), or OBS at 1920×1080, 30 fps. One clip per shot.
- [ ] Two Chrome windows at 390×844 (one Volunteer role on Runs, one Shelter) in the same demo session, or two real phones. Both must be in demo mode on the same browser profile so they share the demo state (check this once before recording).
- [ ] Token-card shot: iPhone in landscape, desk lamp, one take.

**Order:** race and the DynamoDB console shot → Dashboard and Needs → claim and redirect with the bell → helplines and Directory → Telegram handler and tests (or the live bot, only if it answers) → token card → replay (hook background) → architecture and the three console shots → voiceover last.

**Audio**
- [ ] Voiceover after picture lock, own voice, quiet soft room, mic 15 cm away.
- [ ] Optional music about -20 dB under the voice, licensed and credited.

**Captions**
- [ ] Hand-write `blanket-run.en.srt` from this script; burn in with `ffmpeg -i cut.mp4 -vf subtitles=blanket-run.en.srt out.mp4`; upload the `.srt` to YouTube too.

**Export and check**
- [ ] 1080p H.264, under 2:55 (YouTube must show under 3:00). Check the four AWS shots are in the export, each 4-5 s, account id blurred.
- [ ] Watch once muted and once audio only.
- [ ] Open the YouTube link signed out, on a phone.

---

## YouTube page
- **Title:** Blanket Run: getting donated blankets to Delhi's night shelters on cold nights (AWS Winter Hacks)
- **Description:** one-line pitch; live link; Telegram bot link (only if it answers live); repo; Builder Center post; "Needs and volunteers in the demo are simulated, on real DUSIB shelters; the 15 Jan 2026 replay uses a bundled sample of the recorded night"; narration disclosure if text-to-speech; music credit.
- **Chapters:** 0:00 15 Jan 2026 · 0:18 Race test on AWS · 0:40 Dashboard and Needs · 1:00 Claim and redirect · 1:30 Helplines and Directory · 1:45 Telegram intake (drop if cut; shift later chapters) · 2:01 Token card · 2:08 AWS: architecture and console · 2:34 Limits and try it
- **Visibility:** unlisted or public, as the form asks.
