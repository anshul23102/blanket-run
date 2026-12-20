# As built (20 December 2026): what is live, what is written but not live, what is not built

## Live and checked
- Web app (Amplify, Sydney): coordinator, volunteer, shelter, collection point, map, districts and shelters, directory, reports and print, help, recorded night, token cards. Phone and laptop layouts.
- Claim race protection on the real DynamoDB table (10 of 50 won, stock 0).
- Redirect when a need drops: the volunteer's screen changes ("The plan has changed").
- Live Delhi weather every 10 minutes (Open-Meteo model reading, with its age), air quality hourly, official NDMA SACHET alerts every 15 minutes, DUSIB occupancy twice a day.
- Telegram bot `@BlanketRunDelhi_bot`: typed Hindi, Hinglish and English; confirm card; unlinked chats get a no-write demo.
- Security headers, strict content policy, API throttles, timeouts, alarms (5 alarms, all OK at 20 Dec).
- CDK stack in `ap-southeast-2`; Bedrock in `us-east-1`.

## Written and tested, not live
- **WhatsApp intake** (`docs/WHATSAPP-SETUP.md`): not deployed; needs Meta credentials from the owner.
- Operator alarm forwarding to a Telegram chat (needs two SSM values).
- Hindi voice replies through Polly (built; not checked on the live bot).

## Not built
- Phone line, missed-call, SMS or USSD intake. Hindi voice notes in (blocked on this AWS account). Push alerts to a closed app.
- A pilot with any shelter or NGO. Needs and volunteers in the demo are simulated; the shelters are real DUSIB records.
- Per-caller rate limits, a web application firewall, sign-in multi-factor.

## Not verified
Real phones and the installed-app offline start; the Hindi wording by a native speaker; the model's accuracy beyond the 44-message test set.
