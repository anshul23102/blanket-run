# Telegram demo: try the bot without a token card

Anyone can message the caretaker bot. If the chat is **not linked** to a shelter, the bot reads the message with the same
extraction and number checks as a real need (the model only reads; code checks that every count is written in the text),
replies with what it understood, and says **nothing was saved**. It writes no need, no session and no link. Only the usual
per-chat hourly message counter is touched (limit 20 messages an hour).

## What to type, and what comes back

| You type | The bot replies (Hindi first, English second) |
|---|---|
| `/start` | Welcome, the QR steps, 112 and 14461. |
| `30 kambal chahiye, 8 bachche hain` | `🧪 डेमो: बॉट ने यह समझा` then `• कंबल: 30` and `⚠️ महिलाएँ और बच्चे`, then: this chat is not linked, so nothing was saved, with the QR steps. The same note again in English. No Yes button. |
| `30 कंबल, 10 दरी चाहिए` | The card with 30 कंबल and 10 दरी and the same "nothing saved" note. |
| `chai chahiye` (no number) | A question: how many cups of tea? Plus "this is a demo, nothing saved". The bot never guesses a count. A reply of just a number (for example `20`) answers that question. |
| A photo | "We cannot read photos. Scan the QR first." |
| A voice note | Asks to link first (voice needs a linked chat). |

Tested live on 20 Dec: in a linked chat the card, the Yes button and the saved line work. The 8 in the first example is people (`bachche`), so it is never shown as an item count. Try `50 log ka khana chahiye` to
show that the bot asks for the number instead of using 50.

## Real flow (linked chat)

1. Scan the shelter QR or send `/start BR-XXXX` (code from the token card).
2. Send the need. The bot shows the card with `✅ हाँ` and `✏️ बदलें`, and a Hindi voice note.
3. Press `✅ हाँ`. Only now is the need saved. It appears on the coordinator board.

## What to say in the video (20 to 30 seconds)

"A caretaker on a cold night does not open an app. He sends a message in Hindi. Watch: thirty kambal, eight bachche.
The bot reads it, and shows what it understood. Eight is children, not blankets, so it does not become eight blankets.
The model only reads. Our code checks that every number is in his own words. This chat is not linked, so the bot says
clearly that nothing was saved. Linked to a shelter, one tap on Yes saves it."

Show: the typed message, the card, the "nothing saved" line, then (if live) a linked chat with `✅ हाँ` and the saved
confirmation. Keep any real chat id, phone number or name out of the frame.

## If the bot is not live yet

State on 19 Dec: the stack is deployed, but `/blanket-run/telegram-token` is the placeholder `not-set-yet` and the webhook is
not set (see docs/DEPLOYED.md). The owner does these by hand; nothing here was run.

1. In Telegram, talk to @BotFather, `/newbot`, copy the token.
2. Store it (replaces the placeholder):
   `aws ssm put-parameter --region ap-southeast-2 --name /blanket-run/telegram-token --type SecureString --overwrite --value '<BOTFATHER_TOKEN>'`
3. Make the Lambda read the new value: the token is cached once per container, so redeploy, or change any env var of the
   `telegram` function, or wait for the old container to expire.
4. Read the webhook secret: `aws ssm get-parameter --region ap-southeast-2 --name /blanket-run/telegram-secret --with-decryption --query Parameter.Value --output text`
5. Set the webhook (URL is the `TelegramUrl` stack output, in docs/DEPLOYED.md):
   `curl "https://api.telegram.org/bot<TOKEN>/setWebhook" -d url=<TelegramUrl> -d secret_token=<SECRET>`
6. Check: `curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"` shows the URL and no `last_error_message`.
7. Send `/start` to the bot, then the demo message above. Bedrock must be reachable in `BEDROCK_REGION` (default us-east-1)
   with the Nova Lite model enabled, or the demo replies "something went wrong" plus the link steps.
8. Do not paste the token or secret in chat, screenshots or the video.

Not live and no time? Record the demo from the tests instead: `npx vitest run intake/test/h2-demo.test.ts` shows the same
replies, and the web app's coordinator screen shows a need arriving from the "telegram" source (simulated items stay
labelled as simulated).
