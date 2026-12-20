# Claims ledger: every public number or statement, and what supports it

| Claim (README, video, writeup) | Support |
|---|---|
| 50 claims on 10 blankets: exactly 10 win, stock 0 | `scripts/race-aws.ts` against the deployed table, 20 Dec 2026: "50 attempts, 10 won, stock 0, need remaining 90, 3042 ms"; `api/test/race.test.ts` |
| 15 January 2026, Safdarjung 2.9 °C | IMD record, used in the recorded-night replay (`scripts/build-replay.ts`); the replay's needs are simulated and labelled |
| 383 shelters listed, 183 with a published location | DUSIB list in `data/shelters.json` (`scripts/fetch-dusib.ts`); the map draws only the 183 |
| 292 of 383 shelters reported, 6,973 people counted | DUSIB occupancy report saved 18 Dec 2026 (the Districts page shows its date) |
| Live Delhi weather, refreshed every 10 minutes | `api/src/feeds/weather.ts`, `GET /weather`, schedule `FeedWeather10Min`; the screen shows source and age and marks a reading old after 45 minutes. A city model reading, not a weather station |
| 93.2% of 44 test messages read right, no invented counts | `intake/test/extract.live.test.ts` against live Nova Lite |
| Telegram bot is live | checked on 20 Dec 2026: the bot read a message and returned a confirm card (recorded for the video) |
| 1,292 automated tests pass; 92 browser checks pass | `npx vitest run`; `cd web && npx playwright test -c e2e/playwright.config.ts` |
| All in Sydney (ap-southeast-2); Bedrock in us-east-1 | `infra/lib/blanket-run-stack.ts` |
| Stock stays accurate under double claims and mid-route changes (demo backend) | `web/test/stock-conservation.test.ts`: 4 random seeds x 600 operations, books checked after each; real API uses one DynamoDB transaction (`scripts/race-aws.ts`, `api/test`) |
| Shelter reporting: 245 of 383 on the last full night (16 Dec); 292 have a figure from any night 12 to 17 Dec | DUSIB occupancy export saved 18 Dec; the two numbers are labelled differently on screen |

## Not claimed
Piloted or in use. WhatsApp live. Hindi voice notes in. Alerts to a closed app. A cost per blanket. That the Hindi was reviewed by a native speaker. That weather values are station readings. "Real-time" for redirects (the time was not measured).
