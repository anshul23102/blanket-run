# Local load test

What it proves: **correctness under concurrency** (no oversell, no duplicate claims, stock and claims reconcile).
What it does not prove: **AWS throughput**. These runs use the local dev server (one Node process) and DynamoDB Local
(one in-memory JVM). There is no API Gateway throttle, no Lambda cold start or concurrency limit, no network, and the
client and server share one laptop. Treat the latencies as relative, not as a forecast. The AWS run (research/09 section 3,
a separate `-c stage=load` stack, never with `DEV_AUTH`) is still to do.

## How to run

```
bash scripts/ddb-local.sh &                    # DynamoDB Local on :8000 (the runner starts it if the jar is present)
ulimit -n 4096                                 # 800 sockets
npx tsx scripts/loadtest/run.ts                # all three scenarios, 30 s steady   (npm run loadtest)
npx tsx scripts/loadtest/run.ts --scenarios burst,storm
npx tsx scripts/loadtest/run.ts --duration 60 --out results.json
npx tsx scripts/loadtest/check-invariants.ts <table> [initial.json]   # the checker on its own
```

Each scenario gets a fresh table and a fresh server process, so numbers are not shared. The load generator is
`autocannon` (root devDependency); percentiles are exact, computed from every response time.
After each scenario `scripts/loadtest/check-invariants.ts` scans the table and exits non-zero on any violation. The checker
is itself tested (`api/test/loadtest-invariants.test.ts`: it must catch a negative stock, an unreconciled count, a counter over
the cap and a claim applied twice).

## Invariants checked

1. Zero oversell: no stock or need count below 0.
2. Stock reconciles: `available + units in live claims (held, picked, delivered, redirected) == initial stock`.
3. Needs reconcile: `requested - remaining == units in non-expired claims`.
4. Zero duplicate claims: exactly one `claimed` event per claim, one claim item per event.
5. Each volunteer's active counter equals their live claims and never exceeds 3.

## Results (19 Dec 2026, Apple M2, Node 26, DynamoDB Local, `READ_CACHE_MS=4000` like Lambda)

All three scenarios: **all invariants hold**.

### steady (30 s, the three groups at the same time)

| Group | Requests | Rate | p50 | p95 | p99 | Statuses |
|---|---|---|---|---|---|---|
| 800 volunteers, `GET /runs?lat&lon`, If-None-Match, 3 polls / 20 s each | 3,600 | 119.7/s | 101 ms | 121 ms | 125 ms | 200 x120, 304 x3,480 (97%) |
| 150 shelters, `GET /shelters/{id}/view` (no ETag in this run) | 240 | 8.0/s | 87 ms | 105 ms | 147 ms | 200 x240 |
| 50 coordinators, `GET /board`, If-None-Match, 1 poll / 20 s each | 90 | 3.0/s | 102 ms | 127 ms | 174 ms | 200 x3, 304 x87 |

Setup: 150 open needs, 6 collection points with stock. The data does not change during the run, so 304 is the common answer;
a 304 still computes the whole response (the ETag is a hash of the body), so the saving is bandwidth, not server CPU.
The 100 ms floor is mostly `rankRuns` over 150 needs on one thread plus 800 open sockets on the same machine; it did not grow
over the 30 s.

### burst: 200 claims on one stock item (stock 100, need wants 500)

| Requests | Rate | p50 | p95 | p99 | Result |
|---|---|---|---|---|---|
| 200 (200 connections, all at once) | 196/s | 307 ms | 431 ms | 445 ms | 201 x100, 409 `stock` x100, 503 x0 |

Exactly the 100 units in stock were handed out; the other 100 were told "stock". No 503 (busy) was needed, so the 3 s claim
budget was not exercised; a 503 retry loop (same claimId) is built into the runner for when it is.

### storm: retries with repeated idempotency keys

| Stage | Requests | Rate | p50 | p95 | p99 | Result |
|---|---|---|---|---|---|---|
| 60 claimIds x 10 sends | 600 | 595/s | 59 ms | 194 ms | 203 ms | 201 x600; exactly 60 claims, 60 `claimed` events, stock down by exactly 120 |
| 30 need POSTs (`idempotency-key`) x 10 sends | 300 | 296/s | 96 ms | 499 ms | 680 ms | 201 x300; exactly 30 needs and 30 `need_created` events |
| 1 confirm (`idempotency-key`) x 10 sends | 10 | 10/s | 14 ms | 16 ms | 16 ms | 200 x10; `received.blanket` = 7, applied once |

## Not covered yet

* AWS: API Gateway throttles (stage 300/600, claims 100/300), Lambda concurrency (default quota 10), DynamoDB on-demand
  burst, cold starts. Run the same scenarios with k6 or autocannon against a load stack.
* Mixed read/write steady state (claims and deliveries while 800 volunteers poll), and expiry/redirect under load.
* A 503 (busy) storm: needs more contention on one item than one local process produces.
