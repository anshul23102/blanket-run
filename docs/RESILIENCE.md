# What happens when something fails

Written from the backend audit (`docs/AUDIT-PHASE-B-BACKEND.md`), the code, and the live checks on 20 Dec 2026. "Proof" is a test or a check you can repeat.

| If this fails | What the user sees | What the system does | Proof |
|---|---|---|---|
| Two volunteers claim the same blanket at once | One gets it, the other a clear "stock is gone" message | One DynamoDB transaction checks stock, need and claim; the loser changes nothing | `api/test/race.test.ts`; `scripts/race-aws.ts` on the real table |
| DynamoDB is busy (throttle or transaction conflict) | A short retry, then a normal result | API answers 503 with `Retry-After` instead of a 500; the phone retries with jitter | `api/test/phase-b-backend.test.ts` |
| The phone is offline or the call times out | The request waits in a local outbox and sends when back online; an "offline" banner shows | Retries with backoff, same idempotency key so a repeat is a no-op; a request that cannot send for 48 hours is set aside | `web/test` (outbox), Playwright offline checks |
| Open-Meteo is unreachable (cold check) | Tonight's cold level from the last stored night, marked old | The stored night is returned with `stale: true`, never a made-up value | `api/test/cold-check.test.ts` |
| The live weather feed fails | The "Delhi now" line shows nothing, or is marked old after 45 minutes | Each feed job is isolated; the failure is logged by name, not hidden | `api/test/feeds-handler.test.ts`, `web/test/conditions.test.ts` |
| One official feed (SACHET, DUSIB, air) fails | The other feeds still update | Jobs run separately; the failing one reports its error | `api/test/feeds-handler.test.ts` |
| Bedrock fails on a Telegram or WhatsApp message | "Could not read it, please try again" | Nothing is guessed and nothing is saved; the web app is not affected | `intake/test/telegram.test.ts` |
| AppSync (live push) is slow or down | Screens refresh on their next 20-second check | The push is best effort and cannot fail the stream batch | `api/test/fanout.test.ts` |
| A Lambda cold start fails | The next request works | A failed start is retried, not cached (the container is not poisoned) | `api/test/phase-b-backend.test.ts` |
| A claim's expiry schedule never fires | The hold still ends | A 5-minute sweeper expires overdue holds; failed events go to a dead-letter queue with an alarm | `api/test/*`, 5 alarms OK on 20 Dec |
| Telegram or WhatsApp redelivers a message | One reply, one saved need | Updates are de-duplicated; the need id comes from the idempotency key | `intake/test/telegram.test.ts`, `intake/test/whatsapp.test.ts` |
| An old build is cached on a phone | The demo button reloads the page once to fetch the new build | Chunk loads retry once, then reload once | `web/test/phase-c-robustness.test.ts` |
| Map tiles cannot load | A plain notice; the list under the map still shows every place | The map reports tile failure after three misses; places stay in the list | `web/src/components/map/MapCanvas.tsx` |

Not covered: a whole-region outage (single region), a Bedrock region failover, and load beyond what we measured (local tests; see the audit for numbers).

## Known limits found in the 20 Dec data audit
- **A coordinator's stock count overwrites the shelf figure** (`api/src/repo.ts` `putStock`). If a count is saved while claims are held and one of them then expires, the held quantity is added back on top of the physical count. Practice: count when few claims are held. Not changed on 20 Dec to avoid touching the live write path at the deadline. Fix after submission: a versioned conditional write that subtracts held claims.
- **Times use the device's clock zone**, not always IST (`web/src/i18n.tsx`). Correct on a phone set to India time, which is the intended user.
- **"Picked" claims do not expire** by design: the goods have left the point, so a volunteer who never delivers keeps them counted as on the road until a coordinator hands them back.
- **The cold level uses a +3 °C warm-bias adjustment** from one observed night (7.0 forecast vs 4.2 observed). It is labelled "adjusted colder" in the app; it is one data point, not a calibration.
- **The demo backend now follows the real API's stock rules** (found by the same audit): a redirected claim keeps its stock out until delivered, an expired claim cannot be delivered, and a zero, negative or fractional quantity is refused. `web/test/stock-conservation.test.ts` checks this.
