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

## 4. Not done in code yet

- Lambda concurrency: the account allows 10 concurrent executions. Ask for 1,000 (Service Quotas
  `L-B99A9384`); only then add `reservedConcurrentExecutions` for telegram (5) and expiry (10).
- Passkeys and a coordinator approval step for new Telegram links.
