# 04 - AWS Architecture for Blanket Run

Researched 2026-12-18 against current AWS docs (URLs inline). Constraints: one student, 48 hours, AWS **Free plan** account ($100-200 credits; no Organizations, Control Tower or IAM Identity Center, since joining an Organization converts the account to a paid plan). Items marked **VERIFY** were not fully confirmed in the docs and need checking in the console in the first hour.

---

## 0. Recommended architecture (TL;DR)

**Home region: `ap-south-1` (Mumbai)** for everything, because it is close to Delhi and keeps data in India. The one exception is Bedrock: call it in **`us-east-1`** with a plain model ID (an in-Region call, not a cross-Region inference profile). Mumbai has no in-Region on-demand Nova models.

| # | Service | Why (one line) |
|---|---|---|
| 1 | **DynamoDB** (one table, on-demand, Streams on, TTL on) | Conditional writes and `TransactWriteItems` make "no double claim" and "stock never negative" hold inside the database, not in app code. The always-free allowance covers a hackathon. |
| 2 | **AWS Lambda** (Node.js 22 / TypeScript) + **Powertools for AWS Lambda** | Serverless costs nothing at idle. Powertools adds idempotency, structured logs, metrics, tracing and cached SSM reads in a few lines. |
| 3 | **API Gateway HTTP API** + Cognito JWT authorizer | The cheapest and simplest REST front door. The JWT authorizer is built in, and there are per-route throttles. |
| 4 | **EventBridge Scheduler** (one-time schedules, `ActionAfterCompletion: DELETE`) | Fires "claim expired, release stock" at the exact minute. DynamoDB TTL can lag by days. Scheduler gives 14M free invocations a month. |
| 5 | **DynamoDB Streams to a fan-out Lambda** | One place turns data changes (stock, need met, claim expired) into live pushes and "redirect volunteer" events. |
| 6 | **AWS AppSync Events** (pub/sub channels over WebSocket) | Live board and phone updates with no connection table to manage. Lambda publishes over HTTP. Clients fall back to polling. |
| 7 | **Amazon Cognito user pool, Essentials tier**: email OTP (passwordless) + groups `coordinator` / `volunteer` / `shelter` | 10,000 MAU free. Email OTP avoids India SMS DLT registration, which cannot be done in 48 hours. |
| 8 | **Telegram bot: Lambda function URL** (auth NONE) + `X-Telegram-Bot-Api-Secret-Token` check | Zero cost and zero API Gateway config. The secret header proves the request came from Telegram. |
| 9 | **SSM Parameter Store** (SecureString, standard tier) | Holds the bot token at no charge. Secrets Manager would add $0.40 per secret per month for no benefit here. |
| 10 | **Amazon Bedrock, Amazon Nova Lite** (`amazon.nova-lite-v1:0`, us-east-1, Converse API with forced tool use) | Turns Hindi or Hinglish text into strict JSON. Invocable in-Region in us-east-1 with no inference profile. Costs a fraction of a paisa per call. |
| 11 | **Amazon Transcribe** (batch, `hi-IN`, OGG input) | Telegram voice notes are OGG/Opus, which Transcribe accepts. Shelter staff can speak instead of type. |
| 12 | **Amazon Polly**, voice `Kajal` (neural, bilingual hi-IN/en-IN), with `Aditi` (standard) as fallback | Spoken Hindi confirmations for low-literacy users. |
| 13 | **S3** (voice-note bucket with a 7-day lifecycle; PWA assets) | Transcribe reads from S3. Lifecycle deletion keeps personal audio short-lived. |
| 14 | **Amplify Hosting** (PWA) | Git push deploys, HTTPS and a CDN in about 10 minutes. S3 + CloudFront is the fallback. |
| 15 | **Leaflet + OpenStreetMap tiles** (Amazon Location optional) | No extra AWS bill or auth wiring. Routing is a "Navigate" deep link plus haversine distance. |
| 16 | **AWS CDK (TypeScript)**, one stack | Same language as the PWA and Lambdas. L2 constructs, `cdk watch --hotswap`, and the infrastructure doubles as documentation for judges. |
| 17 | **CloudWatch** alarms + **SQS DLQs** + **X-Ray** (via Powertools Tracer) + **AWS Budgets** | An ops story judges can see, mostly inside free allowances. |
| 18 | **Cedar** (open-source policy language, evaluated in-Lambda via `@cedar-policy/cedar-wasm`) | Readable rules for "who may close or edit a need" at no service cost. Stretch goal. |

```
                          ┌──────────────────────── Telegram (Hindi text / voice) ───────────────────────┐
                          │                                                                               │
 Shelter staff ──Telegram─┤ webhook POST + X-Telegram-Bot-Api-Secret-Token                                │
                          ▼                                                                               │
                ┌───────────────────┐  voice  ┌─────────┐   ┌──────────────────┐                          │
                │ Lambda fn URL     │────────▶│ S3 voice│──▶│ Transcribe hi-IN │──┐                       │
                │ tg-webhook        │         └─────────┘   └──────────────────┘  │ text                  │
                │ (SSM: bot token)  │◀──────────────────────────────────────────────┘                       │
                │                   │──Converse(toolChoice)──▶ Bedrock Nova Lite (us-east-1)              │
                │                   │──Polly Kajal (hi-IN) ──▶ voice reply ─────────────────────────────────┘
                └────────┬──────────┘
                         │ PutNeed (conditional)
 Volunteer PWA ──HTTPS──▶│
 Coordinator PWA         ▼
 (Amplify Hosting) ┌──────────────────┐ JWT ┌────────────────────┐  TransactWriteItems  ┌─────────────────────┐
   │   ▲           │ API GW HTTP API  │────▶│ Lambda: api        │─────────────────────▶│ DynamoDB single tbl │
   │   │           │ Cognito authorizer│     │ claim/pickup/deliver│  + CreateSchedule    │  Streams ON, TTL ON │
   │   │           └──────────────────┘     └────────┬───────────┘                      └─────────┬───────────┘
   │   │                                             │ one-time schedule (expiresAt)              │ stream
   │   │                                             ▼                                            ▼
   │   │                                   ┌────────────────────┐   conditional release  ┌──────────────────┐
   │   │                                   │ EventBridge        │──────────────────────▶ │ Lambda: expire   │
   │   │                                   │ Scheduler (DLQ)    │                        └──────────────────┘
   │   │                                   └────────────────────┘                        ┌──────────────────┐
   │   └──────── WebSocket subscribe ── AppSync Events (channels /board, /vol/{id}) ◀────│ Lambda: fanout   │
   │                                                                                     │ (redirects, rank)│
   └── poll GET /board every 20 s when the socket is down (2G / captive Wi-Fi) ──────────└──────────────────┘
   EventBridge Scheduler (cron, hourly) → Lambda: cold-rank (fetches tonight's min temp per shelter, writes SCORE)
```

---

## 1. DynamoDB design

### 1.1 Entities and single-table key schema

Table `BlanketRun`: `PK` (S), `SK` (S), on-demand capacity, Streams `NEW_AND_OLD_IMAGES`, TTL attribute `ttl`.

| Entity | PK | SK | Key attributes |
|---|---|---|---|
| Collection point | `POINT#<pointId>` | `META` | name, lat, lng, geohash5, `available` (N), `reserved` (N), `version` (N) |
| Bundle (optional, discrete) | `POINT#<pointId>` | `BUNDLE#<bundleId>` | qty, `status` AVAILABLE\|CLAIMED\|PICKED\|DELIVERED, claimId, `expiresAt` (N, epoch s) |
| Shelter | `SHELTER#<shelterId>` | `META` | name, lat, lng, capacity, tgChatId, `version` |
| Need (tonight) | `SHELTER#<shelterId>` | `NEED#<yyyymmdd>` | `needed` (N), `remaining` (N, open units not yet pledged), `status` OPEN\|MET\|CLOSED, `version` |
| Claim | `CLAIM#<claimId>` | `META` | volunteerId, pointId, shelterId, needSk, qty, `status` CLAIMED\|PICKED\|DELIVERED\|EXPIRED\|CANCELLED\|REDIRECTED, `expiresAt`, scheduleName, `version`, `ttl` (30 days after closure, for cleanup only) |
| Idempotency record | `IDEM#<key>` | `IDEM` | result hash, `ttl` (24 h); written by Powertools Idempotency |
| Volunteer | `USER#<sub>` | `META` | name, phone (optional), lastLat/lng |
| Telegram dedupe | `TGUPD#<update_id>` | `TGUPD` | `ttl` (2 days) |
| Cold score | `BOARD#<yyyymmdd>` | `SCORE#<zero-padded score>#<shelterId>` | tempMin, need remaining, rough count |

GSIs (on-demand, project only what the board needs):

| GSI | PK | SK | Serves |
|---|---|---|---|
| `GSI1` | `GSI1PK = SHELTER#<id>#ACTIVE` (set on claims only while CLAIMED/PICKED; removed after) | `GSI1SK = <expiresAt>` | "Which volunteers are en route to shelter X?" (redirect fan-out). A sparse index. |
| `GSI2` | `GSI2PK = VOL#<sub>` | `GSI2SK = <createdAt>` | "My claims" on the volunteer phone. |
| `GSI3` | `GSI3PK = GEO#<geohash5>` | `GSI3SK = POINT#<id>` | Collection points near me (query 9 neighbouring geohash cells). |

The board query is `Query PK = BOARD#20261218`, `ScanIndexForward=false`, which returns shelters ranked by cold score in one read.

### 1.2 Invariants and how DynamoDB enforces them

| Invariant | Mechanism |
|---|---|
| Two volunteers never claim the same bundle | Conditional `Update` on the bundle: `status = AVAILABLE` (or an expired claim) |
| Stock never negative | `available >= :q` condition in the same transaction as the decrement |
| A shelter is never over-pledged | `remaining >= :q AND status = OPEN` on the NEED item, in the same transaction |
| A double-tap or retry never makes two claims | Client-generated `claimId` (UUIDv7) + `attribute_not_exists(PK)` on the claim Put + `ClientRequestToken` on the transaction + Powertools idempotency |
| A stale screen never overwrites newer data (edits to needs, shelters) | Optimistic lock: `version = :expected`, then `SET version = version + 1` |

### 1.3 Claim, as one `TransactWriteItems` (up to 100 actions, all or nothing; costs 2x WCU)

`ClientRequestToken = claimId`. Within 10 minutes, retries with the same token are no-ops, and the same token with different parameters raises `IdempotentParameterMismatch`. Source: [TransactWriteItems API](https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_TransactWriteItems.html), [transactions how-it-works](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html).

```
1) Update  PK=POINT#p  SK=META
   UpdateExpression:    SET available = available - :q, reserved = reserved + :q, version = version + :one
   ConditionExpression: available >= :q

2) Update  PK=SHELTER#s  SK=NEED#20261218
   UpdateExpression:    SET remaining = remaining - :q, version = version + :one
   ConditionExpression: #status = :open AND remaining >= :q

3) Put     PK=CLAIM#c  SK=META   {volunteerId, pointId, shelterId, qty, status=CLAIMED,
                                  expiresAt=:exp, GSI1PK=SHELTER#s#ACTIVE, GSI1SK=:exp,
                                  GSI2PK=VOL#u, GSI2SK=:now, version=1}
   ConditionExpression: attribute_not_exists(PK)

4) (Discrete bundles only) Update PK=POINT#p SK=BUNDLE#b
   UpdateExpression:    SET #status = :claimed, claimId = :c, expiresAt = :exp
   ConditionExpression: #status = :available OR (#status = :claimed AND expiresAt < :now)

5) (Optional) ConditionCheck PK=USER#u SK=META
   ConditionExpression: attribute_not_exists(activeClaim)   -- one active claim per volunteer
   (or make it an Update that SETs activeClaim = :c)
```

Notes:
- Condition expressions cannot do arithmetic (`remaining - :q >= 0` is not allowed). That is why the design stores `remaining` and `available` as precomputed counters and compares them with `>= :q`.
- When the transaction fails, read `CancellationReasons[i].Code == "ConditionalCheckFailed"` to tell the user why: index 0 means "out of stock", 1 means "need already met", 2 means "duplicate claim, return the existing one", 3 means "someone else got it".
- After success, call `scheduler:CreateSchedule` (section 1.5). If that call fails, the lazy-expiry rule below still keeps the system correct.

### 1.4 The other state transitions (all conditional)

```
Pickup   Update CLAIM#c  SET #status=:picked, pickedAt=:now, version=version+:one
         COND  #status=:claimed AND volunteerId=:me AND expiresAt >= :now AND version=:v
         + Update POINT#p SET reserved = reserved - :q  COND reserved >= :q     (transaction)
         → DeleteSchedule (or let it fire and no-op)

Deliver  Update CLAIM#c  SET #status=:delivered … COND #status=:picked AND volunteerId=:me
         + Update NEED   SET delivered = if_not_exists(delivered,:zero) + :q
         (transaction; when remaining=0 and nothing is en route, set NEED status=MET)

Expire   (Scheduler target Lambda, and also lazily on any read)
         Transaction:
           Update CLAIM#c SET #status=:expired REMOVE GSI1PK
                  COND #status=:claimed AND expiresAt <= :now
           Update POINT#p SET available=available+:q, reserved=reserved-:q COND reserved >= :q
           Update NEED    SET remaining=remaining+:q  COND #status <> :closed
         ConditionalCheckFailed means the claim was already picked up or cancelled: a safe no-op. Expiry is idempotent by construction.

Redirect (need met by someone else while you are en route)
         Update CLAIM#c SET shelterId=:newS, #status=:claimed, GSI1PK=:newActive, version=version+:one
         COND version=:v AND #status IN (:claimed, :picked)
         + Update NEED(old) remaining += q ; Update NEED(new) remaining -= q COND remaining >= :q
```

### 1.5 Claim expiry: TTL or EventBridge Scheduler?

| | DynamoDB TTL | EventBridge Scheduler one-time schedule |
|---|---|---|
| Timing | Best effort. Deletes "typically within a few days" of expiry ([TTL docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/howitworks-ttl.html)). Expired items stay readable until deleted. | Fires at `at(yyyy-mm-ddThh:mm:ss)`, minute granularity, with an optional flexible window. |
| Action | Only deletes the item (the stream shows a `REMOVE` from `dynamodb.amazonaws.com`) | Invokes Lambda (or SQS, Step Functions…) with a JSON payload of up to 256 KB |
| Cost | Free | 14M invocations a month free, then $1.00 per million ([pricing](https://aws.amazon.com/eventbridge/pricing/)) |
| Limits | none | 10M schedules per Region (completed ones count, so use `ActionAfterCompletion: DELETE`); CreateSchedule 5,000 TPS in ap-south-1; invocation throttle 1,000 TPS; per-schedule 10 TPS ([quotas](https://docs.aws.amazon.com/scheduler/latest/UserGuide/scheduler-quotas.html), [auto-delete blog](https://aws.amazon.com/blogs/compute/automatically-delete-schedules-upon-completion-with-amazon-eventbridge-scheduler)) |

**Decision: use all three layers.**
1. **Source of truth is `expiresAt` on the claim.** Every read treats `status=CLAIMED AND expiresAt < now` as expired, and the bundle condition in 1.3 step 4 lets a new claim take an expired one. Correctness never depends on a timer.
2. **EventBridge Scheduler** creates one schedule per claim. Use name `claim-<claimId>`, group `claims`, `ScheduleExpressionTimezone: Asia/Kolkata`, `FlexibleTimeWindow: OFF`, `ActionAfterCompletion: DELETE`, `RetryPolicy {MaximumRetryAttempts: 3}`, and an SQS `DeadLetterConfig`. It runs the Expire transaction, so counters come back on time and the stream pushes "stock is back" to the board.
3. **TTL** is used only for garbage collection: closed claims after 30 days, idempotency records, and Telegram dedupe items.

Suggested claim window: 45 minutes (Delhi traffic). On pickup, extend `expiresAt` to deliver-by plus 3 hours with a new schedule.

### 1.6 DynamoDB Streams for live updates

- An event source mapping runs the `fanout` Lambda with `FilterCriteria` so it only sees relevant records, for example `{"dynamodb":{"Keys":{"SK":{"S":[{"prefix":"NEED#"}]}}}}` OR `CLAIM#` OR `POINT#…META`. Filtered-out records are not billed as invocations.
- `fanout` does three things:
  - (a) Publishes compact deltas to AppSync Events channels `/board/<date>` and `/vol/<sub>`.
  - (b) When a NEED moves to `remaining == 0` or `MET`, queries `GSI1 SHELTER#s#ACTIVE` and, for each en-route claim, computes the next-coldest open shelter near the volunteer's location (from `BOARD#date`). It then publishes a redirect offer to `/vol/<sub>` and sends a Telegram/Polly message if the volunteer is linked.
  - (c) Recomputes the board score row.
- Reliability: `BisectBatchOnFunctionError: true`, `MaximumRetryAttempts: 3`, an on-failure destination to SQS, and `ReportBatchItemFailures` via Powertools `BatchProcessor`.
- Stream reads by Lambda triggers are free ([DynamoDB pricing](https://aws.amazon.com/dynamodb/pricing/on-demand/)).

---

## 2. Real-time updates: pick **AppSync Events**, with polling as the safety net

| Option | Build effort (solo, 48 h) | Cost | Notes |
|---|---|---|---|
| API Gateway WebSocket API | High: `$connect`/`$disconnect` routes, a connections table, `PostToConnection` fan-out loop, stale-connection cleanup, custom auth on `$connect` | $1/M messages + $0.25/M connection-minutes | Full control, but you write the pub/sub yourself |
| AppSync GraphQL subscriptions | Medium-high: needs a schema and resolvers, and subscriptions only fire on mutations made through AppSync | $2/M real-time updates | Overkill unless the whole API is GraphQL |
| **AppSync Events** | **Low**: define namespace `board` and `vol`, clients `subscribe('/board/*')`, Lambda does an HTTP POST to publish. Cognito, API-key or IAM auth per namespace | $1/M event API operations, $0.08/M connection-minutes; free tier 250k updates + 600k connection-minutes per month in the first 12 months ([pricing](https://aws.amazon.com/appsync/pricing/), [docs](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-welcome.html)) | Managed fan-out, no connection table. Amplify JS has `events.connect()` |
| Polling | Trivial | API GW + Lambda + DynamoDB reads | Works on 2G and captive portals where WebSockets die |

**Decision: AppSync Events as the primary channel.** Lambda publishes after every stream change. The PWA subscribes with the user's Cognito token: coordinators on `/board/*`, volunteers on `/vol/<sub>`. **Polling `GET /board?since=<version>` every 20 s** is built in from hour one as the fallback, because volunteers on cheap Android phones with flaky Jio/Airtel data will drop sockets. Since the board reads a single partition, polling stays cheap. On the Free plan, AppSync availability is **VERIFY** (create the API in the first hour). If it is blocked, polling alone is an acceptable demo.

---

## 3. Bedrock on a Free plan account

### 3.1 What you can invoke **without** an inference profile (from the model cards, Dec 2026)

| Model | Model ID | us-east-1 in-Region | ap-south-1 in-Region | Tool use | Native "structured outputs" |
|---|---|---|---|---|---|
| Amazon Nova Micro (text only) | `amazon.nova-micro-v1:0` | **Yes** | No (Geo profile only) | Yes | No |
| **Amazon Nova Lite** (text/image/video) | `amazon.nova-lite-v1:0` | **Yes** | No (APAC Geo only) | Yes | No |
| Amazon Nova Pro | `amazon.nova-pro-v1:0` | **Yes** | No | Yes | No |
| Amazon Nova 2 Lite | n/a | **No** (Geo/Global only) | No (Global only) | | |
| Claude Haiku 4.5 | `bedrock-runtime` needs `us.`/`global.`/`in.` profile IDs | **No** on bedrock-runtime. Yes on the **`bedrock-mantle`** endpoint (Anthropic Messages API, bare ID `anthropic.claude-haiku-4-5`) | No (only the `in.` Geo profile: Mumbai + Hyderabad) | Yes | **Yes** |

Sources: [Nova Micro card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-micro.html), [Nova Lite card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-lite.html), [Claude Haiku 4.5 card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-4-5.html), [regional availability](https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html).

**Recommendation:** use **Nova Lite in us-east-1** through `bedrock-runtime` Converse with the bare model ID. That is a plain cross-Region API call from the Lambda's SDK client (`region: 'us-east-1'`), not a cross-Region inference profile, so the Free-plan restriction does not apply. Use Nova Micro as a cheaper fallback for pure text. Claude via Anthropic is billed through AWS Marketplace ("charges appear under the model provider"). Free-plan accounts only get services that cannot run past credits, so Marketplace-billed models are likely blocked or will ask you to upgrade (**VERIFY**). Do not depend on Claude. Trade-off to say out loud to judges: Hindi text is processed in the US. For production, switch to the `in.` Geo profile or the `apac.` Nova profile once the account is on a paid plan.

### 3.2 Model access steps (2026)
1. Bedrock console → us-east-1. Amazon serverless models are enabled on first invoke for accounts whose IAM allows `bedrock:InvokeModel`. If the console still shows "Model access", request Nova Micro/Lite/Pro (instant). Anthropic models need a one-time use-case form.
2. IAM: give the parser Lambda role `bedrock:InvokeModel` on `arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0` (and the micro ARN). Nothing wider.
3. Smoke test: `aws bedrock-runtime converse --region us-east-1 --model-id amazon.nova-lite-v1:0 --messages '[{"role":"user","content":[{"text":"नमस्ते"}]}]'`.
4. Check the Service Quotas console for Bedrock tokens-per-minute on Nova Lite. New accounts can have low defaults.

### 3.3 Hindi message to JSON (no product code, just the contract)
- Use **Converse** with `toolConfig.tools = [{toolSpec: {name: "record_need", inputSchema: {json: <schema>}}}]` and `toolChoice: {tool: {name: "record_need"}}`. This forces a tool call, so the model must return arguments that match the schema. Nova does not support the separate "structured outputs" feature, but forced tool use does the same job ([tool use](https://docs.aws.amazon.com/bedrock/latest/userguide/tool-use.html)).
- Schema fields: `intent` (need|update|cancel|question|other), `blankets_needed` int ≥ 0, `people_tonight` int, `urgency` (low|med|high|critical), `items_other[]` (e.g. "दरी", "चप्पल", "socks"), `shelter_hint` string, `language` (hi|en|hinglish), `confidence` 0-1, `reply_hi` (short Hindi confirmation).
- Settings: temperature 0, maxTokens 400. The system prompt includes 6-8 few-shot examples in Devanagari, Romanised Hindi and Hinglish ("aaj raat 40 kambal chahiye, 55 log hain").
- Guardrails in code: validate again with zod/ajv. If `confidence < 0.7` or a number is missing, reply with Telegram inline buttons ("40 कंबल? ✅ / ✏️") so a human confirms. **Never write stock or needs from LLM output without confirmation.**
- **Cost per call** (about 600 input + 150 output tokens; Nova Lite list price about $0.06/M input and $0.24/M output, Micro about $0.035/$0.14; check the [Bedrock pricing page](https://aws.amazon.com/bedrock/pricing/)): about **$0.00007 per message**, so 10,000 messages cost about $0.70.

### 3.4 Strands Agents SDK
Strands is an open-source (Apache-2.0) agent framework from AWS. It is model-driven: you give it a model, a system prompt and tools, and the loop decides which tool to call. Bedrock is the default provider. A Python SDK is at 1.x, and a TypeScript SDK exists but is newer (**VERIFY** its maturity) ([intro](https://aws.amazon.com/blogs/opensource/introducing-strands-agents-an-open-source-ai-agents-sdk/), [1.0](https://aws.amazon.com/blogs/opensource/introducing-strands-agents-1-0-production-ready-multi-agent-orchestration-made-simple), [prescriptive guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/agentic-ai-frameworks/strands-agents.html)).

**Verdict: do not use it on the critical path.** Parsing a Hindi message is a single forced-tool call, and an agent loop adds latency, tokens and non-determinism to a flow that has to be deterministic. **Optional stretch (2-3 h):** a coordinator "copilot" in the board, e.g. "कौन सा शेल्टर सबसे ठंडा है और किसके पास कंबल नहीं पहुँचे?". It would be a Strands agent in a separate Python Lambda whose tools are read-only queries (`get_board`, `get_claims_en_route`, `get_weather`). The tools can only read, never write, which is a good safety talking point.

---

## 4. Telegram bot on Lambda

- **Endpoint:** a Lambda **function URL** with `AuthType: NONE`. It is free, needs one CDK line, and has a 15-minute timeout (API Gateway HTTP APIs stop at 30 s). Use API Gateway instead only if you want WAF or a custom domain on it.
- **Register:** `setWebhook?url=<fnurl>&secret_token=<random 64 chars>&allowed_updates=["message","callback_query"]&drop_pending_updates=true`. Telegram sends the header **`X-Telegram-Bot-Api-Secret-Token`** (1-256 chars, `A-Z a-z 0-9 _ -`) with every update ([Bot API setWebhook](https://core.telegram.org/bots/api#setwebhook)).
- **Verify:** compare the header in constant time (`crypto.timingSafeEqual`). On mismatch return 401 and do nothing else. Dedupe on `update_id` with a conditional Put of `TGUPD#<id>` (`attribute_not_exists(PK)`), because Telegram retries non-2xx responses and slow replies.
- **Respond fast:** Telegram waits for the HTTP response. Return 200 within about 1-2 s. For voice, put the work on SQS (or invoke the worker Lambda asynchronously) and reply later with `sendMessage`/`sendVoice`.
- **Bind chats to shelters:** a coordinator generates a one-time code in the PWA, and the shelter sends `/start <code>`, which writes `tgChatId` on the shelter. Messages from unknown chats get a polite Hindi "ask your coordinator for a code" reply.
- **Secrets:** use **SSM Parameter Store SecureString, Standard tier**. Standard parameters are free, and the default `aws/ssm` KMS key is free. Advanced parameters cost $0.05 per month, and higher-throughput API calls cost $0.05 per 10k ([SSM pricing](https://aws.amazon.com/systems-manager/pricing/)). Secrets Manager is **$0.40 per secret per month + $0.05 per 10k API calls** ([pricing](https://aws.amazon.com/secrets-manager/pricing/)); it is only worth it for automatic rotation, which a bot token does not have. Read the parameter with **Powertools Parameters** (`getParameter(name, {decrypt: true, maxAge: 300})`) so it is cached across invocations. The webhook secret goes in a second SecureString.

---

## 5. Voice: Transcribe (in) and Polly (out)

- **Telegram voice notes are OGG/Opus.** Download with `getFile`, then fetch `https://api.telegram.org/file/bot<token>/<file_path>` (Bot API cloud limit is 20 MB, which is plenty). Store the file at `s3://…-voice/<chatId>/<update_id>.ogg`.
- **Batch Transcribe** accepts `ogg` (and FLAC, MP3, MP4, WAV, WebM, AMR) ([input formats](https://docs.aws.amazon.com/transcribe/latest/dg/how-input.html)). Call `StartTranscriptionJob` with `LanguageCode: hi-IN` (or `IdentifyLanguage` with options `hi-IN,en-IN` for Hinglish speakers) and `MediaFormat: ogg`. Completion arrives through an EventBridge rule on "Transcribe Job State Change", which triggers the parser Lambda. Expect 10-40 s latency, which is fine because "आपका संदेश मिल गया, समझ रहे हैं…" is sent immediately.
- **Faster option (stretch):** streaming transcription accepts `ogg-opus` encoding directly ([streaming](https://docs.aws.amazon.com/transcribe/latest/dg/streaming.html)) and lists `hi-IN` as a valid code. Check the "Data input" column of the [supported languages table](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html) for streaming hi-IN (**VERIFY**).
- **Custom vocabulary** (free to create): add Delhi place names (Nizamuddin, Kashmere Gate, Yamuna Pushta, Sarai Kale Khan, Jama Masjid), "rain basera", "kambal", "DUSIB" to improve accuracy.
- **Cost:** about $0.024 per minute (tier 1); a 20 s note is about $0.008. Free usage may come out of credits on the Free plan.
- **Polly:** use **Kajal** (neural, female, bilingual Hindi and Indian English; can switch language mid-sentence) and fall back to **Aditi** (standard engine) ([bilingual voices](https://docs.aws.amazon.com/polly/latest/dg/bilingual-voices.html), [Hindi neural launch](https://aws.amazon.com/about-aws/whats-new/2022/07/amazon-polly-neural-tts-support-hindi-indian-english)). Output `OutputFormat: ogg_opus` (Polly supports it), so the result can go straight to Telegram `sendVoice` as a native voice bubble. Neural costs about $16 per 1M characters, so a 120-character reply is about $0.002. If neural Kajal is not offered in ap-south-1 (**VERIFY** in the [available voices](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html) table), call Polly in us-east-1.
- Use **SSML** `<say-as interpret-as="cardinal">40</say-as>` so numbers are read clearly.

---

## 6. Auth

| Option | 48 h fit | Cost / friction |
|---|---|---|
| Cognito **SMS OTP** | Poor | India SMS to local routes needs **TRAI DLT registration**: entity ID, template ID and sender ID, with chain approvals via Karix/Sinch. That takes days to weeks ([AWS India sender ID](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)). New accounts are also in the SMS sandbox (verified numbers only) and pay per message. Fine for a demo with 2-3 verified phones, but it does not scale. |
| Cognito **email OTP** (passwordless, Essentials tier, managed login or `USER_AUTH` flow with `EMAIL_OTP`) | **Best** | Essentials: 10,000 MAU free per month, not limited to 12 months ([pricing](https://aws.amazon.com/cognito/pricing/)). Cognito's default email sender is limited to about 50 emails per day, so for the demo **configure SES** (sandbox: verify each tester's address, or request production access early). |
| Magic links | Custom work (Lambda challenge triggers, signed URLs) | Not worth building in 48 h |
| Google sign-in (Cognito federation) | OK as a secondary option | Many volunteers (students) have Gmail, so it is one more click. Social IdP users count toward the 10k free MAU. |

**Decision:**
- Cognito user pool, **Essentials** tier, sign-in with **email OTP** plus a password fallback, and optionally Google federation.
- Groups `coordinator`, `volunteer`, `shelter`. `cognito:groups` arrives in the ID/access token, and the Lambda checks it (or Cedar does, section 10). New sign-ups go into `volunteer` only, through a post-confirmation trigger. A coordinator promotes users with `AdminAddUserToGroup`.
- Shelters mostly use **Telegram, with no Cognito account**. Their identity is the bound `tgChatId`.
- Phones without data or smartphones are handled by the coordinator, who enters needs on their behalf, plus a printed QR code at the collection point that opens the PWA with `?point=<id>`.

---

## 7. Hosting and maps

**PWA hosting: Amplify Hosting.** Connect the GitHub repo and every push deploys with HTTPS and a CDN. Custom domain and preview branches come free with setup, and environment variables are set in the console. Cost is $0.01 per build-minute plus $0.15/GB served; a hackathon stays within credits ([pricing](https://aws.amazon.com/amplify/pricing/)). Alternative: **S3 + CloudFront** through CDK. CloudFront now has a **$0 flat-rate "Free" plan (1M requests, 100 GB, includes WAF + DDoS)** ([flat-rate plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)), but AWS docs say Free Tier accounts may not be able to subscribe to flat-rate plans (**VERIFY**). Amplify Hosting is the lower-risk path.

PWA specifics that matter for Delhi:
- Service worker caches the shell and last board snapshot.
- IndexedDB queue for actions taken offline (claims still go through the server; "delivered" can queue with its idempotency key).
- Total JS under 200 KB.
- Hindi first, using Noto Sans Devanagari subset fonts.

**Maps: Leaflet + OpenStreetMap tiles** for the demo, with © OpenStreetMap attribution. The [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/) forbids heavy production use, so for production use MapLibre with **Amazon Location** maps.
- Amazon Location: free trial of 3 months (500k map tiles + 5k static maps; places and routes have separate allowances), then pay per request ([pricing](https://aws.amazon.com/location/pricing/), [pricing model](https://docs.aws.amazon.com/location/latest/developerguide/pricing.html)). It needs a Location API key, which is easy but one more moving part.
- Routing: rank candidates by haversine distance in Lambda, and hand navigation off to a `https://www.google.com/maps/dir/?api=1&destination=lat,lng` deep link, since volunteers already use Google Maps.
- Point of interest for judges: Amazon Location's `CalculateRouteMatrix` could rank "nearest shelters by drive time". Use it only if time allows.

---

## 8. IaC and local testing

| | AWS CDK (TypeScript) | AWS SAM |
|---|---|---|
| Learning curve | Moderate (constructs) | Low (YAML) |
| Coverage of this design | L2s for DynamoDB, Lambda (`NodejsFunction` bundles TS with esbuild), HTTP API + JWT authorizer, Cognito, Scheduler (`aws-scheduler` L2), AppSync Events (`appsync.EventApi` L2), Amplify (alpha) | Lambda, API and DynamoDB are first-class; Scheduler, AppSync Events and Cognito groups need raw CloudFormation |
| Inner loop | `cdk watch --hotswap` (pushes Lambda code in seconds) | `sam sync --watch`, `sam local invoke/start-api` |
| Shared types with PWA | Yes (one TS monorepo) | No |

**Recommendation: CDK TypeScript, one stack, `cdk watch --hotswap` during dev.** Bootstrap once with `cdk bootstrap aws://<acct>/ap-south-1`. The deploy role is the user's IAM user; never use root keys. Use `RemovalPolicy.DESTROY` on everything except the table, so cleanup after the hackathon is `cdk destroy`.

**Local testing (no cloud bill, fast):**
- **DynamoDB Local** (official Docker image `amazon/dynamodb-local`) + vitest. Test the transaction conditions with a race test: fire 50 concurrent claims at a stock of 10 and assert exactly 10 succeed and `available == 0`. Run it for judges; it is the best 30 seconds of the demo. DynamoDB Local supports transactions and condition expressions. It does not emulate Streams triggers to Lambda, or TTL deletion timing.
- **Unit tests** with `aws-sdk-client-mock` for Scheduler, Bedrock and Telegram calls.
- **LocalStack:** licensing for the community image changed in 2026 (**VERIFY**). Skip it; real AWS through hotswap is faster to get right.
- **moto** is Python-only; only relevant if the parser Lambda is written in Python.

---

## 9. Security and operations checklist (judge-facing)

| Area | Do this | Cost |
|---|---|---|
| Account | MFA on root, root locked away; one IAM user (or a role) for CDK; **AWS Budgets** alert at $5 / $20 | Free |
| Least-privilege IAM | One role per Lambda, CDK `grant*` (`table.grantReadWriteData(fn)` only where needed); `bedrock:InvokeModel` scoped to the 2 model ARNs; `scheduler:CreateSchedule` scoped to group `claims` + `iam:PassRole` scoped to the scheduler target role; Transcribe role reads only the voice bucket | Free |
| Data protection | DynamoDB/S3 encryption at rest with AWS-owned/managed keys (free). A customer-managed **KMS** key is $1/month + $0.03/10k requests; use one only for the voice bucket, as a talking point. S3 Block Public Access, `enforceSSL`, lifecycle deletes voice after 7 days; store phone numbers only if needed | about $1 |
| Edge | API GW HTTP API **route throttling** (e.g. burst 50 / rate 20 on `POST /claims`); Cognito JWT on all non-public routes; Telegram secret header; request schema validation (zod) | Free |
| WAF | Current pricing: $5 per web ACL per month + $1 per rule + $0.60/M requests ([pricing](https://aws.amazon.com/waf/pricing/)); new per-resource model ($0.01/h per protected resource) from 1 Feb 2027. For a 2-day demo, prorated cost is about $0.50: attach to CloudFront/Amplify with the AWS managed Core rule set + a rate-based rule, then delete. Note: HTTP APIs cannot take WAF directly (REST APIs can) | about $0.50 for the demo |
| Reliability | SQS **DLQs** on: Scheduler targets, async Lambda invocations (on-failure destination), DynamoDB Stream ESM (on-failure destination + bisect), Telegram voice worker queue (redrive after 3 tries) | about $0 |
| Idempotency | Powertools Idempotency (DynamoDB persistence) on `POST /claims`, `/pickup`, `/deliver`, Telegram updates | Free |
| Observability | Powertools Logger (JSON, correlation id = claimId), Metrics (EMF: `ClaimsCreated`, `ClaimConflicts`, `ClaimsExpired`, `Redirects`, `BlanketsDelivered`), Tracer → **X-Ray** (100k traces/month always free) | Free tier |
| Alarms (CloudWatch, 10 free) | Lambda Errors > 0 (5 min) on api/expire/fanout; any DLQ `ApproximateNumberOfMessagesVisible > 0`; API 5xx > 1%; Bedrock throttles; Scheduler `TargetErrorCount`; Budget alert. Use an SNS email topic for all | Free |
| Abuse/LLM | Prompt-injection-safe design (the LLM only extracts fields, has no tools that write); human confirmation before writes; Bedrock Guardrails optional | |
| Privacy | DPDP Act 2023 note: collect the minimum (no Aadhaar, no beneficiary names), count people instead of naming them, delete voice after 7 days | |

---

## 10. Open-source AWS projects worth showing

| Project | Use here | Worth it in 48 h? |
|---|---|---|
| **Powertools for AWS Lambda (TypeScript)** ([docs](https://docs.powertools.aws.dev/lambda/typescript/latest/)) | Idempotency, Logger, Metrics, Tracer, Parameters (SSM cache), BatchProcessor (stream partial failures), Parser (zod) | **Yes, day 1.** Saves hours and covers most of the ops story |
| **Cedar** ([cedarpolicy.com](https://www.cedarpolicy.com/), npm `@cedar-policy/cedar-wasm`) | Policies such as: `permit(principal in Group::"coordinator", action == Action::"CloseNeed", resource);` and `permit(principal, action == Action::"CloseNeed", resource) when { principal.shelterId == resource.shelterId };` plus `forbid(principal in Group::"volunteer", action in [Action::"CloseNeed", Action::"EditStock"], resource);`. Evaluate in-process in Lambda, with policies in a `.cedar` file in the repo | **Yes, as a stretch (about 2-3 h).** A nice "authorization as code" slide. Skip **Amazon Verified Permissions** (the managed Cedar service, billed per authorization request; availability on the Free plan is **VERIFY**). Embedding the library costs nothing |
| **Strands Agents** | Optional read-only coordinator copilot (3.4) | **Only if core is done by hour 36** |
| **AWS CDK** | Infrastructure | Yes (already chosen) |
| **Amplify JS v6** (`aws-amplify/auth`, `aws-amplify/data` events) | Cognito login UI + AppSync Events client in the PWA | Yes, the fastest client wiring |
| DynamoDB Local | Race-condition test | Yes |

---

## 11. Region and Free plan gotchas (read before hour 1)

1. Do **not** create an AWS Organization, enable Control Tower or Identity Center. Any of these converts the account to a paid plan and forfeits Free-plan credits ([free tier plans](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)).
2. The Free plan ends at 6 months after account creation or when credits run out, whichever comes first. The account then **closes** unless upgraded. Export anything you want to keep.
3. Free-plan accounts block services that could run past credits. In the first hour, try creating each of these: AppSync Events API, Scheduler schedule group, Transcribe job, Polly synthesize, Bedrock Nova Lite converse in us-east-1, Amplify app. Record the results in the README.
4. Bedrock: use **bare model IDs in us-east-1** only. No `us.`/`apac.`/`global.` IDs, since those are inference profiles.
5. India SMS: avoid it (DLT). Use email OTP + Telegram.

## 12. Rough budget for the hackathon and a 2-week pilot

| Item | Estimate |
|---|---|
| Lambda, DynamoDB, API GW, Scheduler, Streams, SSM, X-Ray, CloudWatch basics | about $0 (always-free / free tier) |
| Bedrock Nova Lite, 5k messages | about $0.35 |
| Transcribe, 1k voice notes × 20 s | about $8 |
| Polly neural, 2k replies | about $0.50 |
| AppSync Events | about $0 (within free tier) |
| Amplify Hosting | about $1 |
| WAF for demo day (optional) | about $0.50 |
| KMS CMK (optional) | $1 |
| **Total** | **about $10-12, well within $100-200 credits** |
