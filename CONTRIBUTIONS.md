# Who built what, and which AI tools were used

**Blanket Run was built by one student (team TeamBreezy) for the WeMakeDevs x AWS Winter Hacks, 18 to 20 December 2026, with AI coding tools doing most of the typing.** The rules ask for the tools to be listed and for third-party work to be credited, so this is plain.

## AI tools used
- **Claude Code (Anthropic)**, Claude Sonnet 5.5 and its sub-agents: wrote most of the code, tests, infrastructure definitions and documents in this repository, ran the checks, did the deployments the owner approved, and recorded the demo video clips.
- **Amazon Bedrock Nova Lite**: inside the product, reads Telegram and WhatsApp messages (see `docs/AGENT-BOUNDARIES.md`). Not used to write code.
- **Kokoro text-to-speech** (open source, voice `af_heart`): the narration of the demo video is AI-generated. It is not a recording of a person.
- **Playwright and ffmpeg**: scripted screen capture and video assembly.

## What the owner did
[OWNER: edit this paragraph in your own words before you submit.] Chose the problem and the users; decided every feature, the scope and what not to claim; reviewed the output; created and tested the Telegram bot on a real phone; recorded the voice samples used to try a voice clone (not used in the submitted video); and made every decision to commit, deploy or publish.

## Faults caught during the build
Documented in `docs/AUDIT-PHASE2.md`, `docs/AUDIT-PHASE3.md`, `docs/AUDIT-PHASE-A-SECURITY.md`, `docs/AUDIT-PHASE-B-BACKEND.md` and `docs/AUDIT-PHASE-C-FRONTEND.md`. Examples found by running it for real: the live sign-in dialog crashed (a missing language context), the shelter request form failed in live mode because of a field-name mismatch hidden by demo mode, the map showed no tiles in browsers with the offline cache active (the content policy blocked the worker's own tile requests), and the README said the Telegram bot was not live after it was.

## Third-party work
Credits and licences are in the README (map tiles from OpenStreetMap contributors, Leaflet, Open-Meteo, DUSIB and NDMA public data, fonts, and the open-source libraries in `package.json`).
