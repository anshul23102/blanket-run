# Who built what, and which AI tools were used

**Blanket Run was built by one student (team TeamBreezy) for the WeMakeDevs x AWS Winter Hacks, 18 to 20 December 2026, with AI coding tools doing most of the typing.** The rules ask for the tools to be listed and for third-party work to be credited, so this is plain.

## AI tools used
- **Claude Code (Anthropic)**, Claude Sonnet 5.5 and its sub-agents: wrote most of the code, tests, infrastructure definitions and documents in this repository, ran the checks, did the deployments the owner approved, and recorded the demo video clips.
- **Amazon Bedrock Nova Lite**: inside the product, reads Telegram and WhatsApp messages (see `docs/AGENT-BOUNDARIES.md`). Not used to write code.
- **Qwen3-TTS** (open source, Apache-2.0, run locally): the narration of the submitted demo video is an AI voice cloned from the owner's own recordings. (Kokoro text-to-speech was used for an earlier cut that was not submitted.)
- **Playwright and ffmpeg**: scripted screen capture and video assembly.

## What the owner did
I chose the problem, the users and the rule that code decides and AI only reads; decided every feature, the scope and what not to claim; reviewed everything the AI tools wrote; created and tested the Telegram bot on a real phone; recorded the voice samples for the narration; checked the claim race on the real AWS table; and made every decision to commit, deploy, publish and submit.

## Faults caught during the build
Documented in `docs/AUDIT-PHASE2.md`, `docs/AUDIT-PHASE3.md`, `docs/AUDIT-PHASE-A-SECURITY.md`, `docs/AUDIT-PHASE-B-BACKEND.md` and `docs/AUDIT-PHASE-C-FRONTEND.md`. Examples found by running it for real: the live sign-in dialog crashed (a missing language context), the shelter request form failed in live mode because of a field-name mismatch hidden by demo mode, the map showed no tiles in browsers with the offline cache active (the content policy blocked the worker's own tile requests), and the README said the Telegram bot was not live after it was.

## Third-party work
Credits and licences are in the README (map tiles from OpenStreetMap contributors, Leaflet, Open-Meteo, DUSIB and NDMA public data, fonts, and the open-source libraries in `package.json`).
