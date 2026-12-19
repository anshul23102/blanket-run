# 12. Independent hackathon audit (judge's view), 19 Dec 2026

Read-only audit. Sources read live on 19 Dec 2026 with a real browser: https://www.wemakedevs.org/aws/winter , /judges , /rules , /submit (signed-out: shows only "Sign in to submit"; the form fields are not visible without login). All 15 FAQ answers were captured from the `<details name="winter-hacks-faq">` elements.

## 1. Requirements checklist (verbatim or near-verbatim)

**Dates.** "Thursday 8 AM to Sunday midnight", IST. Starts Thu 17 Dec 8 AM; "Submit by midnight... The form closes at midnight IST. Repo, writeup and a demo video under three minutes." "Deadlines are strict."

**Deliverables (rules s.04).** "A submission is three things: a public repository, a demo video of up to three minutes, and a short writeup covering the problem, the build, and where AWS fits." Video "uploaded to YouTube and run under three minutes. Set it to public or unlisted, and check the link opens in a signed-out browser." "Submit on your hackathon's own submission form, once per team." "Judges score what you submit and nothing else. There is no live demo and no call. If the video does not show it, it does not count, and a feature that exists only in the writeup does not count either."

**Judging criteria (overview page, in order).**
1. Idea and impact: "who it's for and why they'd use it this season".
2. Built on AWS: "Using an AWS open-source project or AWS services is mandatory to win a prize."
3. Design and usability: "Would someone who isn't on your team know what to do with it?"
4. The execution: "Does it work? Not perfect, not polished. Working. One feature that runs beats five that almost do."
5. The demo video: "Three minutes, recorded, to show what it does, who it is for, and where AWS fits."
Also: "We judge what you built, not what you spent. Projects built locally and projects deployed on AWS are scored with the same care."

**Rules.**
- "Old projects do not count. Build something new once the clock starts. If you began the project before the hackathon opened, it does not qualify, even if you rewrote it."
- "Your project has to use AWS, and your demo video has to show it. Naming AWS in the writeup alone is not enough."
- "You can use AI coding tools. List the ones you used in your writeup."
- "The work has to be yours. Anything you did not write needs a credit and a licence that allows you to use it."
- "Copying someone else's work, passing an old project off as new, or a repository whose history does not match the event dates disqualifies the whole team."
- Teams of 1-4; each member registers and qualifies on their own; one submission per team.
- Student verification on AWS Builder Center is mandatory (before or after submitting); faking it disqualifies. Profile picture and bio requested.
- Fast-track (top 10 per hackathon, ceiling not promise): pre-final (2028) and final (2027) year only; winning is neither required nor enough; eligibility checked against registration plus Builder Center profile, "Both have to be correct, and your student status verified, before the hackathon you enter" (rules s.06). Data is shared with Amazon recruiting. Interview roles: 6-month internship or full-time.
- Prizes: $3,000 AWS credits (1st), $1,000 x 7 (2nd-8th). Certificate to everyone who submits. Panel decision final; scores not published.
- Brief says "Pick one thing you can get working by Sunday." Idea list includes "Blanket Run" almost word for word: "Show what each collection point has, what nearby shelters have asked for, and which pickups volunteers have claimed. The hard part: Keeping stock accurate when two volunteers claim the same bundle or a shelter's needs change mid-route." We hit both hard parts directly.
- Judges panel (page /judges): about 38 engineers/founders (Netflix, Meta, Uber, Adobe, Amazon SDE2, etc.). Mostly generalist engineers, not Delhi NGO people. They will reward a crisp problem, a visible AWS proof, and a working link, and they will not read 11 research files.

## 2. Repo and history check

- 8 commits; first `4c6948f` 2026-12-18 15:45 IST (event opened 17 Dec 08:00). Last `eade046` 2026-12-19 15:25. All inside 17-20 Dec. No pre-event commit. Planning files outside the repo date from 18 Dec 15:14 onward.
- Risk: only 8 commits, and `d51b8ab` "Blanket Run v1" (01:32, 19 Dec) is one huge commit. A judge checking "history matches event dates" sees dates fine, but the dump-style history reads as pasted-in work. A 1-2 line honest note ("built in Claude Code sessions, committed in milestones") in the README removes suspicion. Do NOT rewrite history now.
- Untracked: `scripts/fetch-osm.ts` (iteration 3, not committed).
- Secret scan across all commits (AWS keys, 12-digit ids, Telegram tokens): no secrets. Hits are NDMA CAP identifiers only. `docs/DEPLOYED.md` is not tracked (only mentioned in `docs/research/04-aws-architecture.md`; check that file for ids before public).
- Third-party data bundled: `docs/research/data/*.csv` (DUSIB map markers, occupancy), `data/shelters.json`, NDMA CAP XML fixtures, `data/goonj-centres.json`. README table says DUSIB has "no explicit licence found". Acceptable but keep the credit table; also credit NDMA fixtures.
- Unrelated project names in repo: only `web/src/routes/Volunteer.tsx` and research 05 mention "vayu" (the past winner), no code copied found. Good.
- AI disclosure: README and SUBMISSION list Claude Code (Opus 5.5, Sonnet 5.5). Incomplete: the product uses Bedrock Nova Lite (listed), but if any other AI tool (image generation, TTS/voiceover, music, Copilot) is used for the video or icons it must be added. "Opus 5.5" vs "Sonnet 5.5": confirm the exact model names match what was used.
- Licence MIT and CI present. CI cannot be seen green until pushed. DynamoDB Local is downloaded in CI from AWS's URL (fine).
- `docs/superpowers/plans/...` is a public planning artefact; harmless, shows process.
- Repo currently private and README still has `[REPO_URL]`, `[VIDEO_URL]`, `[BLOG_URL]`, `[TO ADD]` screenshots, `[TO VERIFY]` tags (about 12). A judge opening the repo sees an unfinished README. These are the cheapest points to buy.

## 3. Live app behaviour (https://main.d380llrm3jsq1m.amplifyapp.com)

HTTP 200 via Amplify/CloudFront, `lang=hi`, PWA manifest, service worker (confirmed active in real Chrome on 19 Dec; the embedded test browser pane refuses service workers, which is a test-tool limit, not a site bug). Walked Home, Demo, Board, Volunteer, Shelter, Point, Replay, Token, Help at 360 px in a real browser.

Findings (evidence):
1. **[NOT REPRODUCED on re-check, 19 Dec 16:45 IST: the Hindi role labels compute to rgb(242,240,234) on rgb(20,32,52), about 14:1, clearly readable. The secondary-button contrast part is still to be checked by the design pass.]** ~~Contrast bug on the very first screen.~~ Original finding: computed style of the Hindi role labels (कोऑर्डिनेटर, वॉलंटियर, रैन बसेरा, कलेक्शन पॉइंट) is `rgb(0,0,0)` on card background `rgb(20,32,52)`: roughly 1.2:1, effectively invisible. The secondary buttons "टोकन कार्ड और पोस्टर" / "रिकॉर्ड की गई रात" render light text on a white-looking background in the screenshot. This is the first thing a judge sees and it hits criterion 3 and the video.
2. **Console error on every load:** `GET /feeds/current` returns **401** for signed-out users (network log). The home banner still renders (7.5 C, "Cold night tonight") from `/night`, but a judge opening DevTools sees a red error and the app is calling an authenticated route from a public page.
3. **Inconsistent temperature:** Home banner says 7.5 C, "cold night"; demo Board says "Cold wave tonight, 3 C"; Replay says 2.9 C. A reviewer will ask which is real. Label the demo banner "simulated" next to the number.
4. **Demo Board is a 5,600 px scroll on a 360 px phone** (page height 5626). Dense, bilingual stacked text everywhere; the key answer ("which shelter is out tonight") is buried under four KPI tiles. Contains tiny text and unlabeled counters (e.g. "2/11", "1/12").
5. **Shelter role: first screen is a raw list of 237 DUSIB names** starting with "3329-30 XI Delhi Gate", "759 1 Chabi Ganj"... A non-team judge cannot tell what to pick. Needs search, "nearest", or a pre-selected demo shelter.
6. **Horizontal overflow** on Token (scrollWidth 397 > 360) and Shelter (356). Token is print layout so lower priority; Shelter is not.
7. Labels differ from the README: README says "Replay", app says "Recorded night / रिकॉर्ड की गई रात"; "Rain basera (shelter)" in English is awkward. The video's text chips and the app must use the same words.
8. Positives: demo needs no sign-in; "Demo data" chip on every screen; Help page says "Blanket Run does not call for you" (honest); replay is clearly labelled "Real shelters, simulated needs"; Hindi default; PWA.

Not verified by me (needs the team's own device): Telegram bot flow, redirect card on two phones, desktop at 1440 px. I did not exercise any write endpoints.

## 4. Scores (skeptical judge, 1-10)

| Criterion | Score | Evidence and what holds it back |
|---|---|---|
| Idea and impact | 8 | Directly the brief's Blanket Run idea, with real DUSIB data, IMD night, NDMA feed, honest "not piloted". Held back: judges can't verify impact; it is a listed idea, so originality credit is limited; scope sprawl (clusters, sightings, donate, Goonj, emergency sheet) dilutes the one message. |
| Built on AWS | 8.5 | Deep and correct use: DynamoDB transactions plus Streams, Lambda, API GW + Cognito, AppSync Events, EventBridge Scheduler, Bedrock, Polly, S3, Amplify, CDK; race test run on the real table. Held back: "14 services" reads like a checklist; no AWS proof is visible to a judge unless the video shows console; Bedrock is cross-region (us-east-1); several services (Polly, S3 buckets, SQS) are marginal. |
| Design and usability | 5.5 | Real contrast defect on screen 1, 5,600 px board on mobile, stacked bilingual text, 237-item shelter picker, role chooser before any value. Strong on accessibility intent (big buttons, tel: links), but a non-team judge will hesitate. |
| Execution | 8 | 592 tests, deployed, race test, replay, live Bedrock accuracy measured. Held back: console 401, `[TO VERIFY]` items (redirect latency unmeasured, Lambda quota 10), unmeasured claims; local not AWS load test (honestly disclosed). |
| Demo video | script 7 / actual 0 | No video exists yet. The script is strong (one real night, live race, AWS cut-ins, honest end card) but 9 shots in 2:50 with a phone mirror, a terminal, two phones and a diagram is very ambitious for a solo recording; one slip pushes it past 3:00 or loses the race beat. |

Overall as a judge: strong top-8 contender on substance; the realistic ways to lose are an unrecorded or over-length video, and a first screen that looks broken.

## 5. Top 15 gaps, ranked by expected score gain per hour

| # | Gap | Where | Fix | Effort |
|---|---|---|---|---|
| 1 | No video yet (criterion 5 and "if the video does not show it, it does not count") | `docs/VIDEO_SCRIPT.md` | Record Sunday morning in the script's order; hard cap 2:45; upload unlisted; test signed-out and on phone | 4-5 h |
| 2 | Black Hindi text on dark cards, first screen | Home role cards, secondary buttons (web CSS for the Hindi span / bilingual label component) | Make the Hindi label inherit `color: var(--text)`; contrast-check all cards with a script (WCAG 4.5:1); redeploy | 0.5 h |
| 3 | README is unfinished: placeholders for repo, video, blog, screenshots, architecture, ~12 `[TO VERIFY]` | `README.md` | Add 4 real screenshots + `docs/architecture.svg`, resolve or delete every `[TO VERIFY]`, fill URLs after making repo public | 1.5 h |
| 4 | Repo is private; judges need public + README signed-out | GitHub | Make public Sunday; open in private window; confirm CI green; verify LICENSE shows | 0.3 h |
| 5 | Signed-out 401 on `/feeds/current` | `web/src/live.ts`/`feeds` client; API route auth | Either allow public read of the cold-feed summary or skip the call when signed out; zero console errors on load | 0.7 h |
| 6 | Board is a 5,600 px wall on mobile with no hero answer | `web/src/routes/Board.tsx` | Put "Top 3 shelters out tonight" and a single Claim/Assign action above the fold; collapse KPI tiles and map into sections | 2 h |
| 7 | No "judge path" in the app: role chooser first, then 237-name shelter list | Home, Shelter | Make "Try the demo" the primary top button; demo starts on Coordinator with one guided card ("Step 1/3: claim"); preselect a demo shelter with search | 1.5 h |
| 8 | Temperature inconsistency (7.5 vs 3 vs 2.9) | Home banner vs demo | Label demo value "simulated"; show source and time under every temperature | 0.5 h |
| 9 | AWS proof not visible to a judge | Video shot 7, README | Add one real console clip plus one `aws cloudformation describe-stacks`/DynamoDB item still on screen with account id blurred; add a 6-line "Verify it yourself" block (stack outputs, table name redacted) | 1 h |
| 10 | Writeup is not tied to criteria and the form field limits are unknown | `docs/SUBMISSION.md` | Check the form once signed in (fields and length limits); lead with the race result and the three-sentence problem; keep AI tools line | 0.5 h |
| 11 | Unmeasured claims remain (redirect latency, quota raised?) | README s.How it works #4, Known limits | Measure the redirect end to end once on AWS (stopwatch from lower need to card), put the number in; else leave the "not measured" sentence only once | 1 h |
| 12 | Builder Center blog not published; it is the writeup judges and WeMakeDevs link to | `docs/BLOG.md` | Publish on builder.aws.com Saturday night; add link; the past winners all had one | 1 h |
| 13 | Student verification and profile (fast-track eligibility checked "before the hackathon you enter") | Builder Center | Do it now; add photo and bio; join the WeMakeDevs space | 0.3 h |
| 14 | Horizontal overflow on Shelter at 360 px; mixed labels ("Rain basera (shelter)", "Recorded night" vs "Replay") | `Shelter.tsx`, i18n strings | Fix overflow; one glossary used in README, app and video | 0.7 h |
| 15 | Shallow, dump-like git history and a single author line | repo | Add README "Process" paragraph: planning, research, build in 3 milestone commits, Claude Code sessions; no history rewrite | 0.2 h |

## 6. Past winners: what they did that we have not, and the reverse

Sources: our own summaries in `docs/research/05-video-and-blog.md` and `01`, and the repos named there (JunkSnap https://github.com/Girish-Garg/JunkSnap, Vayu https://github.com/hrsh-kr/the-vayu-project, WristHeat https://github.com/varad-oss/wristheat, Teesri Shikayat https://github.com/aryangorde6/teesri-shikayat, Beacon https://github.com/Prashant-thakur77/Beacon; winners list https://www.wemakedevs.org/aws/env/projects). I did not re-open all 14 repos; these are from the research files plus the winners shown on the hackathon page (Suraksha 1st and Beacon 2nd at First Commit; Vayu and WristHeat track winners).

What they had that we do not (yet):
- Final links up front: video/deck/captions links directly under the README title (Beacon: "Film", "Deck", SRT). Ours are placeholders.
- A physical or real proof moment: tomato swap (FreshTrace), real run on a watch (WristHeat), real phone ringing (Suraksha). Ours: a terminal log line and a phone mirror. Closest is the race test; make it the single physical-feeling moment (50 tabs, counter goes to 10/40).
- A repo-level video/architecture doc: Vayu `docs/VIDEO.md` and `docs/architecture-30s.html` animated diagram. Ours: `docs/architecture.svg` not yet added.
- Published blog on Builder Center with captioned images (Vayu, WristHeat).
- "Try without login" plus a replay of real days (Vayu): we have it; polish it.
- Burned-in captions plus human voice (Teesri); ours planned but not done.
- Beacon's "second identical incident handled automatically" beat: we have no "second night" beat.
- Screenshots in the README. None yet.

What we do that none of them did (as far as the research shows):
- A concurrency guarantee run against the live AWS table with a printed result (50 vs 10).
- Honest "Known limits" and "What's real vs simulated" sections of this depth, including AWS account constraints discovered (SCP blocking Transcribe, Region assignment, DLT for SMS).
- Measured LLM extraction accuracy with an anti-hallucination rule (every count must appear in the text).
- Privacy-by-design for a vulnerable population (counts only, blurred clusters, no enforcement sharing).
- Real government and weather feeds (DUSIB, NDMA SACHET, IMD) combined with an offline PWA and a no-phone token-card path.

## 7. The judge's 3-minute path (what happens if they only watch the video and open the link once)

0:00 Video. If the video is as scripted, the cold open (2.9 C, 15 Jan 2026) is good. Risks: narration dense (about 330 words); shot 3 (phone mirror + board split) is hard to follow muted; shot 4 terminal text will be small on a phone; shot 7 reads 8 services aloud in 24 s; the end card text "Not piloted..." is tiny. Anything not on screen does not count.
2:50 Judge opens the live link on a laptop or phone:
- Sees a Hindi-first page with a "7.5 C" banner, four role cards, then the Try the demo button below the fold on 360 px.
- Taps the demo: lands on a very long Coordinator page ("3 C cold wave tonight"), different from the 7.5 C they just saw. No guidance on what to do next. Claim is on a different role (Volunteer), so the video's key moment (claim, redirect) is not reachable from the board without knowing to switch roles.
- Opens DevTools out of habit: sees a 401.
- Opens the GitHub link: if still private, 404; if public, README top is fine but shows `[VIDEO_URL]`, `[TO ADD]` and `[TO VERIFY]` strings.
- Telegram bot: the bot needs a token-card link first, so a cold judge's message gets nothing useful. Add a "Demo mode" reply that works without linking, or say so on the end card.

## 8. Ten specific edits

README.md
1. Replace line 9 placeholders with real links (video, blog, repo) and add a one-line "Judge path: Try the demo, Volunteer, Claim, Shelter, lower need, watch the redirect" with exact button names from the app.
2. Move the race-test output and the sentence "AWS fits here: DynamoDB conditional transaction" into the first 10 lines, above "In 20 seconds"; keep the other 13 services in the table.
3. Replace the Screens table `[TO ADD]` with 4 real images, and add `docs/architecture.svg`; delete "Screens" if images are not ready.
4. Resolve or delete every `[TO VERIFY]` (counted about 12): exact button labels, linking steps, log content, local-run commands, NDMA/Open-Meteo terms, Lambda limit, spend.
5. Add a short "Process and history" paragraph: planned 17-18 Dec, built 18-19 Dec, committed in milestones, AI tools used, what the author decided. Also name the video tool and narration source in "AI tools used".

docs/SUBMISSION.md
6. Add the exact form field limits after checking the form, and put "Race on AWS: 50 attempts, 10 won, stock 0" as the first sentence of the writeup; remove "I reviewed the code by running tests" phrasing if it reads defensive and replace with a concrete decision list (3 items).
7. Add to the checklist: "no console errors on first load", "token cards print in A4", "verify Builder Center profile photo and bio", and "open repo and video in a signed-out window" as hard gates; mark the checklist item for docs/DEPLOYED.md as "confirm untracked".

docs/VIDEO_SCRIPT.md
8. Cut to 7 beats: merge shots 2 and 3, merge 8 into the end; keep race (shot 4), AWS architecture with a real console cut-in, and redirect. Give shot 7 only 4 service names spoken; put the full list as on-screen text.
9. Add burned-in English captions for every spoken line, minimum text size 36 px at 1080p, and put the live URL chip in the bottom corner for the whole video (judges may only open the link once).
10. Add a 3-second "second night" beat (Beacon lesson) only if time allows, otherwise skip; add on the end card "Open it on your phone: try the demo, no sign-in" and make sure the Telegram bot works without linking or remove the bot URL from the end card.
