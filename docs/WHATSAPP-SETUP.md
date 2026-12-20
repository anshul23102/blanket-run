# WhatsApp: ready to connect, not connected

**Status:** built and tested (`intake/src/whatsapp.ts`, `intake/test/whatsapp.test.ts`), with its own Lambda and public webhook URL defined in the CDK stack. It is **not deployed and not live**: it needs four values from Meta that only the WhatsApp Business account owner can create. Until they exist the webhook answers `503 not_configured`, nothing is stored and nothing is sent. No phone number, token or link for WhatsApp is in this repo.

It reuses the Telegram bot's logic unchanged: Bedrock Nova Lite only reads the message, code checks every number, a confirm card with Yes / Change buttons, and nothing is saved until the caretaker taps Yes. Saved needs carry `source: whatsapp`.

## What works, and what does not (yet)
- Works: typed text in Hindi, Hinglish or English; linking a chat to a shelter by sending `start <CODE>` (the code on the shelter's token card); the confirm card as WhatsApp reply buttons; redelivery-safe (a repeated message is handled once); the no-write demo reply for a number that is not linked.
- Not yet: voice notes, images, documents, location (these get a "please type it" reply). Business-started messages (these need Meta-approved templates); we only reply inside the 24-hour window that a caretaker's own message opens.

## What the owner needs to create (placeholders)
| Value | Where it comes from | SSM parameter |
|---|---|---|
| `<VERIFY_TOKEN>` | any long random string you choose; you type the same one into Meta's webhook form | `/blanket-run/whatsapp-verify-token` |
| `<APP_SECRET>` | Meta developer dashboard, your app, App settings, Basic, App secret | `/blanket-run/whatsapp-app-secret` |
| `<ACCESS_TOKEN>` | a permanent System User token with the `whatsapp_business_messaging` permission (a temporary 24 h token also works for a first test) | `/blanket-run/whatsapp-access-token` |
| `<PHONE_NUMBER_ID>` | Meta dashboard, WhatsApp, API setup, "Phone number ID" (not the phone number itself) | `/blanket-run/whatsapp-phone-number-id` |

```bash
aws ssm put-parameter --region ap-southeast-2 --type SecureString --name /blanket-run/whatsapp-verify-token  --value '<VERIFY_TOKEN>'
aws ssm put-parameter --region ap-southeast-2 --type SecureString --name /blanket-run/whatsapp-app-secret    --value '<APP_SECRET>'
aws ssm put-parameter --region ap-southeast-2 --type SecureString --name /blanket-run/whatsapp-access-token  --value '<ACCESS_TOKEN>'
aws ssm put-parameter --region ap-southeast-2 --type String       --name /blanket-run/whatsapp-phone-number-id --value '<PHONE_NUMBER_ID>'
```

## Connect it
1. Deploy the stack (`cd infra && npx cdk deploy`). The output `WhatsAppWebhookUrl` is the public function URL.
2. In the Meta dashboard, WhatsApp, Configuration, Webhook: set the callback URL to `<WhatsAppWebhookUrl>` and the verify token to `<VERIFY_TOKEN>`; Meta sends a GET handshake and the function answers it. Then subscribe the **messages** field.
3. Add the caretaker's number as a recipient (the free test number only talks to numbers you verify; production needs Meta business verification).
4. From that phone, send `start <CODE>` (a shelter token), then a need such as `30 kambal chahiye, 8 bachche hain`, and tap Yes.
5. For a one-tap link on printed token cards later: `https://wa.me/<WHATSAPP_NUMBER>?text=start%20<CODE>` (the number is the owner's; not in this repo).

## Check the handshake by hand
```bash
curl "<WhatsAppWebhookUrl>?hub.mode=subscribe&hub.verify_token=<VERIFY_TOKEN>&hub.challenge=hello"   # prints: hello
```

## Safety, the same as Telegram
- Every POST must carry a valid `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the app secret); anything else is `401` and does nothing.
- The sender's phone number is used in memory to reply. Storage keys are a SHA-256 with a WhatsApp-only pepper, so they never equal a Telegram key. No message text or number is logged.
- Rate limits and the no-write demo for unlinked numbers apply exactly as on Telegram.
