# WeMakeDevs submission form: Blanket Run

## Short writeup (paste into the form; about 230 words)

**Problem.** On Delhi's coldest nights, donated blankets pile up in one place while a shelter across the city runs out. Delhi has about 7,092 shelter beds (DUSIB) and an NGO-estimated 3 lakh homeless people. A blanket costs ₹100–300, so money isn't the bottleneck. Logistics is: nobody knows which shelter is out tonight, and volunteers duplicate runs.

**What I built.** Blanket Run, a supply layer for NGO coordinators, volunteers and shelter caretakers. Needs are ranked by a documented formula: IMD cold-wave level, unmet count, and women/children, elderly and wet-night flags. Volunteers claim runs that the database won't let two people take: 50 simultaneous claims against 10 blankets, exactly 10 win. If a shelter's need is met mid-route, the volunteer is redirected. Caretakers can send a Hindi voice note on Telegram. People with no phone get a printed token card. We store counts only, never names or faces. Includes a replay of 15 Jan 2026 (2.9°C) on the real DUSIB shelter list.

**Where AWS fits.** One CDK stack in Mumbai: DynamoDB transactions and Streams, Lambda, API Gateway with Cognito, AppSync Events for live updates, EventBridge Scheduler for claim expiry and cold checks, Transcribe (Hindi), Bedrock Nova (reads messages only; code validates), Polly, S3, Amplify, CloudWatch, SQS dead-letter queue.

**AI tools used.** Claude Code as the coding agent, from my own plan. In the product, Bedrock only reads messages; code decides priority.

---

## Links to paste

- Repo: `[REPO_URL]`
- Video: `[VIDEO_URL]`
- Live app: `[LIVE_URL]`
- Builder Center post: `[BLOG_URL]`

---

## Pre-submission checklist

**Repo**
- [ ] Repo is **public**. Open it in a signed-out (private) browser window and check the README renders.
- [ ] Commit history falls within **17–20 Dec 2026** (`git log --reverse --format='%ad %s' | head` and `| tail`). No code copied from older projects.
- [ ] No secrets in the repo or its history: no `.env`, no Telegram token, no AWS keys (`git log -p | grep -iE 'secret|token|AKIA'`).
- [ ] `dynamodb-local/` and `node_modules/` are not committed.
- [ ] README placeholders replaced: `[LIVE_URL]`, `[VIDEO_URL]`, `[BLOG_URL]`, `[REPO_URL]`, the race-test output, screenshots, and every `[TO VERIFY]` either confirmed or removed.
- [ ] `research/` is copied into the repo or the README links to it, so the `../research/` links work on GitHub.
- [ ] CI is green on the last commit (race test included).
- [ ] A `LICENSE` file is added.

**Live app**
- [ ] The live link opens on a phone with mobile data, signed out, and demo mode works without login.
- [ ] Every simulated piece is labelled "Simulated" / "Demo" in the app.
- [ ] AWS Budget alarm is set. Organizations, Control Tower and IAM Identity Center are **not** enabled.

**Video**
- [ ] Uploaded to YouTube as **unlisted or public** (whatever the form asks), not private.
- [ ] Opened in a **signed-out browser** and on a phone: it plays.
- [ ] Length is **under 3:00** as shown by YouTube after processing (target 2:50).
- [ ] **AWS is shown in the video:** the architecture beat plus at least one console cut-in, with the account ID blurred.
- [ ] Hindi audio has English captions burned in; the `.srt` is uploaded to YouTube.
- [ ] Nothing from the "Do not say" list in `docs/VIDEO_SCRIPT.md` is said. Every spoken number is sourced or measured.
- [ ] No real homeless people's faces or voices. The voice note is labelled "recorded for the demo".
- [ ] TTS narration (if used) and music are credited in the description.

**Blog and student status**
- [ ] Builder Center post published from `docs/BLOG.md`, all `[measured]` filled, linked from the README.
- [ ] **Builder Center student verification** completed, and registration details (graduation year 2027 or 2028) are correct, for the fast-track.

**Form**
- [ ] Writeup above pasted (≤ 250 words), with repo, video and live links.
- [ ] Submitted before **Sun 20 Dec 2026, midnight IST**. Screenshot the confirmation.
