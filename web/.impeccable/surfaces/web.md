---
version: 1
slug: "web"
primary_target: "web"
related_targets: []
---

# Surface brief: Blanket Run web app (all routes)

Scope: the whole PWA: Home, Board (coordinator, laptop), Volunteer (phone, night), Shelter (phone, caretaker, light), Token (print), Replay. Visitor mode: Operate.

Audience/job: coordinator triages tonight's needs; volunteer claims → picks → delivers; caretaker posts counts and confirms; helpers print token cards. Constraints: Hindi first, system fonts, ≤200 KB JS, ≥56 px primary buttons, offline outbox, status never colour-only, help always visible.

Grounded list (resonance order): 1 sodium-vapour streetlight in Delhi winter fog; 2 razai quilt with block print; 3 DUSIB रैन बसेरा signboard; 4 Indian Railways reservation chart and platform indicator board; 5 IMD cold-wave bulletin bands; 6 stencilled relief sacks; 7 chai-stall kulhad. Roll ran degraded (no catalog, no challengers); assigned index 4. No user could be asked (build subagent), so no decision page was served.

## Direction contract
THESIS: Relief as a departure board. Every run is a departure: from a collection point, to a rain basera, this many items, leaving before the hold runs out. Refuses the SaaS card-grid dashboard with a grey ground and one blue accent.
OWN-WORLD: Indian Railways ink: platform-board black-navy (#0E1626) and indicator amber (#FFB23F) for live numbers; ICF coach blue (#1D4E89) and chart-paper white (#F7F8F6) for the caretaker light theme; signal colours for state only (red stop, green clear, amber caution, blue moving). Square-shouldered 6 px radii, ruled column rhythm, no gradients, no glass.
STORY: The coordinator sees what is cold and unmet first, why it ranks there, and who is carrying what; a volunteer sees one big next run and one big button; a caretaker sends counts in three taps and sees "received".
FIRST VIEWPORT: Board: header rail with the night-banner slot ("आज रात शीत लहर · 3°C" in an indicator cell), help button right; four columns below (Needs now, On the way with countdown cells, Stock, All good collapsed) and the map. Phone: top run as a ticket-sized card with the departure row, the primary action pinned in the bottom third.
FORM: assigned grounded candidate 4 of 7; seed:282b31b6a3f6d9b8. Signature move: every live number (qty, countdown, temperature, stock) sits in an indicator-board cell: a dark slot with amber tabular digits, on every theme; the token card is a railway-ticket stub with the short code set like a PNR.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
