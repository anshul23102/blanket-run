# Research behind Blanket Run

Written 18-19 Dec 2026, before and during the build; files 12-16 were written on 19 Dec while the final screens were added, so they can describe a state of the app that has since changed (for example, 16 notes there was no speech output on the web app; a Hindi Listen button has since been added). Every fact carries a source link; claims marked `[inference]` or `[design inference]` are our own reasoning. These files were written **before deployment**: where they say Mumbai (ap-south-1) or Amazon Transcribe for voice-in, the deployed system differs (Sydney, ap-southeast-2; Transcribe blocked by an account-level policy). See the main README "Known limits".

| File | What it is |
|---|---|
| 01-ground-reality.md | What a Delhi winter night looks like for homeless people; DUSIB, IMD, shelters, data sources |
| 02-access-channels.md | How people with little or no phone access can reach (and be reached by) the system |
| 03-language-money-city.md | Hindi/Hinglish, Open-Meteo bias, blanket prices, DPDP, and the one-city cost estimate (section B3) |
| 04-aws-architecture.md | AWS service choices and constraints for a student, Free-plan account |
| 05-video-and-blog.md | What past hackathon winners did; plan for the video and blog |
| 06-ngo-operations.md | How NGOs run winter drives in Delhi and what goes wrong |
| 07-ux-hindi.md | UX, Hindi, accessibility, low-end device performance |
| 08-real-world-integrations.md | Plugging into existing systems (112, 14461, SACHET, DUSIB occupancy, Goonj); `[tested]` marks pages fetched during research |
| 09-scale-security.md | Scale, concurrency and security review before deploy |
| 10-analytics-data.md | Metrics, data flow and reporting |
| 11-ground-reality-deep.md | One night, one shelter: deeper ground facts |
| 12-audit-hackathon.md | An independent read of the hackathon rules and the app from a judge's view, 19 Dec 2026 |
| 13-nearby-data.md | The offline nearby-help data layer (hospitals, police, free food, shelters) behind Help near you |
| 14-ux-copy-audit.md | UX and copy audit of the screens, with a copy-lint result (its own count of violations; re-run the lint for the current number) |
| 15-launch-research.md | Sources and raw findings behind `docs/REAL-WORLD-LAUNCH.md` (DUSIB and NGO process, SMS/WhatsApp onboarding, DPDP, account move) |
| 16-gaps-and-wins.md | What still separated the app from real use, and the ranked changes that led to the last 24 hours of work; includes a "do not build" list and an unverified list |
| data/dusib_map_markers.csv | All 1,233 markers parsed from DUSIB's public night-shelter map |
| data/dusib_shelters_only.csv | The 237 shelters from that map (name, type, purpose, district, capacity, coordinates) |
| data/dusib_shelters_live_2026-12-19.csv | Shelter list from DUSIB's live pages, with coordinate source and recent nightly counts |
| data/dusib_occupancy_2026-12-18.csv | DUSIB's daily occupancy report as of 18 Dec 2026 (counts and capacity only) |

Scrubbing: no local paths, account ids, personal emails or personal phone numbers. Public helpline numbers (112, 14461, 1098, 181, 102 and similar) and DUSIB's public control-room contact are kept. The CSVs carry no caretaker contact columns.
