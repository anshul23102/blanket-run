# Audit phase 3: how the stack connects (local only)

Date: 2026-12-20. Method: DynamoDB Local (:8000, in-memory) + `api/src/local-server.ts` (:3001), seeded with `scripts/seed.ts`
(383 shelters, 6 points, 15 needs, 11 clusters). Real API driven with curl and in-process scripts; web run in a Vite dev server
on :5199 with `VITE_API_URL=http://localhost:3001` (live mode, dev x-dev-* headers) and walked in a browser. No AWS, Bedrock, Polly or
Telegram calls. All processes started here were stopped by PID; the other Vite on :5173 was not mine and was left running.
No personal data in any output: ids and counts only.

## Bugs found

| # | Severity | Bug | Evidence | Status |
|---|----------|-----|----------|--------|
| 1 | Critical (live mode) | Web `POST /needs` body did not match the API. Web sent `{requested, remaining, source}`; the API schema is strict `{counts, source: app\|token}`. Every shelter "send need" (and edit) in live mode was rejected with 400 (`counts` missing, `requested`/`remaining` unrecognised). Demo mode hid it. | curl with the web's shape: `400 invalid_request`. In the browser, `api.postNeed(...)` now returns `sent` and the need appears in `/shelters/S003/view`. | FIXED: `web/src/wire.ts` maps the body at send time (outbox entries queued by an older build also go out right). Test `web/test/wire.test.ts`. |
| 2 | Medium | Editing a need replaced `requested` but kept the old `remaining` for items the shelter dropped. A shelter that edits "10 blankets, 6 socks" to "4 blankets" still showed 6 socks needed (and volunteers could still claim them). | Local: after edit `remaining` still held `jacket_adult:12, cap:12, ...` while `requested` had only `blanket`. | FIXED in `api/src/http.ts` `postNeed`: items present before and missing now go to 0 (`reduceNeed` then also redirects claims on them). Test added to `api/test/wave1a-http.test.ts`. |
| 3 | Medium | Local server CORS allowed only GET/POST/OPTIONS, so `DELETE /me` ("delete my data") failed preflight in a browser against the local API; `x-client-at` was also missing. Production API Gateway CORS already allows DELETE. Also only :5173 could call the local API. | Code read; after fix `deleteMe()` returned true from the browser. | FIXED (dev server only): `DELETE` and `x-client-at` allowed; optional `DEV_ALLOWED_ORIGINS` env for another Vite port. |
| 4 | Medium (dev only) | In a dev build against the local server the web never sent `x-dev-shelter` / `x-dev-point`, so caretaker (`POST /needs`, confirm) and point (`POST /stock`) writes always got 403 locally. In production the Cognito token carries `custom:shelterId/pointId`, so not affected. | Code read of `http-transport.ts`; after fix needs/stock writes succeed in the browser. | FIXED: dev branch of `http-transport.ts` reads the app's own `br-my-shelter` / `br-my-point` keys. |
| 5 | Low | `core/test/nearby.test.ts` failed `tsc` (hospital fixtures lacked `name`), so `tsc` for the core workspace was red. | `tsc -p core`: TS2345. | FIXED (test fixture only). |
| 6 | Medium, NOT fixed | Street-cluster work has no live wiring. The API has `GET /clusters` and `POST /clusters/{id}/coverage`, but the web never calls either. In live mode `/runs` only returns shelter needs, so the cluster "quiet mode" run in `Runs.tsx` can only appear in demo mode. Coverage is only listed (`GET /coverage`), never created, from the web. Sightings (`POST /clusters/{id}/sighting`) are wired. | grep of `web/src` for `/clusters` and `coverage`; mock-only cluster runs in `mock.ts`. | Not fixed (needs UI design, not a small fix). If the pitch claims "street cluster coverage", it is demo-only in the live build. |
| 7 | Low, NOT fixed (latent) | If a cluster run ever reaches live `delivered`, the web sends `{asleep, woke, by}` but the API route is strict `{}`: 400. Unreachable today because of #6. | curl: `400 Unrecognized keys`. | Not fixed; goes away with #6. |
| 8 | Medium, NOT fixed | No UI for `POST /needs/{id}/approve`. Needs over 2x shelter capacity (or people over 1.5x) are held with `needsReview` and hidden from volunteer runs until a coordinator approves. The web has no approve button, so a flagged need stays hidden. | Local: need of 9000 blankets was `needsReview: true`, absent from `/runs`; after a curl approve it appeared. | Not fixed. Either add a button or mention it in the runbook. |
| 9 | Low, NOT fixed | Telegram intake saves needs through `repo.upsertNeed` without the over-capacity `needsReview` check that the HTTP path applies (capped only by extraction `MAX_COUNT` 2000). | `intake/src/save-need.ts` vs `api/src/http.ts` `postNeed`. | Fixed (core/src/capacity.ts shared by intake). |
| 10 | Info | Claim 409 reasons `too_many_active` / `duplicate` / `stock` all show the same "taken/full" toast in the web (`ClaimOutcome` conflict). Behaviour correct, message less precise. | `Runs.tsx` conflict branch. | Not fixed. |

## Wired correctly (verified)

Routes the web calls, each exists in `api/src/http.ts` with the same method, path, role and payload (after #1):
`GET /night` (public), `/board` (coordinator), `/runs` (volunteer; lat/lon rounded), `/claims/mine`, `/vol/{id}/events` (own id only),
`/shelters/{id}/view` (own shelter or coordinator), `/feeds/current`, `/rescue-vans`, `/coverage`, `/tokens` (coordinator), `/tokens/{code}` (public),
`POST /claims`, `/claims/{id}/picked`, `/claims/{id}/delivered`, `/needs`, `/needs/{id}/confirm`, `/needs/{id}/close`, `/stock/{pointId}`,
`/clusters/{id}/sighting`, `/refusals`, `DELETE /me`. Idempotency key (outbox id) is sent on every write and used by the API.
API routes with no web caller: `POST /needs/{id}/approve` (#8), `GET /clusters`, `POST /clusters/{id}/coverage` (#6).

Behaviour driven against the real local API:
- Claim: 201; replay of same claimId returns the same claim (idempotent); pick, deliver, repeat of each: idempotent 200. Need `remaining` and point stock drop on claim and stay correct after delivery.
- Double claim, same bundle: second claimer gets `409 need_filled`. 8 simultaneous claimers of 20 on a 42 need: exactly 2 won (201), 6 got 409; need and stock consistent.
- Another volunteer picking my claim: 403. Max 3 active claims: fourth gets `409 too_many_active`.
- Reduce need mid-route (owning shelter): claim becomes `redirected`, `/vol/{me}/events` returns the redirect with a new run; another volunteer reading it gets 403.
- Hold expiry: sweeper run with a clock 3 h ahead expired the hold, stock and need were restored, a later `picked` gave 409.
- Stock: right point 200 and visible on `/board`; wrong point 403; negative or unknown item 400; unknown point 404.
- Shelter request: create, replay with same idempotency key (same need id), over-capacity need flagged, confirm received (owner only), close (coordinator needs a reason, 400 without), claim on closed need 409 `need_closed`.
- Auth: no token 401; wrong role 403 (volunteer on `/board`, coordinator on `/runs`, wrong shelter id, wrong point id); unknown path 404; wrong method 405; unknown body keys 400.
- Web in live mode (:5199): Needs, Runs, Stock, Dashboard, Shelter all render real API data. Zero console errors, zero failed (>=400) requests. Claim, picked, delivered, stock put, need post, shelter view, my claims, board and delete-me all succeeded from the browser code path.
- Infra (read, not synthesised): env vars used by api/intake (`TABLE_NAME`, `TOKEN_KEY_PARAM`, `SCHEDULER_*`, `SCHEDULE_GROUP`, `APPSYNC_EVENTS_URL`, `ANALYTICS_BUCKET`, `DATA_DIR`, `CLAIM_HOLD_MINUTES`, Telegram/Bedrock/Voice params) are all set in `infra/lib/blanket-run-stack.ts`; routes `/night`, `/tokens/{code}` public, everything else behind the Cognito JWT authorizer with a `/{proxy+}` GET/POST/DELETE; CORS allows DELETE and `x-client-at`; Cognito client exposes `custom:shelterId/pointId` in the ID token; IAM covers table, SSM token key, scheduler, Bedrock/Transcribe/Polly for the Telegram function only. `/night` is polled every 10 min per client, so the 20 rps route throttle is not at risk.
- Intake: its tests pass (secret-token check with `timingSafeEqual`, update_id dedupe, idempotent need save).

## Could NOT verify

- Real Cognito sign-in, JWT authorizer, `cognito:groups` claim shapes, and the custom attributes in a real token (local uses x-dev headers).
- API Gateway throttles and 429 / `Retry-After` behaviour, DynamoDB Streams to fanout Lambda, EventBridge Scheduler expiry, AppSync Events (the web polls; local redirects use the in-process publisher). The sweeper and expiry logic were tested in-process only.
- `cdk synth` / deploy: not run (cdk.out exists; infra unit tests pass in the root run). Bedrock extraction, Transcribe, Polly, Telegram delivery: not called.
- Real mobile/offline behaviour (airplane mode, outbox replay) was not exercised in a browser; only covered by the existing unit tests.
- The one port-5173 Vite server belongs to someone else; the web e2e (Playwright) suite was not run.

## Gates (final)

- `tsc --noEmit`: core, api, intake, web, infra all clean.
- Root `npx vitest run` (with DynamoDB Local up): 82 files passed, 1 skipped; 1230 passed, 1 skipped (the skipped one is the live Bedrock test).
- `npm run build -w web`: OK (PWA precache 81 entries).

## Files changed

- `api/src/http.ts` (postNeed zero-fill)
- `api/src/local-server.ts` (dev CORS: DELETE, x-client-at, DEV_ALLOWED_ORIGINS)
- `web/src/api.ts` (send maps body through `wireBody`)
- `web/src/wire.ts` (new)
- `web/src/http-transport.ts` (dev-only x-dev-shelter / x-dev-point)
- `web/test/wire.test.ts` (new)
- `api/test/wave1a-http.test.ts` (one test appended)
- `core/test/nearby.test.ts` (fixture `name` fields)
- `docs/AUDIT-PHASE3.md` (this file)
