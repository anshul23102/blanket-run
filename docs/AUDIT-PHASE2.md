# Audit phase 2: submission readiness (read-only, Sun 20 Dec 2026)

Scope: code and docs checked against the official rules and the "Blanket Run" idea. Nothing was edited, committed, deployed or called on AWS. One public GET of the live Amplify page and of the t.me link was made. `npx vitest run` was run locally: **81 files passed, 1 skipped; 1,227 tests passed, 1 skipped** (matches README and SUBMISSION).

## Verdict

The product and the core claim are sound and well tested. The risks are all on the submission side: **a 150-file uncommitted working tree, a live site that is not the new build, no architecture diagram or screenshots, a Telegram bot that is probably not live, placeholders for the video, repo and blog links, and a video script whose AWS evidence is thin and sits first in the cut list.**

---

## 1. The idea's "hard part": verified in code and tests

**Double claim (two volunteers, one bundle): handled by the database.**
- `api/src/repo.ts:322-396` `claim()` sends one `TransactWriteCommand` with five items. Item 0 (lines 337-343) decrements point stock under `available.#item >= :q`. Item 1 (lines 345-351) decrements the need's `remaining` under `#status = :open AND remaining.#item >= :q`. Item 2 (line 354) puts the claim under `attribute_not_exists(PK)`. Item 4 is the per-volunteer cap, inside the same transaction. Either all five apply or none do.
- Retries are idempotent: `ClientRequestToken = claimId` (line 374) plus the claim-item guard. Contention is retried within a time budget and ends in a retryable error, not a false "no stock" (lines 367-396).
- Test: `api/test/race.test.ts:4-21` runs 50 parallel claims on 10 blankets. It expects 10 won, stock 0, need remaining 90, and every refusal reason `stock`. Passes locally on DynamoDB Local. `scripts/race-aws.ts` runs the same against the deployed table and cleans up after itself. I could not run it (AWS calls were off limits), so the quoted line `50 attempts, 10 won, stock 0, ... 2972 ms` in `docs/VIDEO_SCRIPT.md` is unverified by me.

**Shelter's need changes mid-route: handled, with a caveat.**
- `api/src/repo.ts:565-624` `reduceNeed()`: optimistic-locked (`version = :v`). It recomputes what is en route, detaches the newest claims that no longer fit, and writes the need, the `detached` flags and an audit event in one transaction. `upsertNeed` (lines 205-224) calls it, and so does close-need.
- `api/src/fanout.ts:1-22`: the DynamoDB Stream turns each detached claim into one `redirect` message to that volunteer, with the next-best need, once only (`redirectedAt` mark). A held claim keeps `held`, so `expire` still returns its stock.
- Tests: `api/test/repo.test.ts:121-128` (2 claims, need cut to 12, newest redirected first), `:161` (need closed to 0), `:175` (an expiring redirected claim does not refund the reduced need); `api/test/fanout.test.ts:65-100` (exactly one redirect, to the right volunteer, not repeated on stream redelivery).
- Caveat that is already documented, keep it that way: a redirected volunteer who has already picked up carries the units; the hold ends by itself on the server. "Hand back" only hides the run on that phone (VIDEO_SCRIPT "Do not say").

**Idea checklist** (collection points' stock, shelters' asks, claimed pickups): stock/need/claim records and views exist (Stock, Needs, Runs routes in `web/src/routes/`). Fits the idea exactly. Suggested stack (Amplify, Lambda, DynamoDB) is used.

---

## 2. Official-rule compliance table

| Requirement | Status |
|---|---|
| New since clock started; history inside event dates | OK. First commit 18 Dec 2026 15:45 IST, latest 20 Dec. See hygiene note: the README says "a handful of large commits", which is true but the newest work is not committed yet. |
| Public repo | OWNER. Not done. |
| Video up to 3:00 on YouTube, signed-out | OWNER. No video yet (`VIDEO_URL` placeholder). |
| Writeup: problem, build, where AWS fits | Drafted in `docs/SUBMISSION.md:5-15`. OK once placeholders go. |
| AI coding tools listed | OK: README "AI tools used" (line ~292) and SUBMISSION. Mentions Claude Code (Opus 5.5, Sonnet 5.5). |
| Credit third-party work with licences | Mostly. **Gap: fonts missing** (see MUST 6). |
| Video must show AWS in use | Weak. See MUST 4. |
| AWS mandatory to win | OK: one CDK stack, DynamoDB/Lambda/API Gateway/Cognito/AppSync/EventBridge/Bedrock/Polly/S3/Amplify. |
| Student verification (Builder Center) | OWNER. Cannot verify. |

---

## 3. Prioritised findings

### MUST before midnight (code/docs the assistant can do, after the owner approves)

1. **Commit the working tree.** `git status` shows 150 entries: about 24 modified docs/code files, 5 deleted Hind font files, and roughly 90 untracked files that the redesign needs (`web/src/routes/Dashboard.tsx`, `Needs.tsx`, `Runs.tsx`, `Stock.tsx`, `MapPage.tsx`, `Districts.tsx`, `Directory.tsx`, `Reports.tsx`, `web/src/components/{dashboard,directory,districts,map,needs,reports,runs,shell,stock}/`, `web/src/data/`, new Plex/Noto fonts, `data/directory.json`, `data/districts.json`, `data/dusib-structure.json`, `scripts/fetch-dusib.ts`). The last commit (`c5de8fb`) does not contain the app the README and video describe; a public repo from it would be missing most of the pages. Fix: stage explicitly (not blindly `git add -A`; see items 2 and 3), commit, run `git ls-files | wc -l`, then re-run `npx vitest run` from a fresh clone of the public repo to prove it builds (check `web/src/data/` is included).
2. **Ignore tool caches before the first `git add`.** Untracked `web/src/.impeccable/config.json` contains absolute local paths (`<local-path>`) and is not ignored (the root `.impeccable/` and `web/.impeccable/{mocks,questions,review,hook.cache.json}` are ignored; `web/src/.impeccable/` is not). Fix: add `.impeccable/` (any depth) to `.gitignore`. Tracked already: `web/.impeccable/surfaces/web.md` and `.claude/launch.json`; harmless, but consider `git rm --cached` for `.impeccable` to keep the repo tidy.
3. **Decide on drafts.** Untracked `data/directory.draft.json` and `data/districts.draft.json` look like working files; commit only the non-draft versions the app imports (check with `grep -r "draft" web/src scripts`). Also review `web/test-results/`, ignored, fine.
4. **Make AWS visible in the video, and stop it being the first cut.** Evidence in `docs/VIDEO_SCRIPT.md`: Shot 2 (terminal race output plus one 2 s DynamoDB console cut, about 22 s) and Shot 8 (2 s console cut-in over `docs/architecture.svg`, which **does not exist**). The "Timing guard" paragraph lists "the console cut-in" as the first thing to cut. Rules say judges score only the video and naming AWS is not enough. Fix: (a) promote the console shots to "never cut"; (b) show at least 3 real console views for 3-4 s each: DynamoDB item explorer on the table (stock 0), the CloudWatch log or the Lambda function for a claim, the Amplify app or the CDK stack's resource list; (c) create `docs/architecture.svg` (or build the diagram as a video card) because Shot 8 depends on it. The Amplify live link in the end card also counts only if the deployed site is current (item 5). Account id must be blurred.
5. **The live site is the old build.** The public page at `https://main.d380llrm3jsq1m.amplifyapp.com` serves `assets/index-9PXJMKEM.js`; the local `web/dist/index.html` references `index-CqMp8YY5.js` (built 20 Dec 06:02). The hashes differ, so the redesigned pages are very likely not live. README, writeup and video all point judges at that URL. Fix (owner, needs approval): redeploy to Amplify, then open it signed-out on a phone, tap Try the demo, and confirm Dashboard, Needs, Runs, Stock, Map, Directory exist. If you cannot redeploy, say in the form that judges should use the repo plus video, and record from the dev server (the script already allows this).
6. **Credits gap: fonts, Leaflet marker assets, DUSIB/OSM data.** `README.md` "Data credits and licences" (lines ~279-290) covers DUSIB, IMD, SACHET, Open-Meteo, OSM tiles and Leaflet but **not the fonts**. The app ships IBM Plex Sans/Mono and Noto Sans Devanagari (SIL OFL 1.1; licence texts are present in `web/public/fonts/OFL-*.txt`, two of them untracked). Add a "Fonts" row, and a line on the OSM-derived data (hospital/police list, district boundaries; ODbL attribution, `scripts/fetch-osm.ts`). Also add npm dependency credit in one line ("see `package-lock.json`; all permissive licences"), and say the Hind font files were removed. Check the OSM attribution is visible on the map (`web/src/components/map/MapCanvas.tsx:75` has it; good) and on the district/hospital pages that use derived OSM data.
7. **Placeholders still in the docs (each must be replaced or deleted):**
   - `README.md:8` `[OWNER: confirm it answers, or delete this line]` (Telegram bot)
   - `README.md:9` `VIDEO_URL`, `BLOG_URL`, `REPO_URL`
   - `README.md:11` the "OWNER-ONLY items ... Delete this line" marker
   - `README.md:116` `SCREENSHOTS_AND_DIAGRAM_TO_BE_ADDED_BY_OWNER` (and `docs/screens/*.png`, `docs/architecture.svg` do not exist)
   - `README.md:232` `[OWNER: confirm live]`
   - `README.md:306` `git clone REPO_URL`
   - `docs/BLOG.md:14` (HTML comment telling the owner to replace placeholders), `:23` (Telegram sentence with an OWNER note), `:118` `SPEND_TO_BE_ADDED_BY_OWNER_FROM_COST_EXPLORER`, `:127` narration source, `:129` `VIDEO_URL`, `REPO_URL`
   - `docs/SUBMISSION.md:5-15` `[OWNER: add "The Telegram bot is live" ...]`, `:21-23` `[REPO_URL] [VIDEO_URL] [BLOG_URL]`
   - `docs/VIDEO_SCRIPT.md` has "Owner to confirm" narration source and checkboxes (those are checklists, fine to leave).
   After editing run `grep -rnE "OWNER|_URL|TO_BE_ADDED|TO_BE_CONFIRMED" README.md docs/BLOG.md docs/SUBMISSION.md` until empty (SUBMISSION's checklist section may stay if the file is not meant for judges; better to keep it out of the public repo or move to a private note).
8. **Telegram bot is a false-claim risk.** `docs/DEPLOYED.md` (local-only) says SSM `telegram-token` was `not-set-yet` and the webhook was never set. `https://t.me/BlanketRunDelhi_bot` returns HTTP 200 (t.me answers for any username), which proves nothing. The README, writeup ("Caretakers ... message a Telegram bot ... 93.2% of 44 live test messages correct") and video Shot 6 all present it as working. Fix (owner): either set the token and webhook per `docs/TELEGRAM-DEMO.md` and send `30 kambal chahiye, 8 bachche hain`, or remove the bot link and Shot 6 and reword "Real code, deployed as a Lambda ... answers only once..." to "code and tests only; not connected in this submission". The 93.2% figure is from the live Nova Lite test and the extraction path does exist in `intake/`; that part is credible and does not depend on Telegram.
9. **Unverifiable spoken numbers in Shot 1.** The script says "three hundred blankets, forty volunteers on WhatsApp, and twelve shelters calling". They are persona figures, not on its own "verified list". Prefix with "Imagine" or cut.
10. **Blog title versus own rule.** `docs/BLOG.md` title says "Delhi's coldest night"; `VIDEO_SCRIPT` "Do not say" says "coldest of the month". Retitle to "...on a cold Delhi night".

### SHOULD

11. **Reduce what judges have to read.** README is 340 lines with 38 KB; the criteria are scored from the video and writeup. Put problem, 3-line "what it does", architecture and Try-it-in-2-minutes in the first 60 lines; push audits (A11Y, HINDI-REVIEW, LOADTEST, E2E-REPORT, REAL-WORLD-LAUNCH 467 lines, DESIGN-V3) behind a docs index. Some docs are internal ("owner checklist" in SUBMISSION, "Do not say" in VIDEO_SCRIPT, HINDI-REVIEW) and read oddly in a public repo; consider not committing the "Owner checklist" section.
12. **Writeup length.** `docs/SUBMISSION.md` is about 330 words, over its own "about 250" target, and the writeup is dense with test counts and caveats. Lead with problem, then build, then AWS; move the 1,227/92 counts to the README.
13. **Dated claims to re-check on the day:** `README`/`SUBMISSION` "92 browser checks pass (38 skipped)" comes from `web/e2e/results.json`, which is ignored and pre-redesign docs (`E2E-REPORT.md`, `A11Y-AUDIT.md`); SUBMISSION admits the new pages were not re-audited. Re-run `npx playwright test` once if time allows, or soften to "last run on 19-20 Dec".
14. **Process wording.** README line ~334: "planned 17-18 Dec, built 18-19 Dec" while commits run to 20 Dec; make it "17-20 Dec". The event rule is about the project being new; saying planned on the 17th is fine.
15. **Video timing.** Script is 2:54 with a 2:55 export cap; there is almost no slack for a 3:00 hard limit after YouTube processing. Cut Shot 7 (paper kit, 12 s) or Shot 5 (20 s) first, not the console shots, and aim for 2:40.
16. **Hindi review.** Copy has not been read by a native speaker (disclosed). Keep the disclosure; do not claim otherwise.

### NICE

17. Screenshots in README (Dashboard, Needs, Runs redirect card, Map) and a short GIF of the claim race.
18. Add a `THIRD-PARTY.md` listing fonts, Leaflet, OSM, DUSIB data terms ("no explicit licence found" is honest; keep).
19. Remove `.DS_Store` (ignored already). `docs/superpowers/` is tracked, check it holds no private notes before going public.
20. Re-run `npx vitest run` after the final commit, from a clean clone, and put the number in the README only if it changed.

---

## 4. Repo hygiene for going public

- **Secrets scan** (working tree excluding `node_modules`, `.git`, `dist`, `cdk.out`, and DEPLOYED.md): no AWS keys (`AKIA/ASIA`), no private keys, no Telegram token, no GitHub token, no account id `687381295850`. **Git history** (`git log --all -p`): no account id, no keys, no tokens. Only hit: `docs/...` spec path `<local-path>` in the history (two commits), a local path with the macOS username, low risk but publicly visible; leave or squash if you care.
- **Local paths in files that would be committed:** untracked `web/src/.impeccable/config.json` (fix with item 2). The ignored `.impeccable/` and `web/.impeccable/hook.cache.json` are fine.
- **Public identifiers that are fine to publish:** the Amplify app id and URL (`d380llrm3jsq1m`) are in README and are public by design.
- **`.gitignore` OK:** it covers `node_modules`, `dist`, `cdk.out`, `.env*`, `dynamodb-local/`, `docs/DEPLOYED.md`, `web/e2e/results.json`, `test-results/`. `git ls-files` shows neither `docs/DEPLOYED.md` nor `web/e2e/results.json` tracked, and `git status --ignored` lists both as ignored. Good. `docs/DEPLOYED.md` holds the account id, API URL, Cognito pool and client ids, bucket names and the Telegram Lambda URL; it must stay untracked. Note other docs reference it by name only.
- **LICENSE:** MIT, "Copyright (c) 2026 Anshul Jain". Fine. README states MIT.
- **CI:** `.github/workflows/ci.yml` exists; I cannot confirm it is green (it has never run on GitHub because the repo is not public/pushed). The workflow needs DynamoDB Local (Java) like the tests: check it installs it.
- **Authorship:** one author `Anshul Jain <anshul23102@iiitd.ac.in>` in all commits (a real email is in public history; owner decision).

---

## 5. Scope and product fit (what judges may mark down)

- **On theme:** winter relief logistics, blankets, shelters, volunteers, cold-wave ranking; matches the idea's "hard part" exactly. Strong.
- **Scope creep risk:** the build has Dashboard, Needs, Runs, Stock, Map, Districts and shelters, Directory (48 helplines/orgs), Reports (print kit, token card, slip, poster, recorded-night replay), Help, Telegram bot, Polly voice, alerts bell, notifications, bilingual policy. The criteria say one feature that runs beats five that almost do. Directory, Districts, print kit and Telegram are adjacent to the claim/needs story; the video should spend 70% of its time on stock, needs, claim and redirect, and treat the rest as "also". Not code to delete now; it is a framing issue.
- **Execution risks a judge can see:** (a) old live build (item 5); (b) Telegram not live (item 8); (c) the README's long list of "not done / not measured / unverified" is honest but hands the judge reasons to discount; keep it, but shorter and at the end.
- **Honesty is a strength:** simulated needs are labelled, no "saves lives", no piloted claim, Hindi unreviewed disclosed. Do not weaken that on the last night.
- **Drift check:** nothing in the product contradicts the problem statement. Alert delivery to a closed app is correctly stated as not available. The alarm forwarder is written, not deployed; keep it out of the video as the script says.

---

## 6. Owner-only actions (the assistant cannot do these)

1. Make the repo public on GitHub, push, confirm the README renders signed-out and CI is green.
2. Redeploy Amplify (and optionally `cdk deploy`) so the live site and intake Lambda match the code; check the live page signed-out on a phone.
3. Set the Telegram token and webhook, or remove the bot from all docs and the video.
4. Record, edit, caption and upload the video (YouTube public or unlisted, under 3:00, opens signed-out); state the narration source.
5. Capture DynamoDB/Lambda/CloudWatch console shots with the account id blurred; create the architecture diagram.
6. Publish the Builder Center post; read the Cost Explorer spend; complete AWS Builder Center student verification (graduation year check).
7. Fill the submission form before midnight IST tonight; screenshot the confirmation.
8. Optional: native Hindi read, test calls to the 102/1099 and DUSIB numbers (do not claim them verified).

## 7. What I could not verify

- Whether the live Amplify site is the new build beyond the differing JS bundle hash (no signed-in or browser test of its pages).
- Whether the Telegram bot answers (needs a Telegram client and the owner's token).
- The deployed AWS race result line, CloudWatch/alarms, Lambda quotas, Budget status, Cost Explorer spend (AWS calls prohibited).
- The Playwright counts (92 passed / 38 skipped): I read the claim, did not re-run the browser suite.
- Whether GitHub CI is green, and whether the repo builds from a clean clone (the untracked files make the current commit incomplete).
- Official form field limits, and whether a "design freeze 10:00 AM IST" in SUBMISSION is an official rule; it was not among the facts supplied to me.
- Student verification status on AWS Builder Center.
