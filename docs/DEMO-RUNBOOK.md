# Demo runbook (for a live walkthrough or a judge)

Live app: https://main.d380llrm3jsq1m.amplifyapp.com   Repo: https://github.com/anshul23102/blanket-run

## 2-minute click path (no sign-in)
1. Start page: point at the live "Delhi now" line (Open-Meteo, with its age), then tap **Try the demo**.
2. **Dashboard**: "what to do first", the official NDMA warning. Then **Needs**: ranked requests, each with the reason.
3. Switch to **Volunteer**, open **Runs**, **Take this run**, open "If someone is in danger" to show the helplines.
4. Switch to **Shelter**: pick the shelter, tap a quick request, read it back, **Yes, send**.
5. Back to the volunteer: "The plan has changed. See the new run."
6. **Map** (live status line), **Districts and shelters** (DUSIB's real occupancy), **Reports, Print kit, Token card**, **Recorded night** (15 January 2026).
7. Telegram: message `@BlanketRunDelhi_bot` `30 kambal chahiye, 8 bachche hain`. Stop at the confirm card.
8. Proof on AWS: `TABLE_NAME=<table> AWS_REGION=ap-southeast-2 npx tsx scripts/race-aws.ts` prints "50 attempts, 10 won, stock 0".

## If something goes wrong
| Problem | Fix |
|---|---|
| The page looks old or a button does nothing | Hard reload (Cmd+Shift+R); a tab left open across a deploy reloads itself once |
| Demo state is odd | Tap **Try the demo** again: it resets the simulated data |
| The page asks for a sign-in | You are in live mode (not the demo). Tap **Later**, or start from the Start page and tap **Try the demo** |
| Map tiles are blank | Reload once; the list below the map still shows every place |
| Telegram does not answer | The web app does not depend on it; the handler and its tests are in the repo |
| AWS console not signed in | Use the command-line outputs in the video and `scripts/race-aws.ts` |

## Questions judges are likely to ask
- **What if two volunteers claim the same blanket?** One DynamoDB transaction checks stock, need and claim. On the real table: 50 attempts, 10 won, stock 0.
- **Is AI deciding who gets what?** No. Code ranks needs (`core/src/rank.ts`). Bedrock Nova Lite only reads a typed message, and code checks every count against the person's own words (`docs/AGENT-BOUNDARIES.md`).
- **What if Bedrock is down?** The bot says it could not read the message and saves nothing. The app does not depend on it (`docs/RESILIENCE.md`).
- **What about privacy?** Counts only: no names, faces or ID. Sensitive group spots are blurred. No message text or phone number is logged; keys are hashed (`docs/SAFETY-RULES.md`).
- **Has it been piloted?** No. Needs and volunteers in the demo are simulated, on real DUSIB shelters. Nothing is claimed beyond that (`docs/CLAIMS.md`).
- **Is the weather real?** A live Open-Meteo model reading for the city, refreshed every 10 minutes, shown with its age. Not a weather station.
- **Why not WhatsApp?** Built and tested, not deployed: it needs Meta credentials only the owner can create (`docs/WHATSAPP-SETUP.md`).
- **What would it cost?** An estimate, not a bill: about $31 a month for one city (see the README cost section).
- **What is not done?** See `docs/AS-BUILT.md`.
