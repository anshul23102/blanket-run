# Blanket Run Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A live, Hindi-first relief logistics system that moves blankets from collection points to Delhi shelters on the coldest nights, with database-enforced claims, mid-route redirects and Telegram/voice intake.

**Architecture:** A TypeScript monorepo (npm workspaces).
- **Domain logic:** a pure `core` package (ranking, cold-night rules, item types).
- **Storage:** an `api` package that wraps DynamoDB single-table storage and the HTTP Lambda handlers.
- **Messages:** an `intake` package for Telegram, Transcribe, Bedrock and Polly.
- **Front end:** a `web` React app, installable and offline-capable.
- **Infrastructure:** an `infra` CDK app.

Everything runs locally against DynamoDB Local before any AWS deploy.

**Tech Stack:**
- Node 22+, TypeScript 5, Vitest
- AWS SDK v3, Powertools for AWS Lambda (TypeScript)
- React 19 + Vite + vite-plugin-pwa, Leaflet
- AWS CDK v2
- DynamoDB Local (Java jar)

**Spec:** `/Users/aj.ts1758/Downloads/winter-hacks/DESIGN.md` (research in `../research/`)

## Global Constraints
- Repo root: `/Users/aj.ts1758/Downloads/winter-hacks/blanket-run`. Fresh git history starting 18 Dec 2026; no code copied from older projects.
- Store counts only: never names, phone numbers, photos, Aadhaar or locations of homeless people. Shelter caretaker phone numbers from the DUSIB data are never imported.
- Code decides priority and claims. The LLM only extracts structured data from messages and phrases replies. Any number in an LLM reply must match the source data, otherwise the templated text is sent.
- Hindi first, English second. Every user-facing string lives in `web/src/i18n/{hi,en}.json` or `intake/src/i18n.ts`.
- AWS region `ap-south-1`. Bedrock region from the env var `BEDROCK_REGION` (default `us-east-1`), model id from `BEDROCK_MODEL_ID` (default `amazon.nova-lite-v1:0`), plain model id only, no inference profiles.
- Never enable Organizations, Control Tower or IAM Identity Center.
- Every simulated piece is labelled "Simulated" in the UI and listed in the README.
- Item types (exact): `blanket`, `ground_sheet`, `jacket_adult`, `jacket_child`, `socks`, `cap`.
- Hand-off numbers shown in the app: DUSIB 14461, control room 011-23378789, emergency 112.
- Claim hold: 45 minutes.

## Review Focus
1. Two claims for the last unit, arriving in the same millisecond: exactly one succeeds, and stock never goes below 0. (Task 3)
2. A retried claim request (same idempotency key, e.g. a flaky 2G connection): it returns the same claim, not a second one, and stock is decremented once. (Task 3)
3. A need closed or reduced while a volunteer is en route: the volunteer is redirected, and the original delivery can't over-fill the shelter. (Tasks 3, 6)
4. A Hindi/Hinglish message with numbers in words ("tees kambal", "das bachche") or no numbers: it is parsed correctly or asks a follow-up, and never invents a count. (Task 5)
5. Shelter coordinates outside Delhi or missing: these shelters are excluded from the map and routing, but still listed with a "location unknown" tag. (Task 1)

---

### Task 1: Monorepo, shared types, cleaned shelter data

**Files:**
- Create: `package.json` (workspaces: core, api, intake, web, infra), `tsconfig.base.json`, `.gitignore`, `vitest.workspace.ts`
- Create: `core/src/types.ts`, `core/src/index.ts`
- Create: `scripts/clean-shelters.ts`, `data/shelters.json`, `data/collection-points.json`
- Test: `scripts/clean-shelters.test.ts`

**Interfaces — Produces (core/src/types.ts):**
```ts
export type ItemType = 'blanket'|'ground_sheet'|'jacket_adult'|'jacket_child'|'socks'|'cap';
export type Counts = Partial<Record<ItemType, number>>;
export interface Shelter { id: string; name: string; district: string; purpose: 'general'|'women'|'family'|'children'|'disabled'|'deaddiction'|'recovery'|'other'; capacity: number; lat: number|null; lon: number|null; locationKnown: boolean; }
export interface CollectionPoint { id: string; name: string; lat: number; lon: number; }
export interface Need { id: string; shelterId: string; remaining: Counts; requested: Counts; flags: { womenChildren: boolean; elderly: boolean; wetNight: boolean }; peopleTonight: number; status: 'open'|'closed'; version: number; createdAt: string; source: 'app'|'telegram'|'voice'|'token'; }
export interface Stock { pointId: string; available: Counts; version: number; }
export interface Claim { id: string; volunteerId: string; pointId: string; needId: string; item: ItemType; qty: number; status: 'held'|'picked'|'delivered'|'expired'|'redirected'; expiresAt: string; createdAt: string; }
export interface ColdNight { date: string; minTempC: number; departureC: number|null; wet: boolean; level: 'normal'|'cold'|'cold_wave'|'severe_cold_wave'; }
```

- [ ] **Step 1:** `git init`. Write the workspace `package.json`, `tsconfig.base.json` (strict, ES2022, NodeNext) and `.gitignore` (node_modules, dist, cdk.out, .env*, dynamodb-local/). Then `npm install -D typescript vitest tsx @types/node`.
- [ ] **Step 2: Write the failing test** `scripts/clean-shelters.test.ts`, covering:
  - `cleanRow` maps the row `{ns_code:'002',...,purpose:'General',capacity:'310',lat:'28.67',lon:'77.20',coord_ok:'yes'}` to `{id:'S002', purpose:'general', capacity:310, lat:28.67, lon:77.20, locationKnown:true}`.
  - A row with lat 77.2 / lon 28.6 is swapped back.
  - A row outside the Delhi bounds (lat 28.40–28.90, lon 76.80–77.40) gets `lat:null, lon:null, locationKnown:false`.
  - Purpose `'Drug Addicts'` becomes `'deaddiction'`.
  - Output has no key matching `/phone|mobile|caretaker/i`.
- [ ] **Step 3:** Run `npx vitest run scripts/clean-shelters.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement `cleanRow(row: Record<string,string>): Shelter` and `main()`, reading `../research/data/dusib_shelters_only.csv` and writing `data/shelters.json`. Also write `data/collection-points.json`: 6 hand-picked points (3 gurudwaras/temples, 2 NGO offices, 1 college), all labelled "Demo collection point".
- [ ] **Step 5:** Run the tests and `npx tsx scripts/clean-shelters.ts`. Expected: PASS, and `data/shelters.json` has 237 entries.
- [ ] **Step 6:** Commit: `git add -A && git commit -m "scaffold monorepo, shared types, cleaned DUSIB shelters"`

### Task 2: Core rules — cold-night level and need ranking

**Files:**
- Create: `core/src/cold.ts`, `core/src/rank.ts`, `core/src/geo.ts`
- Test: `core/test/cold.test.ts`, `core/test/rank.test.ts`

**Interfaces:**
- Consumes: types from Task 1
- Produces:
  - `coldLevel(minTempC: number, departureC: number|null): ColdNight['level']`
  - `priority(need: Need, shelter: Shelter, night: ColdNight): number` (0–100)
  - `rankRuns(needs: Need[], shelters: Map<string,Shelter>, stock: Stock[], points: CollectionPoint[], night: ColdNight, from?: {lat:number;lon:number}): Run[]`, where `Run = { needId; shelterId; pointId; item; qty; priority; distanceKm }`
  - `haversineKm(a, b): number`

- [ ] **Step 1: Write the failing tests.**
  - `coldLevel` follows the IMD plains rules:
    - `coldLevel(2.0, null) === 'severe_cold_wave'`
    - `coldLevel(3.9, null) === 'cold_wave'`
    - `coldLevel(9, -5) === 'cold_wave'`
    - `coldLevel(9, -6.5) === 'severe_cold_wave'`
    - `coldLevel(9, -3) === 'cold'`
    - `coldLevel(12, null) === 'normal'`
  - `priority`:
    - It rises with the cold level, with unmet count, and with the `womenChildren`, `elderly` and `wetNight` flags; each flag alone strictly increases it.
    - It is capped at 100.
    - A closed need gives 0.
  - `rankRuns`:
    - It never proposes a qty above `min(stock.available[item], need.remaining[item])`.
    - It skips shelters with `locationKnown:false`.
    - Ties are broken by shorter distance.
    - It returns `[]` when there is no stock.
- [ ] **Step 2:** Run `npx vitest run core`. Expected: FAIL.
- [ ] **Step 3:** Implement. Weights are the builder's call; document them in `core/src/rank.ts`'s header comment, as the README will copy them.
- [ ] **Step 4:** Run `npx vitest run core`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -am "core: IMD cold-wave rules and need ranking"`

### Task 3: Storage — single table, atomic claims, expiry, delivery

**Files:**
- Create: `api/src/table.ts` (keys and marshalling), `api/src/repo.ts`
- Create: `scripts/ddb-local.sh` (downloads DynamoDB Local from the official AWS URL into `dynamodb-local/`, runs it on port 8000)
- Test: `api/test/repo.test.ts`, `api/test/race.test.ts`

**Table:** `BlanketRun`
- Key: `PK`/`SK` (strings), GSI1 `GSI1PK`/`GSI1SK`, TTL attribute `ttl`.
- Items:
  - `SHELTER#id / META`
  - `POINT#id / STOCK`
  - `NEED#id / META` (GSI1PK `NEEDS#open`, GSI1SK `<priority padded>#<id>`)
  - `CLAIM#id / META` (GSI1PK `VOL#volunteerId`)
  - `EVENT#yyyy-mm-dd / <iso>#<uuid>` (audit log)

**Interfaces — Produces (api/src/repo.ts):**
- `createRepo(client: DynamoDBDocumentClient, table: string): Repo`
- `Repo.putStock(pointId, counts)`
- `Repo.upsertNeed(need: Omit<Need,'id'|'version'|'createdAt'|'status'> & {id?: string}): Promise<Need>`
- `Repo.claim(input: {claimId; volunteerId; pointId; needId; item; qty; now: Date}): Promise<{ok:true; claim: Claim} | {ok:false; reason:'stock'|'need_closed'|'need_filled'|'duplicate'}>`
  - One `TransactWriteItems` call with `ClientRequestToken = claimId`, containing:
    - Stock: `available.#item >= :q`, then decrement.
    - Need: `#status = :open AND remaining.#item >= :q`, then decrement.
    - Claim: `attribute_not_exists(PK)`.
  - A retry with the same `claimId` returns the existing claim with `ok:true`.
- `Repo.markPicked(claimId, volunteerId)`
- `Repo.deliver(claimId, volunteerId, now)`: claim → `delivered`, plus an audit event
- `Repo.confirmByShelter(needId, receivedCounts)`
- `Repo.expire(claimId, now)`: only if status is `held` and `expiresAt <= now`; puts back both stock and need.
- `Repo.reduceNeed(needId, newRemaining)`: returns the held or picked claims that now exceed the remaining need (the redirect candidates).
- `Repo.listOpenNeeds()`, `Repo.listStock()`, `Repo.listClaimsForVolunteer(id)`, `Repo.events(date)`

- [ ] **Step 1:** Write `scripts/ddb-local.sh` and a `vitest` globalSetup that creates the table on `http://localhost:8000`. Run `bash scripts/ddb-local.sh &`. Expected: the port is listening.
- [ ] **Step 2: Write the failing tests** in `api/test/repo.test.ts`. Each test uses fresh ids.
  - A claim decrements both stock and need.
  - Claiming more than stock fails with `reason:'stock'`, and nothing changes.
  - Claiming against a closed need fails with `'need_closed'`.
  - The same `claimId` claimed twice: one decrement, same claim returned.
  - `expire` before `expiresAt` is a no-op; after it, stock and need are restored and the status is `expired`.
  - `reduceNeed` on a need with 2 held claims of 10, reduced to 12, returns 1 redirect candidate.
  - `deliver` on another volunteer's claim throws `Forbidden`.
- [ ] **Step 3: Write the failing race test** `api/test/race.test.ts`:
  - Stock blanket = 10, need blanket = 100.
  - Fire 50 `claim` calls of qty 1 with distinct claimIds via `Promise.all`.
  - Expect exactly 10 `ok:true`, the final stock `0`, and the final need remaining `90`.
  - Print `race: 50 attempts, 10 won, stock 0`.
- [ ] **Step 4:** Run `npx vitest run api`. Expected: FAIL.
- [ ] **Step 5:** Implement `repo.ts`. Handle the `TransactionCanceledException` cancellation reasons, mapping each failed condition by its index to a `reason`.
- [ ] **Step 6:** Run `npx vitest run api`. Expected: PASS, including the race line.
- [ ] **Step 7:** Commit: `git commit -am "api: single-table repo with atomic claims and race test"`

### Task 4: HTTP API handlers and local dev server

**Files:**
- Create: `api/src/http.ts` (one Lambda handler with a router for API Gateway HTTP API v2 events), `api/src/auth.ts` (reads Cognito groups from JWT claims; in dev, the `x-dev-role` header), `api/src/local-server.ts` (a Node http server that turns requests into v2 events)
- Test: `api/test/http.test.ts`

**Routes (exact):**
| Method + path | Roles | Calls |
|---|---|---|
| `GET /board` | coordinator | returns `{night, needs, stock, runs, activeClaims}` |
| `GET /runs?lat=&lon=` | volunteer | ranked runs |
| `POST /claims` `{claimId, pointId, needId, item, qty}` | volunteer | Task 3 `claim`; 409 with reason on failure |
| `POST /claims/{id}/picked` | volunteer | `markPicked` |
| `POST /claims/{id}/delivered` | volunteer | `deliver` |
| `POST /needs` | shelter, coordinator | `upsertNeed`; the body carries counts and flags |
| `POST /needs/{id}/confirm` | shelter | `confirmByShelter` |
| `POST /needs/{id}/close` | shelter; coordinator only with a `reason` | close the need |
| `POST /stock/{pointId}` | coordinator, point | `putStock` |
| `GET /tokens/{code}` | public | resolves to the shelter or need page |
| `GET /night` | public | current `ColdNight` |

**Interfaces — Produces:**
- `handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2>`
- `startLocalServer(port = 3001)`

- [ ] **Step 1: Write the failing tests:**
  - A volunteer calling `GET /board` gets 403.
  - `POST /claims` with stock 0 returns 409 `{reason:'stock'}`.
  - A coordinator calling `/needs/{id}/close` without a reason gets 400.
  - A shelter can close its own need.
  - Unknown routes return 404.
  - Invalid JSON returns 400. Every input is validated with zod.
- [ ] **Step 2:** Run `npx vitest run api/test/http.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement with zod validation and Powertools Logger (no PII in logs).
- [ ] **Step 4:** Run. Expected: PASS. Then run `npx tsx api/src/local-server.ts`; `curl -H 'x-dev-role: coordinator' localhost:3001/board` returns JSON.
- [ ] **Step 5:** Commit.

### Task 5: Intake — Telegram, Hindi voice, Bedrock extraction, Polly reply

**Files:**
- Create: `intake/src/extract.ts`, `intake/src/telegram.ts` (Lambda function URL handler), `intake/src/voice.ts` (S3 + Transcribe hi-IN + Polly Kajal), `intake/src/i18n.ts`
- Test: `intake/test/extract.test.ts`, `intake/test/telegram.test.ts`, `intake/test/fixtures/messages.json` (≥30 real-style Hindi/Hinglish/English caretaker messages with expected counts, including numbers in words and messages with no numbers)

**Interfaces — Produces:**
- `extractNeed(text: string, deps: {converse: ConverseFn}): Promise<{ok:true; counts: Counts; flags: Need['flags']; peopleTonight: number|null; confidence: number} | {ok:false; followUp: string}>`
  - Uses Bedrock Converse with `toolChoice` forcing the tool `record_need` (JSON schema over the ItemTypes and flags).
  - After the call, code validates the result: each count is an integer 0–2000. Every count must also be traceable to a digit or a Hindi/English number word in the text, via `numbersIn(text): number[]`; otherwise `ok:false` with the follow-up "कितने कंबल चाहिए?".
- `numbersIn(text: string): number[]`: parses digits and Hindi/Hinglish number words 1–100 plus सौ/sau and दो सौ.
- `telegramHandler(event)`: checks the `X-Telegram-Bot-Api-Secret-Token` header against the SSM value and returns 401 on mismatch.
  - `/start <shelterToken>` links the chat to a shelter.
  - Text goes to `extractNeed`, then a confirm keyboard (✅ हाँ / ✏️ बदलें), then `POST /needs` logic via the repo.
  - A voice note goes to `voice.transcribe`, then the same path.
  - The reply is text plus a Polly voice note.

- [ ] **Step 1: Write the failing tests** with a fake `converse`:
  - `numbersIn('tees kambal aur das bachche')` deep-equals `[30,10]`.
  - `numbersIn('30 कंबल')` equals `[30]`.
  - A fake model returning blanket 50 for "kambal chahiye" (no number) yields `ok:false` with a follow-up.
  - Fixture accuracy is ≥ 90% on counts with the fake echo model.
  - Telegram with a wrong secret returns 401.
  - The confirm callback creates exactly one need (idempotent on Telegram `update_id`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Real Bedrock is used only when `BEDROCK_LIVE=1`.
- [ ] **Step 4:** Run. Expected: PASS. Then, when AWS is connected, run `BEDROCK_LIVE=1 npx vitest run intake/test/extract.live.test.ts` on the fixtures and record the accuracy in the README.
- [ ] **Step 5:** Commit.

### Task 6: Live updates and mid-route redirect

**Files:**
- Create: `api/src/fanout.ts` (DynamoDB Streams handler), `api/src/expiry.ts` (Scheduler target), `api/src/cold-check.ts` (hourly: Open-Meteo forecast → `ColdNight`, stored as `NIGHT#date`)
- Test: `api/test/fanout.test.ts`, `api/test/cold-check.test.ts`

**Interfaces — Produces:**
- `onStreamRecords(records, deps: {publish(channel: string, payload: unknown): Promise<void>; repo: Repo})`
  - Publishes to `/board` on any need, stock or claim change.
  - When a need's `remaining` drops, it calls `repo.reduceNeed`. For each over-committed claim, it marks the claim `redirected` and publishes `/vol/<volunteerId>` with `{type:'redirect', claimId, newRun}`, the best run from `rankRuns` that starts at the same point.
- `scheduleExpiry(claim)`: EventBridge Scheduler one-time schedule at `expiresAt`, with `ActionAfterCompletion: DELETE`. In dev it's a `setTimeout` adapter.
- `fetchNight(date, fetchFn)`:
  - Calls the Open-Meteo forecast API (Delhi 28.58, 77.20).
  - Applies a +3°C warm-bias correction (a documented assumption: Open-Meteo runs about 3°C warm), so `minTempC = forecastMin − 3`.
  - `wet` = precipitation > 0.5 mm in the previous 24 h, or fog.
  - Level comes from `coldLevel`.

- [ ] **Step 1: Write the failing tests:**
  - A stream record that reduces a need to below its held claims publishes exactly one redirect to the right volunteer.
  - Stock changes publish `/board` once per batch.
  - `fetchNight` with a fixture forecast min of 6.0 °C gives `minTempC 3.0` and `cold_wave`.
  - A network error returns the last stored night, with `stale:true`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS. **Step 5:** Commit.

### Task 7: Web app — board, volunteer, shelter, tokens (installable, offline, Hindi first)

**Files:**
- Create: `web/` (Vite React TS, vite-plugin-pwa, react-leaflet, i18next)
- Create: `web/src/routes/{Board,Volunteer,Shelter,Token,Replay,Home}.tsx`, `web/src/api.ts` (fetch + outbox queue in IndexedDB, retried on open and on `online`), `web/src/live.ts` (AppSync Events subscription with 20 s polling fallback), `web/src/i18n/{hi,en}.json`, `web/src/print/TokenCard.tsx`
- Test: `web/test/outbox.test.ts`, `web/e2e/flow.spec.ts` (Playwright)

**Screens (exact behaviour):**
- **Home:**
  - Choose a role: coordinator, volunteer, shelter or collection point.
  - A language toggle हिंदी / English.
  - A "Try the demo" button for no-login demo mode, labelled "Demo".
- **Board (coordinator):**
  - Night banner with colour by level and the text "आज रात शीत लहर · 3°C".
  - Columns, left to right: **Needs now** (sorted by priority, with flags as icons), **On the way** (claims with a countdown to expiry), **Stock** (per point; red when 0), **All good** (collapsed).
  - A map with shelters coloured by unmet need.
  - The "Call DUSIB 14461" button is always visible.
- **Volunteer:**
  - The top 5 runs: big cards with item icon, qty, point → shelter, km.
  - Buttons "Claim / ले लिया", then "Picked up / उठा लिया", then "Delivered / पहुँचा दिया".
  - A 409 shows "Someone else took this one — here's the next".
  - A redirect shows a full-screen card "Plan changed: go to X instead", with a vibration.
  - A "Hypothermia check" sheet with 5 signs and call buttons for 14461 / 112.
  - A brazier/CO safety line.
- **Shelter:**
  - Big +/− counters per item, with icons.
  - Toggles for women/children, elderly and "wet tonight".
  - A "people tonight" counter.
  - "Send / भेजें", then "Received ✅" on delivery confirmation.
  - "Request for someone else" opens the same form tagged `source:'token'`.
- **Token:** prints A6 cards and A4 posters with the shelter QR, short code, item pictures and helpline numbers in Hindi.
- **Replay:** plays a recorded night (Task 8) with play/pause and a speed control, labelled "Recorded night: 15 Jan 2026".

- [ ] **Step 1:** Scaffold with `npm create vite@latest web -- --template react-ts`, then add the dependencies above.
- [ ] **Step 2: Write the failing outbox test:** a claim queued while offline is sent exactly once when back online, reusing the same `claimId`.
- [ ] **Step 3:** Implement `api.ts` with the outbox. Run. Expected: PASS.
- [ ] **Step 4:** Use the `impeccable` or `frontend-design` skill for the visual design.
  - Large touch targets (≥ 48 px), high contrast.
  - Works at 360 px width.
  - Numbers in Latin digits.
  - Icons with every label.
- [ ] **Step 5: Write the Playwright e2e test** against the local server:
  - The shelter posts 30 blankets, which appears on the board within 20 s.
  - The volunteer claims 20, which shows on the board's "On the way".
  - The shelter reduces the need to 10, and the volunteer sees the redirect card.
  - The volunteer delivers, and the shelter confirms.
- [ ] **Step 6:** Run `npx playwright test`. Expected: PASS. Lighthouse PWA "installable" passes.
- [ ] **Step 7:** Commit.

### Task 8: Demo seed and recorded-night replay

**Files:**
- Create: `scripts/seed.ts`, `data/replay-2026-01-15.json`, `scripts/build-replay.ts`
- Test: `scripts/replay.test.ts`

**Interfaces:**
- `buildReplay(shelters, night: ColdNight, seed: number): ReplayEvent[]`, where `ReplayEvent = {t: number /*seconds*/; type: 'need'|'stock'|'claim'|'picked'|'delivered'|'reduce'; payload}`.
  - Deterministic for a given seed.
  - The night is IMD Safdarjung, 2.9 °C, 15 Jan 2026, `cold_wave`.
  - Needs are synthetic and labelled "Simulated needs on real shelters".
- `seed.ts` loads shelters, 6 collection points with stock, and 15 open needs into the local or AWS table.

- [ ] **Step 1: Write the failing test:**
  - The same seed gives an identical event list.
  - The replay never claims beyond stock.
  - It contains ≥ 1 redirect.
- [ ] **Step 2:** Implement. **Step 3:** Run. Expected: PASS. **Step 4:** Commit.

### Task 9: AWS infrastructure (CDK) — deploy only after the user says OK

**Files:**
- Create: `infra/bin/app.ts`, `infra/lib/blanket-run-stack.ts`
- Test: `infra/test/stack.test.ts` (CDK assertions)

**Resources:**
- DynamoDB: on-demand, PITR, Streams NEW_AND_OLD_IMAGES, TTL `ttl`, AWS-owned encryption.
- Lambdas (Node 22, arm64, Powertools, X-Ray): `http`, `fanout`, `expiry`, `cold-check`, `telegram`.
- HTTP API with a Cognito JWT authorizer, and a throttle of 20 rps burst 40.
- Cognito user pool: email OTP, groups coordinator/volunteer/shelter/point.
- EventBridge Scheduler: a group plus the role for expiry, and an hourly cold-check schedule.
- AppSync Events API: namespaces `board` and `vol`, with Cognito and API-key auth.
- S3 voice bucket: 7-day lifecycle, block public access, SSE-S3.
- SSM SecureString `/blanket-run/telegram-token` and `/blanket-run/telegram-secret`, created by hand rather than in CDK.
- An SQS dead-letter queue for the stream and Scheduler, plus a CloudWatch alarm on its depth > 0.
- An AWS Budget of $20 with email to the account owner.
- Amplify Hosting for `web/`.
- IAM least privilege:
  - `bedrock:InvokeModel` only on the configured model ARN in `BEDROCK_REGION`.
  - `transcribe:StartTranscriptionJob` and `polly:SynthesizeSpeech` only for the `telegram` Lambda.

- [ ] **Step 1: Write failing assertions:**
  - The table has `StreamSpecification`.
  - No IAM policy has `"Action":"*"` or `"Resource":"*"`, except the documented X-Ray actions.
  - The bucket blocks public access.
  - The DLQ alarm exists.
- [ ] **Step 2:** Implement. Run `npx vitest run infra` and `npx cdk synth`. Expected: PASS and a clean synth.
- [ ] **Step 3: STOP and ask the user** before running `cdk bootstrap` / `cdk deploy`. After the OK: deploy, then run `scripts/seed.ts` against AWS, then the smoke test (`curl $API/night` returns 200).
- [ ] **Step 4:** Commit.

### Task 10: Submission package
**Files:**
- Create: `README.md`, `docs/architecture.svg`, `docs/VIDEO_SCRIPT.md`, `docs/BLOG.md`, `docs/WHAT_IS_REAL.md`, `.github/workflows/ci.yml` (lint + unit + race test using DynamoDB Local)
- [ ] **Step 1: README**, in this order:
  - One-line pitch, then the Rukhsana story.
  - "Try it in 2 minutes" with live and demo links.
  - Screens and architecture.
  - A "Why each AWS service" table.
  - The race-test output and the ranking weights.
  - Sections: real vs simulated, limits, privacy, cost ($31/month for one city), AI tools used (Claude Code), data credits (DUSIB, IMD, Open-Meteo, OSM).
- [ ] **Step 2: Video script** (≤ 2:50):
  - 0:00 a cold night and the stakes.
  - 0:20 Rukhsana's board.
  - 0:45 a Hindi voice note becomes a need.
  - 1:10 two phones claim the last blankets; one wins.
  - 1:30 a mid-route redirect.
  - 1:50 the token card for someone with no phone.
  - 2:10 the AWS architecture.
  - 2:35 the replay of 15 Jan 2026 and the close.
- [ ] **Step 3:** CI is green. **Step 4:** Commit. The user records the video, publishes the blog and submits the form.
