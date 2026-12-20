# Language policy

Default: every label shows ONE language, the active one (English mode: English; Hindi mode: Hindi).
Both languages are shown (active first, the other smaller, each line with its own `lang` attribute) only when:

1. the string key is on the allow-list below (safety-critical), or
2. the call passes `dual`, or
3. the user has turned on "Show both languages" (`localStorage['br-dual'] = '1'`, off by default; `setShowBoth()` in `web/src/lib/langPolicy.ts`). In the redesigned header the language switch (`web/src/components/shell/LangSwitch.tsx`) has three buttons: **हिन्दी**, **English** and **Both**. Picking Hindi or English turns "both" off; **Both** turns it on.

Code: `web/src/lib/langPolicy.ts` (policy), `Stacked` and `Bi` in `web/src/i18n.tsx`. Local helpers (`Tx`, `Tx2`, `Sx`, `Vx`, `PlaceLine`, `SlipTx`) all render through `Stacked`, keep their names, and accept `dual`.

Other rules: place names and official proper nouns keep their own script (`lang="en"` or `lang="hi"` on the span). Numbers use Latin digits in both languages. Brand names, acronyms and units (DUSIB, WhatsApp, UPI, SOS, km, C) stay Latin in Hindi text. The language toggle itself shows each language in its own script.

## Allow-list (key prefixes, startsWith)

| Group | Prefixes |
|---|---|
| Helplines and what-to-say scripts, emergency cards | `help.num.` `help.sit.` `help.esc.` `help.say_` `help.not_call` `help.call_` `help.routes_title` `help.route_` `help.vans` `help.van_` `help.volunteer_notice` `help.situations` `sos.` `safety.` `nearby2.helplines_h` `nearby2.not_call` `nearby2.every_run` `nearby2.shelter_call` `nearby2.emerg_` `nearby2.dusib_wa` `nearby2.landlines_unv` `nearby2.unverified` `nearby2.police_unverified` `onboard.hypo_` `onboard.himmat_` `onboard.women_q` |
| Rescue and ID-refused cards | `cards.` `token.no_id` `token.unknown` `cluster.sensitive_` |
| Hold-expiry warnings | `v2.hold_warn_` `v2.hold_expired` `run.hold_countdown` `run.taken_by_other` `run.plan_changed` |
| Official alert source lines, "not official" notices | `alert.source` `alert.official` `alert.until` `official.` `smog.source` `board.official` `board.dq_official` `notify.official_` `notify.src.` `slip.no80g` `slip.footer` `slip.counts_only` `slip.simulated` `slip.title` `donate.never_holds` `donate.80g_no` `goonj.not_partner` |
| Printed posters and token cards (shared with people who read little English) | `poster.` `card.` |
| Error and crash screens | `err.` `signin.err.` `ui.error_` `ui.reload` |
| Exact keys | `gen.lang_toggle` |

Also dual by design (not key-driven): the emergency sheet "say this" script (`t` and `t2`), the WhatsApp status text built by `ShareStatus` (a message for a mixed group), and the printed ask poster body.

## Adding to the allow-list

Add a prefix only if a person who reads little English could be harmed or miss help without the other language: a phone number or script to say, a rescue or refusal card, a deadline that expires, an official warning and its source, or a "this is not official" notice. "Nice to have" and navigation labels do not qualify. Keep the list short: a test fails above 70 prefixes. Steps: add the prefix in `langPolicy.ts` with a group comment, add a row here, add a test key to `test/lang-policy.test.ts`. Prefer `dual` on one call for a one-off.

## Tests

`web/test/lang-policy.test.ts`: policy table, single versus dual rendering for `Bi` and every local helper, allow-list keys, and per-dictionary checks (same keys in en and hi, no Devanagari in English, no English words in Hindi beyond brand names, Latin digits).
