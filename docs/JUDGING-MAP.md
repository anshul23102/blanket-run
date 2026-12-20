# Judging criteria, mapped to evidence

| Criterion | What we built | Where to look |
|---|---|---|
| **Idea and impact** | Getting blankets and winter items from collection points to Delhi's night shelters on cold nights, with no double claims, ranked by cold, what is missing and who is staying. Grounded in a real night: 15 January 2026, Safdarjung 2.9 °C, and 383 real DUSIB shelters. | README; recorded-night replay in the app; `docs/CLAIMS.md` for what we do and do not claim |
| **Built on AWS** (mandatory) | One CDK stack in Sydney: Amplify Hosting, API Gateway, Lambda (nine functions), DynamoDB (one table, a transaction for claims), EventBridge Scheduler, Cognito, AppSync Events, Polly, Bedrock Nova Lite (us-east-1), SSM, SQS, CloudWatch. | `infra/lib/blanket-run-stack.ts`; `docs/architecture.svg`; `docs/AS-BUILT.md` |
| **Design and usability** | A phone-first PWA that also has a wide-screen layout, one language per screen (Hindi or English), big tap targets, offline outbox, a token card for people with no phone, and no names, faces or ID anywhere. | The live app; `docs/DESIGN-V3.md`; `docs/LANGUAGE-POLICY.md` |
| **Execution** | The claim race runs on the real table (50 attempts, 10 won, stock 0). 1,292 automated tests and 92 browser checks pass. Live weather, air quality and official alerts refresh by schedule. The Telegram bot answers. | `scripts/race-aws.ts`; `docs/SAFETY-RULES.md`; `docs/RESILIENCE.md` |
| **Demo video** | Under 3 minutes: the live app, the real race test, the real Telegram reply, and real AWS command output with the account id masked. | `docs/DEMO-RUNBOOK.md`; the video link in the README |

## Where AWS appears in the video
The browser clips use the app's in-browser demo backend (labelled "Simulated / Demo"). What is AWS-backed on screen:

| Time | What you see | AWS behind it |
|---|---|---|
| 0:00 | The Start page "Delhi now" line | Live: EventBridge Scheduler, Lambda and DynamoDB write the reading; API Gateway and Lambda serve it; Amplify hosts the page |
| 1:31 | The race test output and the table | DynamoDB transaction on the real table in ap-southeast-2 |
| 2:13 | The Telegram bot reading a Hindi/Hinglish message | Lambda and Bedrock Nova Lite (us-east-1); DynamoDB for the chat state |
| 2:23 | Architecture diagram, then real command output | Lambda functions, API Gateway routes (including `POST /claims`), the Amplify deployment, Bedrock Nova Lite model status |
