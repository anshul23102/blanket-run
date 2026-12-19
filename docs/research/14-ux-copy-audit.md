# 14. UX and copy audit

Audited 19 Dec 2026, demo mode, built from `web/` as it stands. Screens were captured at 360x740 (2x) and 1280x800 and looked at one by one: Home, Board (coordinator), Volunteer (run cards, claimed, picked-up, delivered confirm), Shelter (and request for someone else), Point, Token card and poster, unknown token, Replay, Help, Onboarding, Report. The sign-in overlay and the crash fallback were checked from source (`auth-gate.tsx`, `App.tsx`) and were not screenshotted; Replay, Point, Report and the quiet-mode and redirect cards were captured but not inspected in detail. Source was not changed.

Copy lint: `npx tsx scripts/copy-lint.ts` (tests: `npx vitest run scripts/copy-lint.test.ts`, 26 passing). Current result: **46 violations** (hi-term-drift 20, en-lowercase-start 16, hi-gendered 5, hi-latin-fullstop 3, check-glyph 1, space-before-punct 1). Strings are not fixed yet.

## Style decisions the linter encodes

| Topic | Rule |
|---|---|
| English case | Sentence case for headings, buttons, labels. Proper nouns and acronyms keep canonical case: Blanket Run, DUSIB, Telegram, WhatsApp, Google Maps, Hindi, Delhi, SOS, ID, TB, UPI, AQI, NDMA, NGO, OK. Fragments such as "unmet" or "as of {time}" start with a capital too, except units (`km`, `min`). |
| Hindi sentence end | Danda (।), never a Latin full stop. No space before danda, comma, colon, `!`, `?`. |
| Digits | Latin digits everywhere (by design). Devanagari digits are a violation. |
| Nukta | Keep ज़ and फ़ (ज़रूरत, फ़ोन, सिर्फ़, ज़्यादा). ख़/ग़ stay plain (खतरा, गलत), which is what the app does now. |
| Person and register | Gender-neutral verbs (no जाऊँगा/जाऊँगी). Imperatives in -एँ/-ें (बताएँ, जाएँ), not mixed with -इए. Always आप. |
| Terminology | रैन बसेरा (not शेल्टर), वॉलंटियर (not स्वयंसेवक), ब्लैंकेट रन (not Latin "Blanket Run" inside Hindi), ✔ (not ✅). |
| Quotes | One style per locale. Currently all straight; the linter flags any curly quote that appears beside straight ones. |

## Top 25 issues, ranked by user impact

Impact = what happens to a cold volunteer, caretaker or person on the street if it stays.

| # | Issue | Where | Concrete fix |
|---|---|---|---|
| 1 | **Two different ambulance numbers.** `help.call_ambulance` and `safety.hypo_worse` say 108; `onboard.hypo_body`, `help.num.102` and `emergency.json` say 102. A volunteer under stress sees both. | Help, Volunteer safety card, Onboarding | Pick one (112 covers everything and Delhi CATS answers 102/108). Put it in `emergency.json` and render every mention from it; add a test that no string hard-codes a number. |
| 2 | **"Hold left" / रुका हुआ with a "46´" badge.** In English it reads as "turn left". In Hindi it reads as "stopped". Nobody learns that they have 46 minutes before the claim lapses. | Volunteer run card, Board | EN "Reserved for you: 46 min left". HI "आपके लिए रुका है: 46 मिनट बाकी". Drop the prime mark; spell out "min". |
| 3 | **Gendered primary button.** "ले जाऊँगा" is the main CTA, and the app asks for women volunteers. Slash forms ("जाऊँगा/जाऊँगी") are noisy. | `run.claim`, `run.claim_short`, `run.go_anyway`, `run.go_instead_btn`, `run.cancel_claim` | HI "यह काम मेरा" / "मैं यह करूँगा" is still gendered; use "यह काम लें" (Claim: "काम लें"), "फिर भी जाना है", "ठीक है, वहाँ जाना है", "यह काम छोड़ें". Native-speaker check. |
| 4 | **Delivery confirm is ungrammatical and costs a tap.** "Delivered 20 Blanket?" (singular noun, no plural). Yes/No sheet on top of the "Delivered" button. | `run.delivered_confirm` | EN "Delivered 20 blankets?" Pass a pluralised item name. Replace the sheet with the existing Undo toast (3 s) so delivery is one tap. |
| 5 | **"Official: 254 / Caretaker: 548" has no noun.** On the Shelter screen two bare numbers disagree and neither says what is counted (people? beds? blankets?). | `board.official`, `board.caretaker_says` | EN "Official count: 254 people (18 Dec)" / "Caretaker says: 548 people (2:32 PM)". HI "सरकारी गिनती: 254 लोग" / "केयरटेकर के अनुसार: 548 लोग". |
| 6 | **Times mix PM and बजे / तक.** "3:26 PM बजे", "9:00 AM तक", "3:47 PM तक का". Neither language is correct. | `board.caretaker_when`, `board.as_of`, `alert.until` | Use 24 h in Hindi ("15:26 बजे") or "3:26 PM" without बजे. Format per language in one `formatTime(lang)` helper. |
| 7 | **Unknown token page is a dead end.** Shows "This code was not found" and the code in large amber mono ("NOPE"), nothing else; the screen is empty below. A person who scanned a card has no next step. | `/t/<code>` | Add: "Ask the caretaker for a new card, or call 14461" with `tel:` button and the Help link. Show the code small, not as a headline. |
| 8 | **Every label is two lines (Hindi + English), so screens are very long.** Volunteer page is about 4,900 px tall at 360 wide; Home needs a scroll before the first role is visible below the alert. | All routes | Show one language by default (user's choice) and the other as a small secondary only in the role/CTA labels; drop the English subtitle from body paragraphs. Keep both in safety text and on print cards. |
| 9 | **The NDMA alert sits above the work and is English-only.** Body text is English in Hindi mode, truncated mid-word ("New Del…"), and the demo-sample note adds a third block. On a volunteer's first screen the run list starts below the fold. | Alert banner | Collapse to a one-line bar (type, time, "See source"); expand on tap. Hindi gloss for the standard NDMA hazard types (Very Dense Fog = बहुत घना कोहरा). |
| 10 | **The "मदद" button looks like a call button but opens a page.** Phone glyph + green pill, same green as "Call DUSIB 14461". A user may expect a call. | `ui.tsx` header | Use a lifebuoy or "?" glyph for the Help page; keep the phone glyph and green only for real `tel:` links. |
| 11 | **Header crowds at 360 px.** Board puts the 14461 button on a second row, right-aligned under the title; the Home screen shows a bare stacked-bars mark with no label. | Board, Home | Move the 14461 call to a sticky bottom bar on Board; header = back, title, language, help. |
| 12 | **Language button reads "EN" (or "हिं").** A Hindi reader sees "EN" in a circle, which is a code, not a word; in English mode "हिं" is an unfinished word. | `gen.lang_short` | Show the full word: "English" in Hindi mode, "हिंदी" in English mode (the full strings already exist in `gen.lang_toggle`). |
| 13 | **Toasts cover the header and the thing just tapped.** "आपने ये काम ले लिया" and "सामान उठा लिया / Undo" appear at the top, over the demo bar and the card the user is acting on. | Volunteer | Bottom toast above the action bar; keep Undo at least 5 s; do not cover the next primary button. |
| 14 | **Hindi/English check glyphs are inconsistent.** ✔ in most strings, ✅ in `recv.button`; status labels carry text symbols (○ ◐ ▶ ✔ !) that screen readers read out ("white circle"). | `recv.button`, `status.*` | One check glyph (icon, not text). Move status symbols to CSS or `aria-hidden`. |
| 15 | **Wrong agreement and unnatural Hindi in key strings.** "आज रात गीला है" (रात is feminine; the app itself uses "गीली रात"). "बँट चुका" with no subject. "अब {place} जाइए" with no postposition. | `need.wet`, `run.already_covered`, `run.go_instead` | "आज रात बारिश हुई है / सब गीला है"; "आज रात यहाँ कंबल बँट चुके हैं"; "अब {place} जाएँ". Native-speaker check. |
| 16 | **Terminology drift.** शेल्टर (intake bot, `official.reporting`) vs रैन बसेरा; स्वयंसेवक (onboarding, page title "स्वयंसेवक सूचना") vs वॉलंटियर (role label); "Blanket Run" in Latin inside Hindi sentences vs ब्लैंकेट रन on Home; कलेक्शन पॉइंट vs केंद्र vs दान केंद्र for drop-off places. | 20 lint hits | One glossary (below) and one pass. |
| 17 | **No plural handling.** "1 people covered", "1 signs seen", "{n} units". | `run.quiet_count`, `safety.signs_seen`, `run.thanks` | Add `one`/`other` variants for English; Hindi is mostly invariant ("1 व्यक्ति"). |
| 18 | **Dead-end hospital / sensitive-cluster hints are very long and stacked.** Two blue/amber info boxes (hospital hint + sensitive note) of 3 to 5 lines each before the Claim button, repeated on every card of that kind. | Volunteer run card | One line each with an icon ("परिवार बाहर सोते हैं: ज़मीन की चादर पहले"); put detail behind "और जानें". Claim button above the notes, not below. |
| 19 | **Aria labels are hard-coded English or missing `lang`.** "Outcomes", "Format", "Time", "Refresh", "Notes", "progress" (lowercase), "बंद करें / Close". Screen readers read Hindi UI with an English voice. | `BoardPanels.tsx`, `Token.tsx`, `Replay.tsx`, `Volunteer.tsx`, `ui.tsx` | Route them through `t()`; capitalise. |
| 20 | **Latin full stop and register mix in Hindi.** 3 hits (`smog.mask`, `smog.priority`, `goonj.note`) plus बताइए/जाइए next to चुनें/देखें. | Help, Volunteer | Danda; -एँ/-ें throughout. |
| 21 | **Lowercase English fragments.** 16 lint hits: "unmet", "now", "as of {time}", "cold-wave night", "covered (asleep)", "e.g. near AIIMS subway". | Board tiles, buttons | Capitalise, or fold into the parent label. |
| 22 | **Jargon a first-time user will not know.** "Hypothermia check", "Cluster ≈ 60", "Quiet mode", "Replay / recorded night", "Redirected", "Simulated". | Volunteer, Board, Replay | "Cold danger signs", "About 60 people", "Cover without waking", keep Replay for the demo only. Hindi "सिम्युलेटेड" is a transliteration: use "नकली (डेमो)" or just "डेमो". |
| 23 | **Desktop Board leaves the page half empty and rotates Devanagari.** The collapsed "सब ठीक / All good" column prints rotated text; a second block of blank space follows the last panel; the map is a small strip while four stock rows scroll in a fixed box. | Board at 1280 | Collapsed group = horizontal chip with count. Let the map fill the right column; remove the extra bottom height. |
| 24 | **Token screen is light theme, everything else is night.** Not a bug for print, but the first screen after Home flips theme and the header contrast changes. The shelter `<select>` truncates the shelter name ("Roshanara Road · Centr…"). | Token | Keep user's theme in the app chrome, white only in the preview card; use a two-line select or a list. |
| 25 | **Cluster load line is cold.** "भीड़ ≈ 60, ले जाएँ 66" (crowd) is a dehumanising word and the two numbers are unlabeled. | `run.load` | "लगभग 60 लोग। 66 कंबल ले जाएँ।" / "About 60 people. Take 66 blankets." |

## Tap counts (demo mode, counted on the live build)

| Task | Taps now | Minimum | Notes |
|---|---|---|---|
| Shelter posts a need | 3 | 2 | Home → Shelter (1); +10 on blankets (1); Send (1). Shelter is pre-selected in the demo; a real caretaker with a saved shelter is 3, a first-time one adds 1 to 2 for the shelter `<select>`. Tapping "+10" is the only fast path: typing a number is not offered. Fix: remember the shelter after first use and open Shelter directly from the bookmark. |
| Volunteer: claim, picked up, delivered | 5 | 4 | Home → Volunteer (1); Claim (1); Picked up (1); Delivered (1); **Yes** on the confirm sheet (1). Replace the sheet by an Undo toast to reach 4. |
| Coordinator sees what is short | 1 | 1 | Home → Coordinator opens the Board; "Still short now" (711 in the demo) is the first tile. Good. On desktop, the district-gap table needs a scroll. |
| Anyone finds a helpline | 1 | 1 | The header button is on every screen. The phone numbers are one more tap on the Help page. |
| Language switch | 1 | 1 | Present on every header. |

## Icon recognisability

First-time reading is my own judgement from the screenshots, not tested with users.

| Icon | Where | A first-time user would think | Intended | Verdict |
|---|---|---|---|---|
| Stacked amber bars | Home, token card | A hamburger menu or a "stack/layers" mark | Blanket Run logo (folded blanket) | Wrong on Home: reads as a menu. Add the wordmark, or draw the fold edge. |
| Green pill with phone + "मदद" | Header | Call someone now | Open Help page | Mismatch (issue 10). |
| Circle "EN" | Header | Language | Language | Matches, but needs the word (issue 12). |
| Sun / moon | Header | Brightness or dark mode | Day/night theme | Matches. The icon shows the target mode, which is the common pattern. |
| Pin with face dots | Coordinator role | Location | Coordinator | Weak: a map pin is "place". Use a clipboard or radar. |
| Scooter | Volunteer role | Delivery rider | Volunteer who carries | Matches for Delhi; not for people on foot. |
| House | Shelter role and address line | Home | Rain basera | Fits; the same house glyph is used on each run's address line, which makes it unclear whether it is the drop or pickup. |
| Box / cube | Collection point, pickup line | Package | Collection point | Fits. Same glyph also marks "pickup", so use arrow-up/down for pickup/drop. |
| Pin (hollow with dot) | Drop address | Location | Drop point | Fits. |
| Striped red rectangle | Blanket | A flag or a mat | Blanket | Weak; adding fold lines and tassels helps (tassels are there at large size). |
| Teal rolled mat | Ground sheet | A rolled sleeping bag or a pipe | Ground sheet (दरी) | Weak at 24 px; people may not know "ground sheet". |
| Jacket pair (blue / orange) | Jackets | Clothes | Adult vs child jacket | The two glyphs are near-identical at small size; rely on the label. |
| Women + child glyph | Flag chip | Family | Women and children here | Matches. Without text it is ambiguous with "People". |
| Single standing person | Elderly chip | A person; Hindi users may read it as a pedestrian sign | Elderly | Weak: add a cane. |
| Raindrop | Wet night chip, and also "wash blankets" flag | Rain | Wet night | The same drop means "wash or replace blankets" on the run card. Two meanings. |
| Flame with strike | Fire card | No fire | Never burn an angithi indoors | Matches. |
| Document + tick/ID badge | "ID not required" | A form | ID not required | Matches with the red strike. |
| Eye | Sighting button | View / watch | Report what you see | Weak. Use a megaphone or flag. |
| Circular arrow | Refresh runs | Refresh | Refresh | Matches. |
| ○ ◐ ▶ ✔ ! in status text | Status chips | Radio buttons and play | Open, claimed, on the way, delivered, problem | Mismatch: ▶ = "play", ○ = "radio". Use real icons plus colour plus text. |
| Right arrow | Role list, pickup name | Go / next | Open | Matches. |
| Map | Board map | Map | Map | Matches. |

## Font critique

Current stack (`web/src/styles.css`): `system-ui, -apple-system, 'Segoe UI', 'Noto Sans Devanagari', 'Nirmala UI', 'Kohinoor Devanagari', Roboto, 'Helvetica Neue', sans-serif`. Digits: `ui-monospace, 'SF Mono', 'Roboto Mono', 'Cascadia Mono', Menlo, Consolas, monospace`. No web fonts are loaded.

**Cheap Android (Redmi, Realme, older Samsung, 1 to 2 GB RAM).** `system-ui` resolves to the vendor font (MIUI "Mi Sans", Realme "OPlusSans", One UI "SamsungOne"). Their Devanagari coverage is often absent, so the browser falls back to Noto Sans Devanagari at whatever weights the device ships. On many Android 8 to 10 builds only Regular and Bold exist, so 600 becomes synthetic or snaps to Bold. Latin and Devanagari then come from two designs with different x-heights, which is visible in every two-line label here: the English line looks small and thin under the Hindi line. The monospace digit boxes (`ui-monospace` is not recognised on Android WebView; `monospace` falls to Droid Sans Mono, a thin face) change the look of the big amber numbers.

**Mac / iOS.** `system-ui` is SF Pro for Latin with Kohinoor or Devanagari Sangam MN as the fallback. In the screenshots the Hindi is fine but the English line under it is clearly lighter and wider, and long Hindi headings sit on a taller line box than the Latin. SF Mono (Menlo fallback) for digits is a developer look next to Hindi labels.

**What is visibly wrong in the captures.**
- Headings in 600 weight: Hindi conjuncts close up ("द्ध", "ट्य") but the matras get heavy. English subtitles at the same size look 15 to 20 percent smaller because Devanagari has a taller body.
- Line height of 1.55 on body is right for Devanagari, but two-line bilingual labels stack at different sizes without a shared baseline, so rhythm differs between cards.
- The big numeric LCD boxes are the best element of the UI; they rely on a mono font that is different on each device.
- Each device is a different product: no way to QA the Hindi for the field.

## Font recommendation (self-hosted, SIL OFL, budget at most 80 KB woff2 on first load)

Sizes are real files from the @fontsource packages (woff2), then subset with `pyftsubset`: ASCII, punctuation, the Devanagari block (U+0900-097F), ZWJ/ZWNJ, kept layout features for conjunct shaping (akhn, rphf, blwf, half, vatu, pres, abvs, blws, psts, haln, locl, ccmp, mark, mkmk, abvm, blwm, dist, kern, nukt, pref, cjct, rkrf), no hinting.

| Option | Files | Size | Verdict |
|---|---|---|---|
| **A (recommended): Hind** for Hindi and Latin, one mono for digits | Hind Devanagari 400 (34.8 KB full block; 32.4 KB with only the glyphs used today), Hind Devanagari 600 (34.2 / 31.8 KB), Hind Latin 400 (4.8 KB), Hind Latin 600 (4.9 KB), IBM Plex Mono 700 digits only (1.6 KB) | **about 80 KB** (full block); **about 75 KB** (today's glyph set) | Latin and Devanagari were drawn together (Indian Type Foundry), so x-height and weight match in the two-line labels. Clear at 16 px on low-DPI screens. Fits the budget. Glyph set must be regenerated if the Hindi text changes (script below). |
| B: Noto Sans Devanagari (variable) | Devanagari variable 69.0 KB (subset, 58 codepoints + ASCII); full file 117.2 KB; plus Latin (Inter variable latin 47.2 KB, or system Latin) | 69 KB with system Latin; **116 KB** with Inter | Best shaping and the widest weight range, but only fits the budget if Latin falls back to the system. Then the Latin/Devanagari mismatch stays. |
| C: Mukta + IBM Plex Sans | Mukta Devanagari 400 (97.0 KB full; 47.9 KB subset), Mukta 600 (100.2 KB full), Plex Sans Latin 400 / 600 (22.1 / 23.7 KB full; 7.5 / 7.9 KB subset), Plex Mono 500 (14.6 KB full; 1.7 KB subset) | 48 + 15 + 2 = **about 65 KB** with one Devanagari weight | Mukta is softer and has friendly numerals. One weight only fits; the second weight takes the total to about 113 KB. Faux bold in headings is the cost. |

Notes for whoever implements it:
- `font-display: swap`, preload only the two Hind Devanagari files, `unicode-range` on the Latin files so Hindi-only screens do not fetch them.
- Digits: put the LCD numerals in IBM Plex Mono 700 with `font-variant-numeric: tabular-nums slashed-zero`; keep the system mono as fallback.
- Keep `'Noto Sans Devanagari'`, `'Nirmala UI'`, `'Kohinoor Devanagari'`, `system-ui` after the web fonts, so text never goes blank on a failed load (service worker should cache them).
- Subset script (local, build step): extract all strings from `web/src/i18n/*.json` and `intake/src/i18n.ts`, build a codepoint list, then `pyftsubset <font.woff2> --unicodes=... --flavor=woff2 --layout-features=<list above> --no-hinting --desubroutinize`. Any Devanagari text arriving at runtime (NDMA text, DUSIB shelter names) beyond the set falls back to the system font.
- Licence: Hind, Mukta, Noto Sans Devanagari, IBM Plex are all OFL 1.1. Add the OFL text to `web/public/fonts/`.

## Terminology glossary (proposed)

| Concept | English | Hindi | Do not use |
|---|---|---|---|
| Night shelter | rain basera (DUSIB's name; "shelter" in parentheses on first use) | रैन बसेरा | शेल्टर |
| Helper | volunteer | वॉलंटियर | स्वयंसेवक (replace in onboarding and its page title) |
| Place where goods are held | collection point | कलेक्शन पॉइंट | केंद्र (alone), दान केंद्र (reserve for Goonj) |
| Blanket | blanket | कंबल | कम्बल |
| Ground sheet | ground sheet | ज़मीन की चादर (long), दरी (short) | चटाई in the bot only; the web says दरी. Pick one for both. |
| Ambulance | ambulance | एम्बुलेंस | एंबुलेंस |
| Coordinator | coordinator | कोऑर्डिनेटर | कोआर्डिनेटर |
| Product name | Blanket Run | ब्लैंकेट रन | "Blanket Run" in Hindi text |

## Copy audit table

Key, current text, problem, fix. Hindi fixes marked **NS** need a native-speaker check before release. Keys come from `web/src/i18n/hi|en.json`, `help.*`, `wave2.*`, unless prefixed `intake:`.

| Key | Current (en / hi) | Problem | Proposed en | Proposed hi |
|---|---|---|---|---|
| `run.claim` | I'll take this / मैं ले जाऊँगा/जाऊँगी | Gendered with a slash | Keep | **NS** "यह काम मैं लेता/लेती हूँ" is still gendered; use "यह काम लें" |
| `run.claim_short` | Claim / ले जाऊँगा | Gendered; English is not a full verb either | Claim this run | **NS** काम लें |
| `run.go_anyway` | Go anyway / फिर भी जाऊँगा | Gendered | Go anyway | **NS** फिर भी जाना है |
| `run.go_instead_btn` | OK, I'll go there / ठीक है, वहाँ जाऊँगा | Gendered | OK, I'll go there | **NS** ठीक है, वहाँ जाना है |
| `run.cancel_claim` | I can't go (release this) / मैं नहीं जा पाऊँगा/पाऊँगी | Gendered | I can't go: release this run | **NS** मैं नहीं जा सकता: यह काम छोड़ें → "यह काम छोड़ें" |
| `run.hold_left`, `board.expires_in` | Hold left / रुका हुआ, होल्ड बाकी | Reads as "turn left"; Hindi does not say time | Time left on your claim | आपके काम में समय बाकी **NS** |
| `run.go_instead` | Go to {place} instead / अब {place} जाइए | No postposition; -इए register | Go to {place} instead | अब {place} जाएँ |
| `run.load` | Cluster ≈ {n}, load {m} / भीड़ ≈ {n}, ले जाएँ {m} | Jargon; "भीड़" means crowd | About {n} people. Take {m}. | लगभग {n} लोग। {m} ले जाएँ। |
| `run.delivered_confirm` | Delivered {n} {item}? | Plural bug (screenshot: "Delivered 20 Blanket?") | Delivered {n} {item_plural}? | {n} {item} पहुँचा दिए? (fine) |
| `run.thanks` | Thank you! {n} people are warmer tonight | "1 people" | `one`: "1 person is warmer tonight" | शुक्रिया! आज {n} लोगों को गर्मी मिली (fine) |
| `run.quiet_count` | {n} people covered | "1 people" | `one`: "1 person covered" | {n} लोगों को ओढ़ाया |
| `run.quiet_title` | Quiet mode / चुपचाप ओढ़ाएँ | "Quiet mode" is jargon | Cover without waking | चुपचाप ओढ़ाएँ |
| `run.priority` | Priority / ज़रूरत | Not a translation: "ज़रूरत" is "need" | Need score | ज़रूरत का स्कोर **NS** |
| `status.*` | Open ○ / Claimed ◐ / On the way ▶ / Delivered ✔ / Problem ! | Symbols in strings; "Problem !" has a space before "!" | Problem | दिक्कत है |
| `need.wet` | It's wet tonight / it rained / आज रात गीला है / बारिश हुई है | Hindi agreement ("रात" is feminine); slash | It rained tonight / everything is wet | आज रात बारिश हुई है, सब गीला है **NS** |
| `need.nothing_yet` | Choose at least one item | Fine | Keep | Keep |
| `recv.button` | Received ✅ / सामान मिला ✅ | Emoji glyph differs from the rest | Received | सामान मिला (icon) |
| `board.official` / `board.caretaker_says` | Official: {n} / सरकारी: {n} | No noun | Official count: {n} people | सरकारी गिनती: {n} लोग |
| `board.caretaker_when` | at {time} / {time} बजे | "3:26 PM बजे" | at {time} | {time} पर |
| `board.as_of` | as of {time} / {time} तक का | "3:47 PM तक का" | As of {time} | {time} का आँकड़ा |
| `board.unmet` | unmet / बाकी | Lowercase fragment | Unmet | बाकी |
| `board.unknown`, `board.strip_now`, `board.cold_wave_tag` | unknown, now, cold-wave night | Lowercase fragments | Unknown, Now, Cold-wave night | Keep |
| `board.tile_unmet_sub` | units not yet delivered / अभी पहुँचना बाकी | Lowercase; Hindi has no unit | Units not yet delivered | अभी पहुँचाने बाकी (इकाइयाँ) |
| `board.tile_clusters` | Spots covered before 11 PM / 11 बजे से पहले ओढ़ाई जगहें | Hindi is clumsy | Spots covered before 11 PM | रात 11 बजे से पहले कंबल ओढ़ाई गई जगहें **NS** |
| `board.legend_*` | High need / बहुत ज़रूरत | "Some need" / "थोड़ी ज़रूरत" fine | Keep | Keep |
| `quiet.btn_asleep`, `quiet.btn_woke` | covered (asleep) | Lowercase | Covered while asleep | सोते हुए को ओढ़ाया |
| `alert.until` | until {time} / {time} तक | Lowercase; "9:00 AM तक" | Until {time} | {time} तक (24 h in Hindi) |
| `help.where_hint` | e.g. near AIIMS subway | Lowercase "e.g." | For example: near AIIMS subway | जैसे: एम्स सबवे के पास |
| `help.not_call` | Blanket Run आपके लिए फ़ोन नहीं करता। | Latin product name inside Hindi | Keep | ब्लैंकेट रन आपके लिए फ़ोन नहीं करता। |
| `help.call_ambulance` | Ambulance: 108 | Conflicts with 102 (issue 1) | Ambulance: 102 (or 112) | एम्बुलेंस: 102 |
| `safety.hypo_worse` | call 112 or 108 now | Same conflict | call 112 now | तुरंत 112 |
| `smog.mask`, `smog.priority` | HI "…(AQI {aqi}). कंबल…" | Latin full stop | Keep | "(AQI {aqi})। कंबल …" |
| `goonj.note` | HI "…goonj.org. जब तक…" | Latin full stop after a domain | Keep | "स्रोत: goonj.org। जब तक …" |
| `onboard.title` and `help.volunteer_notice`, `onboard.bar` | स्वयंसेवक सूचना | Term drift; वॉलंटियर elsewhere | Volunteer notice | वॉलंटियर सूचना |
| `help.vans_note` | 13 vans, one for each of clusters 3 to 16… | 3 to 16 is 14 clusters | Check the count | Check the count (**data check**, not language) |
| `home.demo_sub` | No login, demo data / बिना लॉगिन, डेमो डेटा के साथ | Fine | Keep | Keep |
| `home.privacy` | "…nothing shared with enforcement" / "…पुलिस या प्रशासन को कोई जानकारी नहीं दी जाती।" | Hindi is stronger ("police or administration") than English ("enforcement"): meaning mismatch | Nothing shared with the police or authorities | Keep |
| `home` (JSX, `Home.tsx`) | "डेमो डेटा · Demo data: shelters are real DUSIB records…" | Hindi half has one word, English half is a sentence: the two languages say different things | Keep | Add: "रैन बसेरे असली DUSIB रिकॉर्ड हैं; माँग, स्टॉक और क्लस्टर नकली हैं।" |
| `ui.tsx` close | aria-label "बंद करें / Close" | Both languages in one label, no `lang` | `t('gen.close')` | `t('gen.close')` |
| `BoardPanels.tsx` etc. | aria-label "Outcomes", "Format", "Time", "Refresh", "Notes", "progress" | English-only, one lowercase | translate | translate |
| `auth-gate.tsx` | "Accounts are created by a coordinator. Help: 14461" / "खाता कोऑर्डिनेटर बनाते हैं।" | Fine; `ERRORS` map is outside the i18n files so the linter cannot see it | Move to i18n JSON | Move to i18n JSON |
| `intake:saved` | ✅ दर्ज हो गया। स्वयंसेवकों को दिख रहा है। | Term drift (स्वयंसेवकों) | ✅ Recorded. Volunteers can see it now. | ✅ दर्ज हो गया। वॉलंटियर को दिख रहा है। |
| `intake:linked` | आपका शेल्टर जुड़ गया | Term drift | Your shelter is linked | आपका रैन बसेरा जुड़ गया |
| `intake:rate_limited`, `too_many_tries` | …शेल्टर का QR… | Term drift | — | रैन बसेरे का QR |
| `intake:bad_token` / `not_linked` | …शेल्टर पर लगे QR… | Term drift | — | रैन बसेरे पर लगा QR |
| `intake:emergency` | किसी की हालत ठंड से बिगड़ रही हो तो तुरंत 112 पर कॉल करें। | "कॉल करें" while the web says "फ़ोन करें" | If someone is getting worse from the cold, call 112 now. | … 112 पर फ़ोन करें। |

Other findings from the full read:

- Bilingual structure is good (each line carries its own `lang`). Hindi uses nukta forms well (फ़ोन, ज़रूरत, मोज़े, सिर्फ़, ज़मीन); none of the nukta-less forms the linter looks for were found today.
- No Devanagari digits and no double or trailing spaces anywhere. Key sets of all four pairs match, and placeholders match.
- No key is defined in two i18n files today (`duplicate-key` found none), but the merge order `hi < help < wave2` means a later key would silently win.
- English uses British spelling ("Woollen", "centres") consistently. Keep it, and add "colour" if it ever appears.
- Numerals: "24 h", "11 PM" in English, "24 घंटे", "11 बजे" in Hindi: consistent.
- Hindi "आईडी" (letters) and "पहचान पत्र" (token screen) are both used for "ID". Prefer आईडी.
- `gen.theme_night` / `gen.theme_day` are used as aria-labels for the theme button and say the target mode. Fine, but the Hindi should say "रात मोड" / "दिन मोड" so it reads as a mode, not a time.

## Lint rules (what `scripts/copy-lint.ts` checks)

`en-lowercase-start`, `double-space`, `edge-space`, `space-before-punct`, `ascii-ellipsis`, `check-glyph`, `brand-case`, `misspelling` (en and hi lists), `hi-latin-fullstop`, `hi-devanagari-digit`, `hi-danda-spacing`, `hi-nukta`, `hi-gendered`, `hi-term-drift` (शेल्टर, स्वयंसेवक, Latin Blanket Run, -इए imperatives), `key-missing-hi/en`, `placeholder-mismatch`, `empty`, `duplicate-key`, `quote-style-mixed`. Covers the three web i18n pairs, `intake/src/i18n.ts` (emoji allowed) and `data/emergency.json` agency labels. JSX literals are not linted (they cannot be extracted deterministically); the ones found are in the table above and should move into the JSON files.
