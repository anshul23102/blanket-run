# 09 - Scale, concurrency and security review (pre-deploy)

Reviewed 2026-12-19 against the code in `blanket-run/` (api, intake, web, infra) and the live quotas of the target account (ap-southeast-2, Free-plan "project" account; Bedrock in us-east-1). Quotas marked "actual" were read with `aws service-quotas get-service-quota` / `list-service-quotas` (read-only). Nothing was created or changed.

Target load: 1,000 concurrent users on a cold-wave night (800 volunteers, 150 shelter caretakers, 50 coordinators), with bursts like 200 claims in 10 s on the same collection point's stock item. The data has **6 collection points and 237 shelters**, so 800 volunteers share 6 STOCK items (about 130 volunteers per point).

**Verdict:** the claim invariants (no oversell, no double claim, exactly-once expiry) are well built. They are enforced in DynamoDB conditions and transactions, not in Node. What would break on deploy night is around them:
1. The account can run only **10 Lambda executions at once**.
2. The web app **never sends a Cognito token**.
3. Email sign-in is capped at **200 emails/day, 1 per second, verified recipients only**.
4. Shelter token cards can be **forged by anyone who reads the public repo**.
5. Each `/board` call **re-reads the whole audit log**.
6. Two write routes **double-apply on retry**.

---

## 1. Prioritised fix list

Effort: S < 1 h, M = 1-4 h, L > 4 h.

### P0 (fix before the first real deploy)

| # | File / function | Change | Why (numbers) | Effort |
|---|---|---|---|---|
| P0-1 | AWS account (Service Quotas `L-B99A9384`); then `infra/lib/blanket-run-stack.ts` `makeFn` | Request a Lambda concurrent-executions increase from **10 to 1,000** now. Once granted, set `reservedConcurrentExecutions` on `telegram` (5) and `expiry` (10) so neither can starve the API. | The actual quota is **10** (AWS default 1,000). Little's law: GET traffic ≈ 130 rps × 50 ms ≈ 7, a claim burst of 20 rps × up to 3 s ≈ 60, plus fanout, expiry and Telegram voice (each voice note holds a slot for 10-40 s). Peak need is about 60-100. With 10, API Gateway gets throttled invocations and returns 5xx. A flood on the unauthenticated Telegram function URL alone would take the whole API down. Reserved concurrency is impossible at 10, because Lambda keeps 100 unreserved ([concurrency](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html), [quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)). | S (+ AWS wait) |
| P0-2 | `web/src/api.ts` `httpTransport` | Add Cognito sign-in (e.g. `aws-amplify/auth` or `amazon-cognito-identity-js`). Send `Authorization: Bearer <idToken>`, using the **ID** token, because `custom:shelterId` / `custom:pointId` are only in ID tokens. Send `x-dev-*` only when `import.meta.env.DEV`. | Today every request sends only `x-dev-role` / `x-dev-user`. Behind the HTTP API JWT authorizer, every route except `/night` and `/tokens` returns 401. | M |
| P0-3 | `infra/lib/blanket-run-stack.ts` `UserPool` / `addClient` | Declare `customAttributes: { shelterId, pointId }` (StringAttribute, mutable). Set the client's `writeAttributes` to standard email only, so users **cannot** write `custom:shelterId` / `custom:pointId`; only admins (AdminUpdateUserAttributes) can. | The attributes `auth.ts` reads do not exist in the pool, so the shelter and point roles cannot work. When added naively, every app client can write all attributes by default. A caretaker could then call UpdateUserAttributes, set another shelter's id and post needs for it ([attribute permissions](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-attributes.html#user-pool-settings-attribute-permissions-and-scopes)). | S |
| P0-4 | `infra/lib/blanket-run-stack.ts` `UserPool` | Set `selfSignUpEnabled: false`. Coordinators onboard volunteers in bulk (AdminCreateUser with `MessageAction: SUPPRESS`, then AdminAddUserToGroup). First factor: `password: true, passkey: true`; keep email OTP for recovery only. Refresh token 30 days (already set). In parallel, request SES production access. | SES in this account is in the **sandbox: 200 emails/24 h, 1 email/s, verified recipients only** (actual `sesv2 get-account`). COGNITO_DEFAULT email is **50/day** ([Cognito email](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html)). Email-OTP sign-in sends one email per login, so 1,000 volunteers cannot log in, and 200 at drive start would queue at 1/s. Open self sign-up also lets anyone spend the daily email quota with throwaway sign-ups ([SES production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)). | M |
| P0-5 | `api/src/tokens.ts` `tokenForShelter`; `intake/src/telegram.ts` `/start` | Make the code `HMAC-SHA256(secretFromSSM, shelterId)` and lengthen it to 6 characters (32^6 ≈ 1.07 × 10^9; today 32^4 ≈ 1.05 × 10^6). Store it as `TOKEN#<code>` so cards can be revoked and rotated. Rate-limit `/start` failures (≤ 5 per chat per hour). Mark needs from a new Telegram link `verified: false` (shown, not ranked) until a coordinator approves the link. Reprint the cards. | Today the token is `sha256("blanket-run:" + shelterId)`, unkeyed. Shelter ids are public (`data/shelters.json`, and `GET /tokens` returns them). Once the repo is on GitHub, anyone can compute every shelter's card, `/start` the bot as that shelter and post fake needs that divert blankets. | M |
| P0-6 | `api/src/http.ts` `board`, `recentEvents`, `computeRuns`; `api/src/fanout.ts` | (a) Keep a 3-5 s in-container memo of `{needs, stock, night}` in `computeRuns`. Stale reads are safe because claims are guarded by conditions. (b) Replace `recentEvents()` (a strongly consistent read of the whole `EVENT#<today>` and `EVENT#<yesterday>` partitions on every board call) with a `NIGHT#<date>/STATS` item that fanout keeps with `ADD` counters, plus a `metAt` written on the need. (c) Add an ETag / `If-None-Match` → 304 based on a tiny `VERSION` item that fanout bumps. | A busy night is about 5,000 events × 300 B ≈ 1.5 MB per day partition, so one board call costs **≈ 750 strongly consistent RCU** (2 days, several 1 MB pages). At 50 coordinators every 20 s (2.5 rps) that is **≈ 1,900 RCU/s on one partition**, 63 % of the 3,000 RCU/s hard per-partition limit, and about $7 per 8-hour night against a $20/month budget. `/runs` reads every open need through GSI1 `NEEDS#open`: about 237 × 1-2 KB (the `claimIds` set keeps growing) ≈ 50 RCU per call × 40 rps ≈ **2,000 RCU/s on one GSI partition** ([partition limits](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)). | M-L |
| P0-7 | `infra/lib/blanket-run-stack.ts` `HttpStage` | Raise the stage throttle from 20/40 to **rate 300, burst 600**. Add route-level limits with `CfnStage.RouteSettings`: `POST /claims` 100/300, `GET /board` 20/50, `GET /tokens/{code}` 5/10, `GET /night` 20/50. | Steady load is ≈ 130 rps: 800 × 3 volunteer polls / 20 s = 120, plus 7.5 shelter polls, 2.5 board and writes. A reconnect storm (an `online` event for everyone) is about 3,000 requests in 1-2 s. 20 rps would 429 the second volunteer. The account ceiling is 10,000 rps / 5,000 burst (actual) ([HTTP API throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-throttling.html)). | S |
| P0-8 | `web/src/api.ts` `write`/`httpTransport`; `api/src/http.ts` `postNeed`, `confirmNeed`; `api/src/repo.ts` `confirmByShelter` | Send `idempotency-key: <outbox id>` on **every** write, not only claims. In `postNeed` without `id`, use the key as the need id (as `intake/src/save-need.ts` already does). In `confirmByShelter`, guard with a `confirmIds` string set: `NOT contains(confirmIds, :cid)` plus `ADD confirmIds :cid`. Alternative: Powertools Idempotency ([docs](https://docs.powertools.aws.dev/lambda/typescript/latest/features/idempotency/)). | On 2G, "request committed, response lost, outbox retries" is common. Today a retried `POST /needs` creates a **second need**, and a retried confirm **adds `received` twice** (`ADD`). Claims, picked, delivered, close and stock are already idempotent. | M |

### P1 (first week / before scaling past a pilot)

| # | File / function | Change | Why | Effort |
|---|---|---|---|---|
| P1-1 | `api/src/repo.ts` `claim` (and `deliver`, `expire`); `api/src/http.ts` `toHttp` | Replace `MAX_TX_ATTEMPTS = 40` with a **time budget of about 3 s**, then throw `Retryable`. Map it to **503 + `Retry-After: 1`**, not 409. | Worst case today: 40 attempts with backoff caps of 8, 16, 32, 64, 128 and then 250 ms gives up to about 9 s of sleep, holding a Lambda slot the whole time. The current 409 `conflict` is treated as final by the outbox, and the UI shows it as "stock" (`reason ?? 'stock'`), so a contended claim looks like "no blankets". | S |
| P1-2 | `web/src/outbox.ts` `drain` / `attachOutbox` | Retry with a timer: exponential backoff with full jitter (1 s up to 60 s), honouring `Retry-After`, and also on `visibilitychange`. Do not let one request block others for long. Expire queued claims older than 10 minutes (ask the volunteer again). | Today a `retry` result (5xx/429) waits for the next `online` event or an app reopen. While online it **never retries**, so claims sit queued until the user reloads. | S-M |
| P1-3 | `web/src/live.ts` `createPollingLive`, `createAppSyncLive` | Add ±25 % jitter per tick, a random 0-5 s delay on `online`, and backoff on error (up to 120 s). Wire `createAppSyncLive`: coordinators on `/board/*`, volunteers on `/vol/<sub>`. Volunteers then poll `/runs` at 60 s with ETag. | This removes synchronised spikes and cuts steady GET traffic by 3-6×. AppSync Events quotas are far above this load (table below). | M |
| P1-4 | `web/src/routes/Volunteer.tsx`, `web/src/api.ts`; `api/src/http.ts` routes | Add `GET /claims/mine` (`repo.listClaimsForVolunteer` already exists), or a combined `GET /me`. Stop polling `/vol/<id>/events` in production (that route exists only in `local-server.ts`). | Each volunteer polls three routes every 20 s, and two of them 404 in AWS (80 wasted Lambda invocations per second). `shelterView` (`/shelters/{id}/view`) is also missing, so 7.5 wasted rps from shelters. | S |
| P1-5 | `api/src/http.ts` `schemas.claim`; `api/src/repo.ts` `claim`/`deliver`/`expire` | Lower `qty` max from 1,000 to about 50 (what one person can carry). Add a per-volunteer `VOL#<sub>/ACTIVE` counter **inside the claim transaction**, with condition `active < 3`, decremented on deliver, expire and redirect. | Today one account can hold a point's whole stock for 45 minutes (denial of supply). Nothing limits active claims per volunteer. | M |
| P1-6 | `api/src/http.ts` `postNeed` | Cap counts at 2 × `shelter.capacity` per item and `peopleTonight` at 1.5 × capacity. Above that, set `needsReview`: shown on the board, not ranked for volunteers until a coordinator approves. Limit edits per shelter (e.g. 10 per hour). | Zod allows up to 10,000 per item and 5,000 people with no link to shelter size, so one shelter can inflate its needs. | S-M |
| P1-7 | `api/src/cold-check.ts` (hourly) or a new 5-minute schedule | Add a sweeper: query GSI2 `CLAIMS#active` with `GSI2SK < now` (already sorted by `expiresAt`) and call `repo.expire` on each. | If a Scheduler schedule or the expiry Lambda fails (DLQ), the held stock stays locked forever. The comment in `infra/lib/blanket-run-stack.ts` mentions a "lazy expiry on read" that does not exist in `http.ts`. | S |
| P1-8 | `infra/lib/blanket-run-stack.ts` `addChannelNamespace('vol')` | Add an `onSubscribe` handler that rejects any channel other than `/vol/${ctx.identity.sub}`, and rejects wildcards. | Any signed-in user can subscribe to `/vol/*` and receive every volunteer's redirects ([namespace handlers](https://docs.aws.amazon.com/appsync/latest/eventapi/runtime-reference-overview.html)). | S |
| P1-9 | `intake/src/telegram.ts` `handler` / `onMessage`; `intake/src/extract.ts` | (a) Fast-ack: check the secret, put the update on SQS, return 200. A worker with ESM `maxConcurrency` 5 does the rest. (b) Per-chat limits: 20 messages and 5 voice notes per hour. Reject `voice.duration > 60` before downloading. (c) Read `CHAT_KEY_PEPPER` from SSM. Today it defaults to the public string `'blanket-run'`, so hashed chat ids are brute-forceable. (d) When Bedrock is throttled or down, fall back to the deterministic `numbers.ts` parse of "<number> <item word>", then to "please type the numbers". | Bedrock Nova Lite on-demand is **200 requests/min** (actual, us-east-1). 150 caretakers reporting at 9 PM is close to that. The function URL has no throttle of its own. | M |
| P1-10 | `api/src/http.ts` `json()` | Gzip the body when `accept-encoding` includes gzip (base64 + `content-encoding`). | HTTP APIs do not compress (only REST APIs do: [compression](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-gzip-compression-decompression.html)). Board and runs JSON shrink 5-10×. Delhi to Sydney is about 150-250 ms RTT on Jio/Airtel. | S |
| P1-11 | `infra/lib/blanket-run-stack.ts` `Table`; `api/src/auth.ts` `devAuthEnabled` | Set `deletionProtection: true`. Make `devAuthEnabled` return false whenever `AWS_LAMBDA_FUNCTION_NAME` is set (a hard off in Lambda). | One wrong env var must never turn `x-dev-role: coordinator` into real access. | S |
| P1-12 | `web/src/api.ts` `runs` | Round lat/lon to 2 decimals (≈ 1 km) instead of 4 (≈ 11 m). | A volunteer's location in a query string is personal data. Ranking does not need 11 m precision. | S |

### P2 (hardening)

- **Audit tamper-resistance** (`repo.ts` `eventPut`; infra IAM): add `ConditionExpression: attribute_not_exists(PK)` on event puts. Add an IAM `Deny` on `dynamodb:DeleteItem` / `UpdateItem` where `dynamodb:LeadingKeys` matches `EVENT#*` for the http and telegram roles. Do a daily `ExportTableToPointInTime` to an S3 bucket with Object Lock, or an hourly SHA-256 digest item over that hour's events.
- **Least-privilege IAM:** replace `grantReadWriteData` (which includes DeleteItem and Scan) with per-function actions and `dynamodb:LeadingKeys` conditions.
- **`claimIds` string set on each NEED item** grows by 36 B per claim and makes every need read and claim write bigger. Move it to a `GSI1PK = NEEDCLAIMS#<needId>` query.
- **Board** returns `volunteerId` (Cognito sub) in `activeClaims`. Strip it, because coordinators do not need it.
- **CORS:** change `allowOrigins: ['*']` to the Amplify domain and localhost.
- **Observability:** add API GW access logs without IP and query string, plus alarms on Lambda `Throttles`, API 5xx and p95, DynamoDB `ThrottledRequests` and `TransactionConflict`, and DLQ depth (DLQ depth exists).
- **Amplify `customHeaders`:** CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
- **Telegram dedupe:** `seenUpdate()` marks the update before processing, so a crash drops the message (at-most-once). Store a status and mark it done after success.
- **Clock skew on the client:** compute `serverOffset` from the `Date` response header for the "hold expires in" countdown. The server is already the only clock that matters.
- **Free plan lifetime:** the account closes at 6 months or when credits run out. Schedule a DynamoDB export to S3 (and download it) before then; PITR does not survive account closure.
- **Shard the `EVENT#<date>` partition** only if sustained audit writes approach 500 per second (each transactional put costs 2 WCU against 1,000 WCU per partition).

---

## 2. Quota table

Values marked "actual" were read from this account (ap-southeast-2 unless noted) on 2026-12-19.

| Quota (code) | AWS default | Actual in this account | Needed for 1,000 users | Status |
|---|---|---|---|---|
| Lambda concurrent executions (`L-B99A9384`) | 1,000 | **10** | 60-100 peak; request 1,000 | **Blocker** |
| Lambda scaling rate per function | 1,000 executions / 10 s ([scaling](https://docs.aws.amazon.com/lambda/latest/dg/scaling-behavior.html)) | n/a | about 60 within 10 s | OK |
| API GW account throttle, rate (`L-8A5B8E43`) | 10,000 rps | 10,000 | 150-300 | OK |
| API GW account throttle, burst (`L-CDF5615A`) | 5,000 | 5,000 | about 600 | OK |
| HTTP API **stage** throttle (set in CDK) | n/a | **20 rps / 40 burst** | 300 / 600, plus route limits | **Blocker** (P0-7) |
| DynamoDB per-partition throughput | 3,000 RCU / 1,000 WCU (hard) | n/a | Before P0-6: ≈ 1,900 RCU/s on `EVENT#today` and ≈ 2,000 RCU/s on GSI1 `NEEDS#open`. After: < 200 | **Risk** |
| DynamoDB table read / write (`L-CF0CBE56` / `L-AB614373`) | 40,000 / 40,000 | 40,000 / 40,000 | < 5,000 / < 500 | OK |
| DynamoDB on-demand, new-table instant capacity | 4,000 WCU / 12,000 RCU, then 2× previous peak ([on-demand](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/on-demand-capacity-mode.html)) | n/a | within | OK |
| DynamoDB transaction idempotency window | 10 min, ClientRequestToken ([transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)) | n/a | claim hold 45 min (the claim-item guard covers after 10 min) | OK |
| Cognito UserAuthentication rps (`L-026ADBA3`) | 120 | 120 | 20-100 in a login storm | OK (tight) |
| Cognito UserCreation rps (`L-5987B8A0`) | 50 | 50 | bulk onboarding / load-test users | OK |
| Cognito email, COGNITO_DEFAULT | 50 per day ([docs](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html)) | n/a (stack uses SES when `sesFromEmail` is set) | 1,000-2,000 per day if email OTP is used at every login | **Blocker** |
| SES sending quota / rate (`L-804C8AE8` / `L-CDEF9B6B`) | Sandbox: 200 / 24 h, 1/s, verified recipients only | **200 / 24 h, 1/s, `ProductionAccessEnabled: false`** | ≥ 2,000 / day, ≥ 10/s, or no per-login email (P0-4) | **Blocker** |
| AppSync Events connection rate per API (`L-10498098`) | 2,000/s | 2,000/s | ≤ 1,000 total connections, slow ramp | OK |
| AppSync Events inbound events (`L-D91E563A`) | 10,000/s | 10,000/s | ≈ 1-5/s (one per stream batch) | OK |
| AppSync Events outbound messages (`L-F643C244`) | 1,000,000/s | 1,000,000/s | ≈ 50/s (board to coordinators) plus redirects | OK |
| AppSync Events publish batch / per-connection publish rate (`L-B6E463BF` / `L-D33F7C2A`) | 5 events / 25 per s | 5 / 25 | 1 event per batch | OK |
| EventBridge Scheduler CreateSchedule rate (`L-6F4B17DE`) | quota page ([Scheduler](https://docs.aws.amazon.com/scheduler/latest/UserGuide/scheduler-quotas.html)) | 5,000 | ≈ 20/s in a burst | OK |
| Scheduler invocations TPS (`L-F6D2596E`) | 1,000 | 1,000 | 200 expiries fire in the **same minute** (rounded up) | OK, but needs P0-1 |
| Scheduler schedules (`L-EE5D6FF0`) | 10 M | 10 M | `ActionAfterCompletion: DELETE` | OK |
| Bedrock Nova Lite on-demand RPM, us-east-1 (`L-E386A278`) | 200 | 200 | ≈ 150 in a 9 PM rush | Tight (P1-9) |
| Bedrock Nova Lite tokens/min (`L-70423BF8`) | 4 M | 4 M | ≈ 150 × 1.5 k | OK |
| Transcribe StartTranscriptionJob TPS / concurrent jobs (`L-1C614DC7` / `L-58D7221C`) | 25 / 250 | 25 / 250 | < 5 / < 30 | OK |
| Lambda function URL throttle | none (only reserved concurrency limits it) ([URLs](https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html)) | n/a | cap telegram at 5 | Needs P0-1 |
| WAF on HTTP API | Not supported (REST API, ALB, CloudFront, AppSync, Cognito only) ([resources](https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works-resources.html)) | WAF and CloudFront are not available in this project account type | substitute in-app limits | Gap |

---

## 3. Load and capacity model

### Traffic (all pages visible, 20 s polling)

| Source | Calls | rps |
|---|---|---|
| 800 volunteers | `/runs`, `/claims/mine`, `/vol/<id>/events` every 20 s | **120** (80 of them 404 today) |
| 150 caretakers | `/shelters/{id}/view` every 20 s (404 today) | 7.5 |
| 50 coordinators | `/board` every 20 s | 2.5 |
| Writes on a normal night | claim, picked, delivered, needs | 1-3 |
| Drive start | 200 claims in 10 s | +20 (spikes to about 100 in the first 2 s) |
| Reconnect storm | 1,000 clients × 3 GETs on `online` | about 3,000 in 1-2 s |

After the P1-3 and P1-4 fixes (one volunteer poll every 60 s with ETag, push for redirects and the board), steady load is about 15-25 rps.

### DynamoDB reads per call (eventually consistent unless noted)

| Call | Today | After P0-6 |
|---|---|---|
| `/runs` | night Get + GSI1 `NEEDS#open` (≈ 400 KB → ≈ 50 RCU) + GSI1 `STOCK` (≈ 1 RCU) | Memo hit: 0. Otherwise about 50 RCU once per container every 5 s. 304 path: 0.5 RCU |
| `/board` | The same, plus a **strongly consistent read of the whole 2-day audit log (≈ 750 RCU)**, plus clusters, coverage and GSI2 | about 60 RCU, or 0.5 RCU on 304 |

### Hot STOCK item: shard or accept?

**Accept; do not shard now.** Each claim is one `TransactWriteItems` with 4 actions: the STOCK update, the NEED update, the CLAIM put and the EVENT put. Transactions cost 2 WCU per KB per item. A STOCK item is about 200 B, so 2 WCU per claim. The item's partition supports 1,000 WCU/s, about 500 claims/s on throughput alone.

The real ceiling on one item is **transaction conflicts**. A transaction that touches an item while another transaction on it is in flight is cancelled with `TransactionConflict` and must be retried; DynamoDB does not queue it ([transactions, conflict handling](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html#transaction-conflict-handling)). With commits of about 10-25 ms, one item serialises roughly 40-100 transactions/s. So 200 claims in 10 s (20/s average, about 100/s in the first second) drain in about 2-4 s with jittered retries. That fits a 3 s per-request budget plus one client retry (P1-1).

The physical world caps this too. A collection-point counter hands out a load about every 15-30 s, so more than 20 claims/s on one point is reservation noise, not throughput anyone can use.

Sharding into N sub-buckets (`POINT#p / STOCK#0..N-1`) would cut conflicts about N× but costs:
- **fragmentation:** a claim for 20 fails when 4 buckets each hold 10, unless it spans buckets in one transaction;
- **writes:** an absolute `putStock` has to rebalance N items while claims are in flight;
- **reads:** every read sums N items ([write sharding](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html)).

Revisit only if the AWS load test shows claim p95 > 2 s or a retryable-503 rate > 1 % at ≥ 50 claims/s on one item. If so, use N = 4 with a random start bucket and a try-next fallback.

The NEED item conflicts less, because 200 claims spread over about 237 shelters. `EVENT#<date>` takes all audit puts, but with unique sort keys, so there is no item conflict. The partition cap of 1,000 WCU/s (about 500 audit puts/s) is far above this load.

**Retry loop today:** `backoff(a) = rand × min(250, 8 × 2^min(a,5))` gives expected sleeps of 4, 8, 16, 32, 64 ms, then 125 ms. Forty attempts is about 4.5 s expected and about 9 s worst case, each attempt a fresh transaction. That is correct, but it holds Lambda concurrency and hides overload. Use a 3 s deadline and a 503 (P1-1).

**Claim idempotency is sound.** `ClientRequestToken = claimId` and an identical payload across in-Lambda retries (the event SK is generated once, outside the loop) cover 10 minutes. After that, `attribute_not_exists(PK)` on the CLAIM item covers it forever. `IdempotentParameterMismatch` on a later client retry (new `now`) is resolved by reading the claim back.

### Cold starts

The functions use Node 22 on arm64, minified ESM, `@aws-sdk/*` external and lazy `import()` in `defaultDeps`. Expect about 300-700 ms of init. **Provisioned concurrency is not needed** and would cost money; it is also impossible at 10 concurrency. A drive-start burst creates about 30-60 cold starts once, which is acceptable because the outbox retries. If needed later, warm a few containers with a 5-minute EventBridge ping during the 9 PM to 1 AM window only.

### Region latency

Delhi to Sydney adds about 150-250 ms RTT, and 2-3 RTTs for TLS on a cold connection. Mitigations: fewer calls per screen (P1-4), gzip (P1-10), 304s (P0-6) and keep-alive. If a future account allows ap-south-1 (Mumbai), that alone saves about 200 ms per call.

---

## 4. Load-test plan

### Tool

**k6** (`brew install k6`): JS scenarios, arrival-rate executors and built-in pass/fail thresholds ([thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/)). Use autocannon (`npx autocannon`) only for quick single-route rps checks.

Write the invariant checker as a TypeScript script run with `tsx`. It reads the table directly (DynamoDB Local, or the AWS test table) after each run.

### Local now

```
scripts/ddb-local.sh                                    # DynamoDB Local :8000 (in-memory)
DEV_AUTH=1 npx tsx api/src/local-server.ts              # :3001, x-dev-role / x-dev-sub headers
npx tsx scripts/seed.ts                                 # shelters, needs, stock
k6 run -e BASE=http://127.0.0.1:3001 load/<scenario>.js
npx tsx scripts/check-invariants.ts                     # exits non-zero on any violation
```

Locally, each virtual user sends `x-dev-role: volunteer` and `x-dev-sub: vol-<VU id>`, so 1,000 distinct volunteers need no Cognito.

DynamoDB Local does **not** model partition throughput limits, and its transaction conflict behaviour differs from the service ([usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html)). The local server is also one Node process. **Local runs prove correctness under concurrency (the invariants). The AWS runs prove throughput, conflicts, quotas and latency.**

Make `CLAIM_HOLD_MINUTES` env-overridable in `core/src/types.ts` (for example 2 minutes) so expiry can be tested. Infra already sets the env var, but core ignores it.

### On AWS later

Run against a separate `-c stage=load` stack, never with `DEV_AUTH`.
- Pre-create 1,000 test users with AdminCreateUser (`SUPPRESS`), AdminSetUserPassword and AdminAddUserToGroup, at ≤ 40/s (quota 50).
- Mint ID tokens through a test-only app client with `ALLOW_USER_PASSWORD_AUTH`, at ≤ 100/s (quota 120). Store them in `tokens.json`; they are valid for 8 h.
- Run k6 from a machine in India if possible, so latency is realistic.
- Watch CloudWatch: Lambda `Throttles` / `ConcurrentExecutions`, API `5xx` / `Latency`, DynamoDB `ThrottledRequests`, `TransactionConflict` and `ConsumedRead/WriteCapacityUnits`, and the DLQ.
- Delete the test users and the stack afterwards.

### Scenarios

| ID | Scenario | Shape |
|---|---|---|
| S1 | Steady cold night | 800 volunteer VUs: `/runs` (+ `/claims/mine`) every 20 s ± 25 %, plus 1 claim → picked → delivered flow per VU every 10 min. 150 shelter VUs: `POST /needs` every 10 min, confirm after deliveries. 50 coordinator VUs: `/board` every 20 s. 30 min on AWS, 10 min locally. |
| S2 | Drive-start burst, same item | Seed one point with `blanket: 300`. 200 VUs fire `POST /claims` (qty 1-3, same point and item, different needs) within 10 s (`ramping-arrival-rate` 0 → 40/s). Variant S2b: stock 150 < demand, so exact `stock` failures are expected. |
| S3 | Retry storm (2G) | Each S2 claim is sent 3× with the same `claimId`: 2 concurrent copies plus 1 after 5 s. One copy uses changed `qty`, so it must get `duplicate`. |
| S4 | Expiry storm | With hold = 2 min, 200 claims created in the same minute expire together while 50 new claims/s arrive on the same item. |
| S5 | Reduce or close while en route | During S1, 20 shelters cut needs by 50 % and 10 coordinators close needs with a reason. Claims must detach, redirects must publish, and expiry must return stock but not need for detached claims. |
| S6 | Reconnect storm | 1,000 VUs each fire all their GETs at t = 0 (an `online` event). Measure 429s, 5xx and recovery time. |
| S7 | Abuse | One volunteer: 50 claims of qty 1,000. One IP: 10,000 `GET /tokens/BR-XXXX` guesses. One shelter: 500 `POST /needs` in a minute. After the P0/P1 fixes, all must be limited. |

### Pass/fail thresholds (k6 `thresholds`; checker exits non-zero)

- Unexpected failures (`http_req_failed`, excluding expected 409 `stock` / `need_filled` / `duplicate`): < 0.5 %. **5xx = 0** locally, < 0.1 % on AWS.
- `GET /runs` p95 < 300 ms locally, < 800 ms on AWS from India; p99 < 1.5 s.
- `GET /board` p95 < 1 s.
- `POST /claims` in S2: p95 < 1.5 s, p99 < 3 s; retryable 503s < 2 %.
- Lambda `Throttles` = 0 (AWS). DynamoDB `ThrottledRequests` = 0.

### Invariant checks after every run (`scripts/check-invariants.ts`)

1. **0 oversells.** For every point and item, `available ≥ 0` and `initial + restocks − Σ qty(claims held/picked/delivered/redirected) = available`.
2. **0 duplicate claims.** Each `claimId` has exactly one CLAIM item and exactly one `claimed` event. The distinct claim ids in 201 responses equal the CLAIM items created in the run. A replayed claim never returns a different claim.
3. **Need accounting.** For needs never reduced: `remaining + Σ qty(non-detached claims held/picked/delivered) = requested`, and `remaining ≥ 0`. Delivered claims never changed `remaining`.
4. **Expiry exactly once.** Every `expired` claim has exactly one `expired` event, and its stock (and need, if not detached) was returned exactly once (counts reconcile).
5. **No stuck holds.** 2 minutes after the last hold time, no claim has `status = held` and `expiresAt < now − 2 min`.
6. **Index consistency.** GSI2 `CLAIMS#active` contains exactly the held and picked claims (after eventual consistency settles).
7. **Idempotent writes (after P0-8).** S3-style replays of `POST /needs` and confirm created no extra needs and no doubled `received`.

---

## 5. Threat model (STRIDE) and OWASP API Top 10 (2023) check

### STRIDE

| Threat | Where | Today | Fix |
|---|---|---|---|
| **S**poofing a shelter | Telegram `/start <token>` | **Forgeable**: unkeyed hash of a public id | P0-5 |
| Spoofing a role | `x-dev-*` headers | Ignored unless `DEV_AUTH=1`; not set in infra | Hard-off in Lambda (P1-11) |
| Spoofing a shelter or point id | `custom:shelterId` / `custom:pointId` | Attribute missing; would be self-writable | P0-3 |
| **T**ampering with counts | `POST /needs` (inflation), confirm (double ADD), claim qty 1,000 | Possible | P1-6, P0-8, P1-5 |
| Tampering with the audit log | `EVENT#` items, writable by every Lambda role; 90-day TTL | Possible for a compromised function | P2 audit items |
| **R**epudiation | Who closed or edited a need | Events carry the type and ids but not the actor's sub | Add `by: sub` (opaque) to need/close/stock events |
| **I**nformation disclosure | `/vol/*` wildcard subscribe; volunteer subs on the board; lat/lon in query; chat-id hash pepper public | Possible | P1-8, P2, P1-12, P1-9 |
| **D**enial of service | Lambda concurrency 10 + an unthrottled function URL; SES quota exhaustion through open sign-up; stock hoarding | Easy | P0-1, P0-4, P1-5, P0-7 |
| **E**levation of privilege | Coordinator group membership | Admin-only (good). There is no approval for a new Telegram link | P0-5 |

### OWASP API Security Top 10 (2023) ([list](https://owasp.org/API-Security/editions/2023/en/0x11-t10/))

| Risk | Finding |
|---|---|
| API1 Broken object-level auth | **Mostly good.** `claim` uses the JWT `sub` as `volunteerId`, so a volunteer cannot claim for someone else. `markPicked` / `deliver` check `volunteerId = :me` in the condition. Confirm and close check shelter ownership, and `postNeed` with an `id` checks `shelterId`. **Gaps:** the Telegram token (P0-5) and self-writable custom attributes (P0-3). |
| API2 Broken authentication | The web app has no token (P0-2). Email-OTP capacity and open sign-up (P0-4). Tokens last 8 h and refresh tokens 30 days, which is fine. No MFA, which is acceptable for volunteers but should be required for the coordinator group (TOTP or passkey). |
| API3 Broken object-property-level auth / mass assignment | **Good.** Zod `strictObject` on every body rejects unknown fields (names, phones, `status`, `remaining`). Responses strip internal keys (`table.ts` `INTERNAL`). The board still exposes volunteer subs (P2). |
| API4 Unrestricted resource consumption | Stage throttle only, with no per-user or per-IP limits. HTTP APIs have no usage plans and WAF cannot attach. Add in-app per-`sub` token buckets on writes: a `RATE#<sub>#<minute>` item with `ADD` and condition `< N`, TTL 2 minutes, 1 WCU. Add per-hashed-IP limits on `/tokens`. Body is capped at 16 KB (good). Telegram voice length (P1-9). |
| API5 Broken function-level auth | **Good.** The per-route role table is checked before the handler runs. Coordinator close needs a reason. |
| API6 Unrestricted access to sensitive business flows | Hoarding stock with claims (P1-5). Fake needs through forged tokens (P0-5). Inflated needs (P1-6). |
| API7 SSRF | None. Outbound calls go only to fixed hosts (`api.telegram.org`, AWS). |
| API8 Security misconfiguration | CORS `*` (low risk with bearer tokens; tighten). No security headers on Amplify. `selfSignUpEnabled: true`. Table has no deletion protection. |
| API9 Improper inventory | `/vol/<id>/events`, `/claims/mine`, `/shelters/{id}/view` and `/coverage` are called by the web app but exist only locally or not at all (P1-4). |
| API10 Unsafe consumption of APIs | Telegram updates are authenticated with `X-Telegram-Bot-Api-Secret-Token` and a constant-time compare ([setWebhook secret_token](https://core.telegram.org/bots/api#setwebhook)), deduped on `update_id` and length-capped (500 characters). LLM output is validated: counts must trace back to written numbers. |

### Other checks

- **Secrets.** The Telegram token and webhook secret are SSM SecureStrings read once per container (good). Move the token-card HMAC key and `CHAT_KEY_PEPPER` there too. The AppSync API key in the web bundle is public by design: it only allows subscribing to `/board/*` counts. It expires in 300 days, so calendar the rotation.
- **Logging and PII.** API logs hold method, route template, status, ms and requestId (good). Telegram logs hold event names only. Keep API GW access logs free of `sourceIp` and query strings (lat/lon).
- **DPDP Act 2023** ([MeitY](https://www.meity.gov.in/data-protection-framework)). Beneficiaries appear only as counts, which is right. Personal data still held:
  - Cognito email addresses;
  - volunteer `sub`s tied to times and places (coverage `by`, claims; 30-60 day TTLs);
  - hashed Telegram chat ids;
  - free text sent to Bedrock in **us-east-1** (cross-border).

  Needed: a short notice and consent at onboarding (purpose: coordinating relief), a delete-my-account path (AdminDeleteUser plus purging that user's claims by GSI1 `VOL#<sub>`), stated retention, and a breach runbook. The DPDP Rules 2025 add breach intimation to the Board and to affected people, with obligations phasing in through 2027. Do not put lat/lon, names or phone numbers in URLs or logs.
- **Backup.** PITR is on (good, 35 days) and `RemovalPolicy.RETAIN` is set. Add `deletionProtection`. Add a pre-closure export (the Free plan account closes at 6 months or when credits run out).
- **Least-privilege IAM.** Lambdas are scoped to one table, the Bedrock policy to one model ARN, SSM to two parameters and the Scheduler `PassRole` to the scheduler service (good). Broad `grantReadWriteData` everywhere is the remaining gap (P2).
- **What WAF would add**, and why it is absent: in this account type WAF and CloudFront are unavailable, and HTTP APIs cannot take WAF at all. WAF would give per-IP rate-based rules (e.g. 100 requests per 5 minutes on `/tokens` and sign-up), AWS managed Core, Known-bad-inputs and IP-reputation rule groups, bot control, a geo-match "India only" rule, and protection of the Cognito hosted endpoints against credential stuffing and email bombing. The substitutes here are invite-only sign-up (P0-4), long keyed tokens (P0-5), route throttles (P0-7) and in-app per-`sub` / per-IP counters (API4).

---

## 6. Smoothness under failure

| Situation | Today | Target |
|---|---|---|
| End-to-end idempotency | Claim: outbox id = `claimId` → `ClientRequestToken` → claim-item guard (**solid**). Picked, delivered, close and stock: naturally idempotent. Needs and confirm: **not idempotent** | P0-8 |
| Client retries | Only on `online` or an app reopen. 409 `conflict` is treated as final | Timer with full-jitter backoff, `Retry-After`, 503 for contention (P1-1, P1-2) |
| Optimistic UI vs server truth | A queued claim shows "queued" (good). Server 409 reasons drive the UI, but a missing reason defaults to "stock" | Map 503 to "busy, retrying". Re-fetch `/runs` after any 409. Never show units as reserved until 201 |
| Clock skew | Server clock is authoritative (`now` in the Lambda). Scheduler rounds up to the minute. No sweeper | P1-7 sweeper. Client countdown uses the server `Date` offset (P2) |
| Bedrock down or throttled (200 RPM) | Replies with a generic error | Deterministic `numbers.ts` fallback, then "please type the numbers" (P1-9) |
| Transcribe down | Replies "voice empty" | Ask for text. Keep the voice note for up to 7 days (bucket lifecycle) for a manual retry |
| AppSync down | Polling is the default today | Keep polling as the fallback with backoff (P1-3) |
| Scheduler or expiry failure | DLQ and alarm, but held stock stays locked | Sweeper (P1-7) |
| Cold starts | arm64, minified, SDK external | No provisioned concurrency needed. Optional warm ping 9 PM-1 AM |
| Lambda throttling | Concurrency 10, so likely | P0-1 |
