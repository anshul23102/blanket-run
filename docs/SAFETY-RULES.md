# Safety rules: what the code enforces, and the test that proves it

Each rule names where it lives and which test would fail if it broke. Rules marked *by process* are checked by hand or on the live site, not by a unit test.

| # | Rule | Enforced in | Proof |
|---|---|---|---|
| 1 | A blanket can be claimed only once: stock, need and claim are checked in one DynamoDB transaction. | `api/src/repo.ts` (claim) | `api/test/race.test.ts`; on the real table, `scripts/race-aws.ts` (20 Dec 2026: 50 attempts, 10 won, stock 0, 3,042 ms, test items cleaned up). |
| 2 | Counts only: no names, faces or identity numbers are stored about people who receive help. | data model in `core/src/types.ts` (a need is counts and flags) | `core/test/privacy.test.ts` (sensitive spots are blurred for everyone but coordinators). |
| 3 | Code ranks the needs; no AI is in the ranking. | `core/src/rank.ts` | `core/test/rank.test.ts` |
| 4 | The AI only reads a message. Every count it returns must be traceable to a number the caretaker wrote. | `intake/src/extract.ts`, `intake/src/numbers.ts` | `intake/test/extract.test.ts`; live model run in `intake/test/extract.live.test.ts` (needs credentials). |
| 5 | Nothing is saved from Telegram or WhatsApp until the caretaker taps Yes; a repeated tap or redelivery saves once. | `intake/src/telegram.ts` (`processUpdate`, `onCallback`), `intake/src/save-need.ts` | `intake/test/telegram.test.ts`, `intake/test/whatsapp.test.ts` |
| 6 | A chat that is not linked to a shelter gets a demo card and nothing is written. | `intake/src/telegram.ts` (`demoReply`) | `intake/test/h2-demo.test.ts` |
| 7 | Webhooks are authentic: Telegram's secret header, WhatsApp's HMAC signature. Anything else is 401 and does nothing. | `intake/src/telegram.ts`, `intake/src/whatsapp.ts` | `intake/test/telegram.test.ts`, `intake/test/whatsapp.test.ts` |
| 8 | Per-chat hourly limits, and a cap on the no-write demo, so the bot cannot be used to run up model cost. | `LIMITS` in `intake/src/telegram.ts` | `intake/test/telegram.test.ts` |
| 9 | No message text, phone number or chat id is logged. | `intake/src/telegram.ts` (`logSafe`), `api/src/http.ts` | `api/test/h2-log-privacy.test.ts` |
| 10 | A need that asks for more than a shelter's beds plus tonight's count is flagged for a coordinator to review, not silently accepted. | `core/src/capacity.ts` | `api/test/*`, `intake/test/telegram.test.ts` (over-capacity cases) |
| 11 | Simulated data is always labelled: "Simulated / Demo" in the app, never passed off as a live reading. | `web/src/lib/temperature.ts`, `web/src/lib/conditions.ts` | `web/test/temperature.test.ts`, `web/test/conditions.test.ts` |
| 12 | An old reading is marked old, never shown as current (live weather after 45 minutes; the night level when the forecast could not be fetched). | `web/src/lib/conditions.ts`, `api/src/cold-check.ts` | `web/test/conditions.test.ts`, `api/test/cold-check.test.ts` |
| 13 | An official alert can raise the cold level, never lower it. | `api/src/feeds/sachet.ts`, `api/src/cold-check.ts` | `api/test/feeds-sachet.test.ts`, `api/test/wave2a-coldcheck.test.ts` |
| 14 | Security headers and a strict content policy on every page (scripts only from the app; connections only to the API, sign-in and map tiles). | `infra/lib/blanket-run-stack.ts` (Amplify headers) | by process: `curl -I` on the live site; `infra/test/stack.test.ts` checks the stack. |
| 15 | The app never places a call: it opens the phone's own dialer. | `tel:` links in the web app | by process (documented in the README and shown in the video). |
| 16 | Every user-visible string passes the copy rules (sentence case, Hindi punctuation, gender-neutral verbs). | `scripts/copy-lint.ts` | `scripts/copy-lint.test.ts` |

Known gaps (also in the README and AS-BUILT): there is no per-caller rate limit or web application firewall, sign-in has no multi-factor option, and the map's live layer needs a coordinator sign-in.
