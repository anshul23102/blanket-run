# Admin onboarding: accounts, token cards, secrets

Self sign-up is off. Every volunteer, caretaker, point and coordinator account is created by an admin.
These are commands for you to run (nothing here is run by the build or the tests).

## 1. Secrets (once, before the first deploy)

Both are SecureString parameters, created by hand and never by CDK. Use long random values.

```
aws ssm put-parameter --name /blanket-run/token-key        --type SecureString --value "$(openssl rand -base64 48)"
aws ssm put-parameter --name /blanket-run/chat-key-pepper  --type SecureString --value "$(openssl rand -base64 48)"
```

- `/blanket-run/token-key`: HMAC key behind the 6-character token cards (`BR-XXXXXX`). Changing it
  invalidates every printed card. Reprint from the coordinator's "Token cards" page (it reads `GET /tokens`).
- `/blanket-run/chat-key-pepper`: pepper for the hashed Telegram chat ids. Changing it unlinks every chat.

Revoke one card without rotating the key: put an item `TOKEN#<code>` / `META` with `revoked = true`
(or call `createDynamoTokenStore(...).revoke(code)`).

## 2. Create an account

```
POOL=<UserPoolId output>
aws cognito-idp admin-create-user --user-pool-id $POOL --username person@example.org \
  --user-attributes Name=email,Value=person@example.org Name=email_verified,Value=true \
  --message-action SUPPRESS
aws cognito-idp admin-set-user-password --user-pool-id $POOL --username person@example.org \
  --password '<temporary password>' --no-permanent      # they choose their own at first sign-in
aws cognito-idp admin-add-user-to-group --user-pool-id $POOL --username person@example.org --group-name volunteer
```

Groups: `coordinator`, `volunteer`, `shelter`, `point`. A shelter caretaker or a collection point also
needs the id they act for. Only an admin can set these (the app client has no write access to them):

```
aws cognito-idp admin-update-user-attributes --user-pool-id $POOL --username person@example.org \
  --user-attributes Name=custom:shelterId,Value=S107          # shelter group
aws cognito-idp admin-update-user-attributes --user-pool-id $POOL --username person@example.org \
  --user-attributes Name=custom:pointId,Value=P1               # point group
```

`MessageAction SUPPRESS` and `admin-set-user-password` keep sign-in emails out of the SES sandbox
quota (200 a day, 1 a second). Hand the temporary password over in person or by phone.
Bulk: loop the three calls over a CSV, at most 40 users a second (Cognito quota 50).

## 3. Web build settings

`VITE_API_URL`, `VITE_COGNITO_CLIENT_ID` and `VITE_COGNITO_REGION` (or `VITE_COGNITO_USER_POOL_ID`, whose
prefix is the region) come from the stack outputs (`ApiUrl`, `UserPoolClientId`, `UserPoolId`). Without
`VITE_API_URL` the app runs as the offline demo and never calls a server.

## 4. Alerts reach a phone (operator Telegram chat)

The stack forwards the DLQ alarm, four Lambda error alarms (sweeper, expiry, fanout, telegram) and the $20 budget
alert to one Telegram chat through a small Lambda. Secrets are never in code: the stack only knows the parameter names.
Do this once, by hand, before the first night:

1. In Telegram, talk to @BotFather, `/newbot`, copy the token. A second bot is cleaner than the caretaker bot (a leaked
   operator token then cannot message caretakers), but the caretaker bot token also works.
2. Open the new bot, press Start, then send any message. Read your chat id (a number; a group is negative):
   `curl -s "https://api.telegram.org/bot<TOKEN>/getUpdates"` and find `"chat":{"id":...}`. Better, put two or three
   people in a group with the bot so the alert does not depend on one phone.
3. Store both (names are the defaults; override with `-c operatorTokenParam=... -c operatorChatParam=...`):

```
aws ssm put-parameter --name /blanket-run/operator-bot-token --type SecureString --value '<TOKEN>'
aws ssm put-parameter --name /blanket-run/operator-chat-id   --type String       --value '<CHAT ID>'
```

4. Deploy (the owner does this; it is not part of the build), then test: raise the alarm by hand with
   `aws sns publish --topic-arn <AlertsTopic ARN> --message test` and check the phone. Also set `-c budgetEmail=you@example.org`
   if you want email as well; it is optional now.
5. Webhook for the caretaker bot (separate from this): `curl "https://api.telegram.org/bot<CARETAKER TOKEN>/setWebhook" -d url=<TelegramUrl output> -d secret_token=<value of /blanket-run/telegram-secret>`.

If the two parameters are missing, the forwarder fails and CloudWatch shows `operator_params_missing_in_ssm`.
Silence is never "all clear": the coordinator also phones the owner at the agreed check-in times.

## 5. 2 AM runbook (one page: print it)

**First, is anyone cold right now? Phone first, app second.** DUSIB helpline 14461, emergency 112. The app is never the only channel.

| Alert you got | Meaning | Do this |
|---|---|---|
| DLQ alarm (`DlqDepthAlarm`) | A stream batch, schedule or voice job failed after retries. Messages wait 14 days. | 1. Console, SQS, the Dlq queue, "Poll for messages", read one (it holds ids, not names). 2. If it is a claim expiry: the 5-minute sweeper releases held stock by itself; check `/board` shows no stuck "held" claim. 3. Fix the cause, then SQS "Start DLQ redrive". Purge only after you read it. |
| `SweeperErrorsAlarm` | A hold could not be released, stock stays locked. | Logs for the sweeper Lambda (CloudWatch, `sweep_failed_N_of_M`). Usually a DynamoDB throttle or a bad deploy; it retries every 5 minutes. If it persists, roll back the last deploy. |
| `FanoutErrorsAlarm` / `ExpiryErrorsAlarm` | Board updates or hold expiry failing. | Same logs. The sweeper is the safety net for expiry, so the cost is a delay, not lost stock. Tell the coordinator to refresh and use WhatsApp for live updates. |
| `TelegramErrorsAlarm` | Caretaker bot failing. | Is the bot token valid? (`getMe`). Is the webhook set? (`getWebhookInfo`; `last_error_message`). Meanwhile caretakers use the app or phone the coordinator. |
| Budget alert (80 percent or forecast over $20) | Spend is rising. | Cost Explorer, group by service. Usual cause: Bedrock or Transcribe loop. Lower Telegram limits or disable the voice queue event source. Never delete the table. |
| No alert but "the app is down" | Alarms cannot see a dead website. | Open the site and `ApiUrl/night` (public, no sign-in). API Gateway 5xx: roll back. Cognito down: nothing to fix, phone fallback. |

Rules: do not delete the DynamoDB table (retained, point-in-time recovery on). Roll back to the last good commit before debugging live. Write what you changed in the incident note
(time, alarm, action). If personal data may have leaked, follow the incident plan in `docs/REAL-WORLD-LAUNCH.md` section 6.9.
Escalation: owner first; if no answer in 15 minutes, the NGO coordinator keeps working by phone and WhatsApp.

## 6. Password reset runbook (no emailed codes: SES is in sandbox)

Nobody can reset their own password until SES leaves the sandbox. The admin does it, after checking who is asking
(call back on the number the NGO already has for them; never trust a Telegram or WhatsApp message alone).

```
POOL=<UserPoolId output>
aws cognito-idp admin-set-user-password --user-pool-id $POOL --username person@example.org \
  --password '<new temporary password, 12+ chars, upper, lower, digit, symbol>' --no-permanent
aws cognito-idp admin-user-global-sign-out --user-pool-id $POOL --username person@example.org   # ends old sessions
```

- Give the temporary password by phone, once, and tell them to choose their own at the next sign-in. Do not write it in chat.
- Lost phone or stolen account: also run `admin-disable-user`, confirm identity, then `admin-enable-user` and reset.
- Unconfirmed or "FORCE_CHANGE_PASSWORD" status is normal after a reset.
- Wrong group or shelter after reset: re-check section 2 (`admin-list-groups-for-user`, `admin-get-user`).
- Log the reset (who, when, by whom) in the incident note. No password ever goes into the repo, a ticket or an email.

## 7. Not done in code yet

- Lambda concurrency: the account allows 10 concurrent executions. Ask for 1,000 (Service Quotas
  `L-B99A9384`); only then add `reservedConcurrentExecutions` for telegram (5) and expiry (10).
- Passkeys and a coordinator approval step for new Telegram links.
