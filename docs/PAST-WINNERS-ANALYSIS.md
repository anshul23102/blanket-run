# What five earlier winners did, and where Blanket Run stands

Read on 20 Dec 2026, from their public repositories (read only; nothing was run): The Vayu Project (Air track, Delhi), Suraksha (First Commit, first prize), Beacon Night Shift (First Commit, second prize), WristHeat (Heat and Water track) and JunkSnap (Waste and Energy track). A sixth, CampusEvac, could not be read: its repository is no longer public.

## What they share
- **A single human moment and a clear person.** The morning after Diwali; a parent far away; the 3 AM page; a runner collapsing; a ward nobody reports. Ours: the night of 15 January 2026, Safdarjung 2.9 °C, and a caretaker whose shelter is out of blankets.
- **Code decides, the model only words or reads.** Vayu, Suraksha, Beacon and WristHeat all say so in writing, and test it. Ours is the same rule, now written up (`docs/AGENT-BOUNDARIES.md`, `docs/SAFETY-RULES.md`).
- **A closed loop with proof, on real AWS.** Step Functions with an acknowledgement and an escalation; "recovered" only when data confirms it. Ours: the claim race on the real table (50 attempts, 10 won) and the redirect when a need drops.
- **Honesty documents.** As-built lists, claims ledgers, known limits, what was not measured. Ours: `docs/AS-BUILT.md`, `docs/CLAIMS.md`, the README's "What's real vs simulated".
- **Judge-facing polish.** A 90-second path, a demo script naming the AWS console shot, screenshots, an architecture diagram, a blog. Ours: the README block, `docs/DEMO-RUNBOOK.md`, `docs/JUDGING-MAP.md`, screenshots (`docs/media`).

## What we added tonight because of them (documentation and evidence only; the live app was not touched)
Safety rules with a test for each (`docs/SAFETY-RULES.md`), claims ledger, as-built list, AI boundaries, an honest account of AI use (`CONTRIBUTIONS.md`), what happens when each part fails (`docs/RESILIENCE.md`), a demo runbook with prepared answers, a judging-criteria map with the AWS timestamps in the video, a plain explanation of the ranking (`docs/HOW-RANKING-WORKS.md`), and eleven screenshots.

## Where they are stronger, and what is not realistic yet
| They have | We do not | Notes |
|---|---|---|
| Real hardware (a Wear OS watch, an ESP32 air sensor) | No device | Our users do not need one; we serve people with no phone through printed token cards |
| A field test with real users (JunkSnap: 121 reports in Jodhpur) | No pilot | We say so plainly. The next step is a pilot with one DUSIB shelter and one NGO |
| Step Functions workflows with acknowledgement and escalation | A scheduler plus a 5-minute sweeper | A candidate: escalate an unclaimed urgent need to a coordinator |
| A measured model evaluation (calibration, ablations) | A 44-message test set only | More Hindi and Hinglish test messages, ideally from real caretakers |
| CI with lint, type checks, schema checks and a secret scan | CI runs type checks, tests, build and synth | Add a secret scan |
| A priced cost model with abuse caps | A one-line estimate (about $31 a month for one city) | Write the per-service table |
| An Android app (JunkSnap) | An installable web app | Same reach for this audience, lower cost |

## Ideas to consider after submission
1. Escalation of an unclaimed urgent need (a need that has waited a set time with no claim) to a coordinator by Telegram or WhatsApp.
2. A pilot plan with one shelter and one NGO, with a clear success measure (nights with all requests met).
3. More test messages in Hindi and Hinglish, and a native-speaker review of the wording.
4. A secret scan and a dependency audit in CI.
5. Connect WhatsApp (`docs/WHATSAPP-SETUP.md`).
