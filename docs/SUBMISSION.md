# WeMakeDevs submission form: Blanket Run (TeamBreezy)

## Short writeup (paste into the form; about 240 words)

**Problem.** On Delhi's coldest nights, donated blankets pile up in one place while a shelter across the city runs out. Delhi has about 7,092 shelter beds (DUSIB) and an NGO-estimated 3 lakh homeless people. A blanket costs ₹100-300, so money isn't the bottleneck. Logistics is: nobody knows which shelter is out tonight, and volunteers duplicate runs.

**What I built.** Blanket Run, a supply layer for NGO coordinators, volunteers and shelter caretakers. Needs are ranked by a documented formula: IMD and NDMA cold-wave level, unmet count, and women/children, elderly and wet-night flags. Volunteers claim runs the database won't let two people take: on the deployed AWS table, 50 simultaneous claims against 10 blankets gave exactly 10 winners and stock 0. If a shelter's need is met mid-route, the volunteer is redirected. Caretakers can type a Hindi or Hinglish message to a Telegram bot; Bedrock only reads it, code checks every count (93.2% of 44 live test messages correct, 0 invented counts). People with no phone get a printed token card. Counts only: no names or faces. 592 tests pass. Includes a replay of 15 Jan 2026 on real DUSIB shelters; needs are simulated and labelled.

**Where AWS fits.** One CDK stack in Sydney (ap-southeast-2): DynamoDB transactions and Streams, Lambda, API Gateway with Cognito, AppSync Events, EventBridge Scheduler, Bedrock Nova Lite (us-east-1), Polly, S3, Amplify, CloudWatch, SQS.

**AI tools used.** Claude Code (Opus 5.5, Sonnet 5.5), from my own plan; I reviewed the code by running tests and live checks. In the product, code decides priority.

---

## Links to paste

- Live app (no sign-in, tap "Try the demo"): https://main.d380llrm3jsq1m.amplifyapp.com
- Telegram bot: https://t.me/BlanketRunDelhi_bot
- Repo: `[REPO_URL]`
- Video: `[VIDEO_URL]`
- Builder Center post: `[BLOG_URL]`

---

## Pre-submission checklist

**Repo**
- [ ] Repo is **public**; the README renders in a signed-out window.
- [ ] Commit history is within **17-20 Dec 2026**.
- [ ] No secrets in the repo or history: no `.env`, no Telegram token, no AWS keys. **`docs/DEPLOYED.md` contains the AWS account number, API URL, Cognito ids and bucket names: do not commit it** (add to `.gitignore` or delete it).
- [ ] `dynamodb-local/` and `node_modules/` are not committed.
- [ ] README placeholders replaced: `[VIDEO_URL]`, `[BLOG_URL]`, `[REPO_URL]`, screenshots, `docs/architecture.svg`, and every `[TO VERIFY]` confirmed or removed.
- [ ] `docs/research/` is in the repo (the README links to it).
- [x] CI workflow added (`.github/workflows/ci.yml`); confirm the latest run is green on GitHub before submitting.
- [x] MIT `LICENSE` file added.

**Live app and bot**
- [ ] The live link opens on a phone with mobile data, signed out, and "Try the demo" works.
- [ ] Every simulated piece is labelled in the app.
- [ ] The Telegram bot answers `30 kambal chahiye, 8 bachche hain` with a confirm card.
- [ ] AWS Budget alarm status checked (budget email was unset at deploy). Organizations, Control Tower and IAM Identity Center are **not** enabled.

**Video**
- [ ] On YouTube unlisted or public, opens signed out and on a phone, **under 3:00** after processing.
- [ ] AWS is shown: the architecture beat plus a console cut-in, with the account id blurred.
- [ ] Race test shown on AWS, using the real output line.
- [ ] Hindi lines have English captions burned in; `.srt` uploaded.
- [ ] Nothing from the "Do not say" list in `docs/VIDEO_SCRIPT.md` is said (no Mumbai, no voice-in, no redirect time).
- [ ] No real homeless people's faces or voices. Narration/music credited.

**Blog and student status**
- [ ] Builder Center post published from `docs/BLOG.md`, every `[TO VERIFY]` resolved, linked from the README.
- [ ] **Builder Center student verification** completed, with graduation year (May 2027) correct, for the fast-track.

**Form**
- [ ] Writeup above pasted (under 250 words) with repo, video and live links.
- [ ] Submitted before **Sun 20 Dec 2026, midnight IST**. Screenshot the confirmation.
