# WeMakeDevs submission form: Blanket Run (TeamBreezy)

## Short writeup (paste into the form; about 250 words; the form's field limits are unknown until you sign in)

**Problem.** On Delhi's cold nights, donated blankets pile up in one place while a shelter across the city runs out. A blanket costs ₹100-300, so money isn't the bottleneck. Knowing which shelter is out tonight is, and volunteers duplicate runs.

**What I built.** Blanket Run, a supply layer for NGO coordinators, volunteers and shelter caretakers. Code, not AI, ranks open requests by cold-wave level, what is missing, and women, children, elderly and wet-night flags. A volunteer claims a run that the database will not let two people take; if the need is met mid-route, their phone redirects them to the next shelter. Caretakers tap counts, read them back and confirm. A Telegram intake handler reads Hindi and Hinglish: Bedrock only reads, code checks every count (93.2% of 44 live test messages right, no invented counts). It is built and tested, but the live bot needs its token and webhook set, so I do not claim it answers. Counts only, no names. Shelters are real DUSIB records; needs and volunteers in the demo are simulated and labelled. Not piloted.

**Where AWS fits.** One CDK stack in Sydney. The claim is one DynamoDB transaction with conditions: on the deployed table, 50 volunteers claimed 10 blankets at once, exactly 10 won, stock ended at 0. Also Lambda, API Gateway, Cognito, DynamoDB Streams, AppSync Events, EventBridge Scheduler, Polly, S3 and Amplify Hosting, with Bedrock Nova Lite in us-east-1.

**AI tools used.** Claude Code (Opus 5.5, Sonnet 5.5) wrote most of the code and tests from my plan; I checked it with tests and live checks. In the product, code decides priority; Bedrock only reads messages.

Test counts, the Directory, Districts and Map pages, the language policy and other detail are in the README, not the form.

---

## Links to paste

- Live app (no sign-in, tap "Try the demo"): https://main.d380llrm3jsq1m.amplifyapp.com
- Telegram bot: https://t.me/BlanketRunDelhi_bot (**not answering today**; paste only after the owner checklist item below is done and the bot answers)
- Repo: `https://github.com/anshul23102/blanket-run` (must be public before you submit)
- Video: `[VIDEO_URL]`
- Builder Center post: `[BLOG_URL]`

---

## Owner checklist (the one list; everything here only the owner can do)

Official deadline: submission closes Sun 20 Dec, midnight IST (wemakedevs.org/aws/winter; the site names no other deadline). A 10:00 AM IST design freeze was a self-set target for matching the video to the app, not an official rule. Owner items below are still to do.

**1. Deploy what is written but not live (owner runs these; each needs your approval)**
- [ ] **Redeploy the web app to Amplify** (build with the `VITE_*` values in `docs/DEPLOYED.md`). The deployed site may still be the earlier build: open it and check the new pages are there (Dashboard, Needs, Runs, Stock, Map, Districts and shelters, Directory, Reports), plus the bell and the Dashboard's "What to do first" list.
- [ ] **Redeploy the stack** (`cd infra && npx cdk deploy`) so the intake Lambda has the Telegram demo reply for unlinked chats, and so the alarm forwarder exists. The forwarder is **written in CDK, not deployed**.
- [ ] **Operator alarms:** create `/blanket-run/operator-bot-token` and `/blanket-run/operator-chat-id` in SSM (`docs/ADMIN-ONBOARDING.md`, section 4), redeploy, then raise a test alarm by hand. Until then, say nothing in the video or form about alarms reaching a phone. Optionally set `budgetEmail` (an email for the $20 budget).
- [ ] **Telegram bot (owner checklist: set the token and webhook; the handler and demo reply are built and tested, the live bot is not claimed; blocker for the bot link and the live variant of video Shot 6):** `docs/DEPLOYED.md` says the SSM `telegram-token` was `not-set-yet` and the webhook was not set. Follow "If the bot is not live yet" in `docs/TELEGRAM-DEMO.md` (BotFather token, `put-parameter`, refresh the Lambda, `setWebhook`, `getWebhookInfo`). Confirm it answers `30 kambal chahiye, 8 bachche hain` with a demo card ("nothing saved") from an unlinked chat, and with a confirm card from a linked one. If it does not answer, remove the bot from the README, video end card and this form. Never paste the token or secret in chat or the video.

**2. Things only you can fill or decide**
- [ ] Replace placeholders: `VIDEO_URL`, `BLOG_URL`, `REPO_URL` (README top and "Run it locally"), `SCREENSHOTS_AND_DIAGRAM_TO_BE_ADDED_BY_OWNER` (`docs/screens/*.png` and `docs/screens/*.png` do not exist yet; `docs/architecture.svg` now exists as a first version drawn from `infra/`, check it against what you deployed), `SPEND_TO_BE_ADDED_BY_OWNER_FROM_COST_EXPLORER` and `NARRATION_SOURCE_TO_BE_CONFIRMED_BY_OWNER` in the blog, and the `[OWNER: ...]` marks in the README and writeup. Search to confirm none remain.
- [ ] Narration: record your own voice or name the text-to-speech tool; say which in the YouTube description, README and blog.
- [ ] Spend: read the Cost Explorer figure and put it in the blog.
- [ ] Screenshots: Dashboard, Needs, a volunteer redirect card, Map, Directory, the bell open, the poster and slip, plus the architecture diagram.
- [ ] **Hindi review:** have a native Hindi reader check `docs/HINDI-REVIEW.md` (including its section for the redesigned pages: district and hotspot names, phone scripts, Runs, Stock, Needs, Map, Directory) and the printed token card, poster and slip. The copy has not been read by a native speaker.
- [ ] **102 vs 1099 test call:** two official Delhi pages disagree about the ambulance number. The app shows 102. Phone both in daytime and decide; do not show 1099 until tested.
- [ ] **DUSIB landlines** in the Directory and Help are unverified. Phone one or two in daytime or leave the "unverified" tags as they are. Also test 14461 once.
- [ ] Optional: on a real iPhone, add the app to the Home Screen, turn on notifications, and see whether an alert shows while the app is in the background. The tests do not cover this, and nothing arrives when the app is closed.
- [ ] Optional: a real screen-reader pass (VoiceOver or TalkBack). The accessibility audit used Chrome's accessibility tree only, and it was run before the redesign: the new pages have not been re-audited.
- [ ] Lambda concurrency quota: check whether the increase was granted (the docs say "assumed still 10").
- [ ] **Builder Center student verification**, with graduation year (May 2027) correct, for the fast-track.

**3. Repo**
- [ ] Repo is **public**; the README renders in a signed-out window. Commit history is within **17-20 Dec 2026**.
- [ ] No secrets in the repo or history: no `.env`, no Telegram token, no AWS keys. **`docs/DEPLOYED.md` contains the AWS account number, API URL, Cognito ids and bucket names: do not commit it** (gitignore it or delete it; `git ls-files docs/DEPLOYED.md` should print nothing).
- [ ] `dynamodb-local/`, `node_modules/` and `web/dist` are not committed. `docs/research/` is in the repo.
- [ ] Run `npx vitest run` once more and put the real counts in the README if they differ from 1,274 passed, 1 skipped (90 files; 20 Dec 2026). The last full end-to-end run was 92 passed, 38 skipped, 0 failed (`docs/E2E-REPORT.md`).
- [ ] CI workflow (`.github/workflows/ci.yml`) added; confirm the latest run is green on GitHub. MIT `LICENSE` added.

**4. Live app**
- [ ] The live link opens on a phone with mobile data, signed out, and "Try the demo" works. Zero console errors on first load (the end-to-end run saw none; check the live site too).
- [ ] Every simulated piece is labelled in the app. A first-time visitor can follow "Try it in 2 minutes" with the exact button names (Try the demo, Take this run, Picked up, Yes, send).
- [ ] AWS Budget alarm status checked (budget email was unset at deploy). Organizations, Control Tower and IAM Identity Center are **not** enabled.

**5. Video** (`docs/VIDEO_SCRIPT.md`)
- [ ] On YouTube unlisted or public, opens signed out and on a phone, **under 3:00** after processing.
- [ ] AWS is shown: the architecture diagram plus four console shots (DynamoDB item, Lambda and API Gateway, Amplify deploy, Bedrock model access), 4-5 s each, **never cut**, account id blurred.
- [ ] Race test shown on AWS, using the real output line.
- [ ] Hindi lines have English captions burned in; `.srt` uploaded.
- [ ] Nothing from the "Do not say" list is said. No real homeless people's faces or voices. Narration and music credited.

**6. Blog and form**
- [ ] Builder Center post published from `docs/BLOG.md`, linked from the README.
- [ ] Writeup above pasted (about 250 words; check the form limit) with repo, video and live links. Submit before **Sun 20 Dec 2026, midnight IST**; screenshot the confirmation.
