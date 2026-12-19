# 07 — UX, Hindi, accessibility and low-end performance for Blanket Run

Researched 2026-12-18. Scope: the installable web app (PWA) and the Telegram bot used by three groups:

- **Shelter caretakers (रैन बसेरा केयरटेकर):** often older, low-to-medium literacy, Hindi first, cheap Android phones, mostly indoors.
- **Night volunteers:** students on phones, outdoors in the cold, often wearing gloves, moving between places.
- **NGO coordinators:** on laptops, literate, bilingual, need density and overview.

Items marked **[verify]** are things I could not confirm from a primary source in the time available. Check them before the demo.

---

## Part A. The 12-rule design checklist

1. **The icon carries the meaning and the word confirms it.** Every action and every item has one fixed picture (a realistic, filled glyph, not an abstract line icon), with a short Hindi word under it and English in smaller type. Never show text alone, and never show an icon alone. (Medhi et al. found that text-only interfaces were unusable for first-time low-literacy users. They also found that low-literacy adults recognise lifelike images best.)
2. **Count with + and − steppers, never with a keyboard.** Quantities use a big counter: [−] **12** [+], with quick-add chips (+5, +10) and digits at least 32 px. Free text is optional everywhere and is never required to finish a task. A voice note can stand in for free text.
3. **Keep flows flat: one screen, one question, at most three taps.** A caretaker's "we need blankets tonight" is: open → tap the items → tap the counts → **भेजें / Send**. Avoid menus inside menus, because performance on hierarchical navigation drops with literacy even when the UI has no text (Medhi Thies, CHI 2013).
4. **Never use colour alone.** Status uses colour plus an icon plus a word plus a shape: grey ○ open, amber ◐ claimed, blue ▶ picked up, green ✔ delivered, red ! problem. Colour-blind users and screens that are dim at night both need the extra cues.
5. **Make targets large enough for gloves.** Primary buttons should be at least 56 px tall and full width. All targets should be at least 48×48 px with 8 px gaps, which is well above the WCAG 2.2 AA minimum of 24 px. Put the main action in the bottom third of the screen for one-handed thumb use. Avoid swipe-only and long-press-only gestures.
6. **Use night mode by default for volunteers and a high-contrast light theme for caretakers.** Volunteers outdoors get a dark theme with at least 7:1 text contrast and no pure-white glare. Caretakers indoors get a light theme, which is easier to read. Either group can switch with one visible toggle (☀/🌙), and the choice is remembered.
7. **Every important message can be heard.** Put a 🔊 button next to every instruction and every alert, which plays a short Hindi clip recorded in advance (Opus files of about 5–15 KB each, cached offline). Use the device's Hindi voice only as a fallback. The Telegram bot sends the same clips as voice notes.
8. **Hindi comes first and stays simple.** Use everyday spoken Hindi (कंबल, जैकेट, मोज़े, टोपी, पहुँचा दिया), not Sanskritised Hindi. English appears as a second, smaller line, and coordinators can switch to English-first. Numbers always use Latin digits 0–9.
9. **Every action can be undone, and dangerous ones ask once.** Show a 5-second **वापस लें / Undo** bar (not the formal "पूर्ववत करें") after claim, pick-up or delivery. Use a confirmation sheet only for actions that hurt someone else, such as cancelling a claim or marking items not received. The confirmation repeats the icon and count: "12 कंबल — पहुँचा दिए?"
10. **Assume no network: work offline first and sync later.** Each action is saved on the phone first and shows "फ़ोन में सेव ✔ — नेट आने पर भेज देंगे" (saved on phone, will send when the network returns). There are no spinners that block work. Retries happen in the background, and each action has an ID so it cannot be sent twice.
11. **Keep it small on a cheap phone.** The app shell should be under 150 KB compressed, of which JS is under 100 KB. The first useful screen should appear in under 5 s on slow 3G. Use system fonts (no web-font download for Devanagari on Android). Do not use maps on the caretaker screen.
12. **Safety information is always one tap away and works without internet.** A permanent **📞 मदद / Help** button gives call links (112, 108, the shelter-board helpline) and shows the cold-safety cards: hypothermia signs, and "बंद कमरे में अंगीठी/आग कभी नहीं". These are cached offline and can be played as audio.

---

## Part B. Microcopy table (Hindi first, English second)

Notes on wording:
- People say **कंबल (kambal)**, not "कम्बल" in older spelling (both appear, and कंबल is the modern standard). Use **दरी** or **चटाई** for a ground mat. **तिरपाल (tirpal)** is the word for a tarpaulin or plastic sheet. Many caretakers will say "नीचे बिछाने वाली दरी".
- "Volunteer" is commonly said as **वॉलंटियर**. सेवक/स्वयंसेवक sounds formal or political, so avoid them.
- Shelters are **रैन बसेरा (rain basera)** in Delhi. That is the word on DUSIB signboards.
- Prefer verbs people use on the phone: **ले लिया, उठा लिया, पहुँचा दिया, मिल गया**.
- Use **आप** forms throughout. They are polite to older caretakers.

### B1. Items (each with its icon)

| # | Key | Hindi | English | Notes |
|---|-----|-------|---------|-------|
| 1 | item.blanket | कंबल | Blanket | Most important word in the app |
| 2 | item.groundsheet | नीचे बिछाने की दरी / तिरपाल | Ground sheet / mat | Show "दरी" on the button and the full phrase in the 🔊 audio |
| 3 | item.jacket_adult | बड़ों की जैकेट | Adult jacket | |
| 4 | item.jacket_child | बच्चों की जैकेट | Child jacket | |
| 5 | item.socks | मोज़े | Socks | "जुराब" is also understood in Delhi/Punjabi homes |
| 6 | item.cap | टोपी | Woollen cap | "ऊनी टोपी" in audio |

### B2. Caretaker: telling us what the shelter needs tonight

| # | Key | Hindi | English |
|---|-----|-------|---------|
| 7 | need.title | आज रात क्या चाहिए? | What do you need tonight? |
| 8 | need.people_tonight | आज रात कितने लोग हैं? | How many people tonight? |
| 9 | need.women_children | यहाँ औरतें और बच्चे हैं | Women and children are here |
| 10 | need.elderly | यहाँ बुज़ुर्ग हैं | Elderly people are here |
| 11 | need.wet | आज रात गीला है / बारिश हुई है | It's wet tonight / it rained |
| 12 | need.send | भेजें | Send |
| 13 | need.sent_offline | फ़ोन में सेव हो गया ✔ नेट आते ही भेज देंगे | Saved on your phone ✔ We'll send it when the network is back |
| 14 | need.sent_ok | आपकी माँग पहुँच गई ✔ | Your request has reached us ✔ |
| 15 | need.for_someone_else | किसी और के लिए माँगें | Request for someone else |
| 16 | need.for_someone_else_hint | सड़क पर किसी को ठंड लग रही है? जगह बताइए | Someone out in the cold? Tell us where |
| 17 | recv.title | सामान मिल गया? | Did you get the items? |
| 18 | recv.yes | हाँ, मिल गया ✔ | Yes, received ✔ |
| 19 | recv.partial | कुछ कम मिला | Got fewer than promised |
| 20 | recv.no | नहीं मिला | Not received |

### B3. Volunteer: claim, pick up, deliver

| # | Key | Hindi | English |
|---|-----|-------|---------|
| 21 | run.claim | मैं ले जाऊँगा/जाऊँगी | I'll take this |
| 22 | run.claim_short | ले जाऊँगा | Claim |
| 23 | run.claimed | आपने ये काम ले लिया ✔ | You've claimed this ✔ |
| 24 | run.pickup_point | सामान यहाँ से उठाएँ | Pick up from here (collection point) |
| 25 | run.picked_up | सामान उठा लिया | Picked up |
| 26 | run.delivered | पहुँचा दिया | Delivered |
| 27 | run.delivered_confirm | {n} {item} पहुँचा दिए? | Delivered {n} {item}? |
| 28 | run.taken_by_other | ये काम किसी और ने ले लिया है | Someone else took this |
| 29 | run.plan_changed | प्लान बदल गया है — नया काम देखें | Plan changed — see the new task |
| 30 | run.cancel_claim | मैं नहीं जा पाऊँगा/पाऊँगी | I can't go (release this) |
| 31 | run.undo | वापस लें | Undo |
| 32 | run.thanks | शुक्रिया! आज {n} लोगों को गर्मी मिली | Thank you! {n} people are warmer tonight |
| 33 | run.call_caretaker | केयरटेकर को फ़ोन करें | Call the caretaker |

### B4. Status words (always with colour + shape)

| # | Key | Hindi | English |
|---|-----|-------|---------|
| 34 | status.open | खुला ○ | Open ○ |
| 35 | status.claimed | किसी ने लिया ◐ | Claimed ◐ |
| 36 | status.on_way | रास्ते में ▶ | On the way ▶ |
| 37 | status.delivered | पहुँच गया ✔ | Delivered ✔ |
| 38 | status.problem | दिक्कत है ! | Problem ! |

### B5. Network, errors, general

| # | Key | Hindi | English |
|---|-----|-------|---------|
| 39 | net.offline | नेट नहीं है — आप काम करते रहिए | No internet — you can keep working |
| 40 | net.synced | सब भेज दिया ✔ | Everything sent ✔ |
| 41 | err.generic | कुछ गड़बड़ हुई। दोबारा दबाएँ | Something went wrong. Tap again |
| 42 | gen.listen | सुनें 🔊 | Listen 🔊 |
| 43 | gen.yes / gen.no | हाँ / नहीं | Yes / No |
| 44 | gen.back | पीछे | Back |
| 45 | gen.lang_toggle | English / हिंदी | English / Hindi |

### B6. Safety and help (cached offline, with audio)

| # | Key | Hindi | English |
|---|-----|-------|---------|
| 46 | help.button | 📞 मदद | 📞 Help |
| 47 | help.call_emergency | इमरजेंसी: 112 पर फ़ोन करें | Emergency: call 112 |
| 48 | help.call_ambulance | एम्बुलेंस: 108 | Ambulance: 108 |
| 49 | help.call_shelter_board | रैन बसेरा हेल्पलाइन: 14461 **[verify]** | Shelter helpline (DUSIB): 14461 **[verify]** |
| 50 | safety.hypo_title | ठंड से खतरा — ये निशान देखें | Danger from cold — watch for these signs |
| 51 | safety.hypo_signs | बहुत काँपना, बोली लड़खड़ाना, उलझन, बहुत नींद आना, त्वचा ठंडी और पीली | Heavy shivering, slurred speech, confusion, very sleepy, cold pale skin |
| 52 | safety.hypo_worse | काँपना अचानक बंद हो जाए तो खतरा बढ़ गया है — तुरंत 112 या 108 | If shivering suddenly stops, it's getting worse — call 112 or 108 now |
| 53 | safety.hypo_do | सूखे कपड़े पहनाएँ, कंबल में लपेटें, गर्म मीठा पेय दें (अगर होश में हों) | Change into dry clothes, wrap in a blanket, give a warm sweet drink (only if awake) |
| 54 | safety.hypo_dont | शराब न दें, हाथ-पैर न रगड़ें, आग के बिल्कुल पास न बिठाएँ | No alcohol, don't rub hands and feet, don't sit them right next to a fire |
| 55 | safety.fire_closed_room | बंद कमरे में अंगीठी या आग कभी न जलाएँ — धुआँ नहीं दिखता, पर जान ले लेता है | Never burn an angithi or fire in a closed room — the gas is invisible but it kills |
| 56 | safety.fire_sleep | अंगीठी जलाकर कभी न सोएँ। खिड़की-दरवाज़ा थोड़ा खुला रखें | Never sleep with an angithi burning. Keep a window or door slightly open |
| 57 | safety.co_signs | सिर दर्द, चक्कर, उल्टी जैसा लगे तो तुरंत बाहर खुली हवा में जाएँ | Headache, dizziness or nausea? Go outside into fresh air immediately |
| 58 | safety.wet | गीले कपड़े तुरंत बदलें — गीला कपड़ा ठंड जल्दी लाता है | Change wet clothes immediately — wet clothes make you cold fast |

Grammar: strings 21, 30 vary by gender (जाऊँगा/जाऊँगी). Do not ask for gender. Show the neutral short form (22, "ले जाऊँगा" works colloquially for everyone on a button) or use "मैं ले जाता/जाती हूँ" in audio recorded in two voices. A simpler neutral option is **"ये काम मेरा"** ("this task is mine"), which has no gender. Test both with real volunteers.

Clinical wording in 51–54 is based on NHS and nidirect guidance (sources below). Have a doctor or the partner NGO check the Hindi before release.

---

## Part C. Research findings behind the rules

### C1. Low-literacy and first-time smartphone users in India

- **Text-free UIs (Microsoft Research India).** Medhi, Sagar and Toyama built UIs that relied heavily on photos and graphics, with voice in place of text. Users from the target communities strongly preferred these over text UIs. The ToCHI follow-up studied 90 low-literacy subjects in four countries. It found that textual UIs were unusable for first-time low-literacy users and error-prone for literate novices. Voice and graphical UIs did better, and a live operator did best. Lesson: **graphics + voice, with a human fallback** (the 📞 caretaker or coordinator call button).
  - https://www.microsoft.com/en-us/research/?p=160568
  - https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf
  - https://courses.cs.washington.edu/courses/cse490c/18au/readings/medhi-thies-2015.pdf (monograph)
- **Hierarchy hurts.** Performance in navigating UI hierarchies correlates with literacy and with Raven's scores, even when the UI has no text. Lesson: **keep the app flat** (rule 3). https://www.microsoft.com/en-us/research/?p=164235
- **Lifelike images are recognised best** by low-literacy adults (CAPITAL Words, CHI 2016 EA, via search summary). Prefer filled, realistic glyphs or emoji-style art over thin line icons for the caretaker view.
- **Google Next Billion Users.** The guidance centres on Connectivity, Compatibility and Cost. Design for offline, reduce reliance on typed text and language-specific hierarchies, and use visual cues. Google also published a voice-first playbook, and NBU worked with IDEO and the Gates Foundation on "Digital Confidence" tools. Two practical lessons: build confidence by showing that **nothing breaks if you tap** (Undo, rule 9), and **don't punish** mistakes.
  - https://blog.google/technology/next-billion-users/voice-users-playbook/
  - https://design.google/library/connectivity-culture-and-credit
  - https://blog.google/technology/next-billion-users/anthology-insights-more-inclusive-internet/
  - https://jp.ideo.com/blog/5-tools-to-design-for-digital-confidence
- **ASHA and Khushi Baby.** ASHABot (Khushi Baby with Microsoft Research) runs on WhatsApp because ASHAs already use it. Answers come as text and voice notes, which ASHAs often play aloud to patients. Lesson: **meet users in the chat app they already have**. That is why the Telegram bot matters, and a WhatsApp channel is worth considering later. Send voice notes. Khushi Baby's original design avoided typing (it used NFC pendants) because communities had limited literacy.
  - https://arxiv.org/html/2409.10913v3
  - https://unesdoc.unesco.org/ark:/48223/pf0000260596
  - DeRenzi et al., CHI 2017 (voice versus web feedback to CHWs): https://pubs.cs.uct.ac.za/id/eprint/1207/1/p2770-derenzi.pdf
- **Gram Vaani / Mobile Vaani.** A **missed call** to a 10-digit number triggers a free callback IVR, where people listen to or record messages. Stranded migrants used it in 2020. Lesson for caretakers without data: a **missed-call or IVR path** ("press 1 for blankets, then speak the count") can feed the same backend. See the access-channels report (02).
  - https://slate.com/technology/2021/06/mobile-vaani-missed-calls-rural-india-covid.html
  - https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/wp-content/uploads/2024/04/Language-and-Digital-Humanitarian-Action_CaseStudies_MobileVaani_R.pdf

**What works, summarised:**
- Show the icon and the word together.
- Give every instruction a voice prompt.
- Use big numeric steppers instead of keyboards.
- Keep linear, flat flows.
- Show the same icon on the confirmation ("12 × [blanket] — sent?").
- Give positive feedback with sound or vibration.
- Provide a human to call.
- Train users in person with a printed one-page picture guide stuck on the shelter wall, with a QR code that opens the PWA.

### C2. Hindi typography on the web

- **Fonts.** These are free (OFL) fonts:
  - **Noto Sans Devanagari** is neutral, has the widest coverage, and is usually already the Devanagari system fallback on Android **[verify per device]**. Using the system stack therefore downloads **zero bytes** for Hindi.
  - **Hind** was designed explicitly for UI text, with open apertures and monolinear strokes.
  - **Mukta** is used by most major Indian newspapers online, including Dainik Jagran (Google Design).
  - **Tiro Devanagari Hindi** is a serif text face. It is good for print and posters but not for small UI on low-DPI screens.
  - Sources: https://fonts.google.com/specimen/Hind/about · https://www.design.google/library/new-wave-indian-type-design · https://fontsource.org/fonts/noto-sans-devanagari/about · W3C Devanagari layout requirements: https://www.w3.org/TR/deva-lreq/
- **Recommendation.** Use `font-family: system-ui, "Noto Sans Devanagari", "Hind", sans-serif;` and **do not ship a web font** for the caretaker or volunteer app. If brand consistency is needed, self-host one subsetted Hind or Mukta weight (Devanagari subset only, woff2, about 60–90 KB per weight **[verify size]**) with `font-display: swap`, and only for coordinators on laptops.
- **Sizes.** Devanagari glyphs look smaller than Latin at the same px, because of the headline (शिरोरेखा) and the matras above and below. Use a body size of at least **18 px** (target 20 px for caretakers), buttons at 20–22 px, and counters at **32–40 px**. Use a **line height of 1.5–1.7** so that ि ी ु ू and reph marks don't collide. Avoid `letter-spacing`, because it breaks conjuncts. Never use `text-transform: uppercase` or synthetic bold. Use weight 500 or 600 rather than 700 on low-DPI screens so the counters inside letters stay open.
- **Digits.** Use the **international form of Indian numerals (0–9)**, which Article 343(1) of the Constitution specifies for official use. They are also what people see on prices and phone numbers. Devanagari digits (१२३) confuse many younger users. Set `font-variant-numeric: tabular-nums` so counters don't jitter.
- **Mixed text.** Set `lang="hi"` on Hindi strings and `lang="en"` on English, so that TalkBack and Chrome choose the right voice and hyphenation. Keep English as a second line (smaller, about 0.85×, lower contrast but still at least 4.5:1) rather than inline with slashes.
- **Government apps.** UMANG offers about 20 languages, including Hindi, through a language selector, and its redesign is documented as a UX4G case study. The pattern the government follows is **choose the language once on the first screen and switch it later in the header**. Aarogya Setu followed the same pattern. Neither publishes detailed typography specs, so this is based on the store listings and the UX4G page. UX4G (the Government of India's design system) is worth borrowing tokens from.
  - https://apps.apple.com/in/app/umang/id1236448857 · https://ux4g.gov.in/case-studies/ux4g-umang.php · https://analyticsindiamag.com/ai-features/umang-the-friendly-neighbourhood-super-app-breaking-barriers
- **Our choice for Blanket Run.** Ask nothing on first launch. Default to Hindi-first with an English second line, and show one visible "English / हिंदी" pill in the header. Coordinators default to English-first on desktop.

### C3. Night and outdoor use

- **Theme.**
  - Volunteers are outside at night, where a dark UI reduces glare, keeps them from being dazzled, and makes them less conspicuous. Use a dark grey background (#121212-ish), not pure black. Use off-white text (#F2F2F2, at least 7:1) and saturated status colours lightened for dark backgrounds.
  - Caretakers are indoors under tube lights, where dark text on a light background reads better for longer text.
  - **Battery:** dark mode saves real power only on OLED screens. Many cheap Androids are LCD, so treat dark mode as a comfort feature, not a battery feature.
- **Brightness.** A web app cannot set screen brightness. Use high contrast so users can turn brightness down. During active delivery, use the **Screen Wake Lock API** (Chrome Android) so the screen doesn't sleep while the volunteer is at a shelter. Release it as soon as the delivery is marked.
- **Gloves.** Research on bare fingers sets a 10 mm minimum (Lee & Zhai) and 11.43 mm for older users (Jin et al.). Non-disabled performance plateaus around **20 mm**, and disabled users keep improving beyond that (W3C summary). Gloves and cold both reduce accuracy, and enlarging the effective target size reduces errors.
  - **Spec:** primary buttons are full width and **at least 56 px (about 9–10 mm) tall**, with steppers about 64×64 px. Spacing of at least 8 px. Add hit-slop padding beyond the visible edge. Avoid drag, long-press, double-tap and small "x" close icons.
  - Sources: https://www.w3.org/WAI/GL/mobile-a11y-tf/wiki/Summary_of_Research_on_Touch/Pointer_Target_Size · https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- **One hand.** Primary actions go in the bottom 40% of the screen. Navigation should not depend on the top-left corner. Use a sticky bottom action bar. The volunteer task card should show the shelter name, distance, items with counts, and one big button that changes with state: Claim → Picked up → Delivered.
- **Haptics.** `navigator.vibrate()` works in Chrome on Android but not on iOS Safari. Use short patterns: success `[40]`, new nearby task `[80, 60, 80]`, problem or warning `[200, 100, 200]`. Always pair a vibration with a visual and audio cue. Telegram notifications cover iOS users.
- **Battery and data.** No live GPS tracking. Read location only when the volunteer taps "near me". Avoid continuous animation. Poll only when the app is open, or use push.

### C4. Accessibility (WCAG 2.2 AA essentials that matter here)

- **1.4.3 Contrast:** 4.5:1 for text and 3:1 for large text and UI components (1.4.11). We target 7:1 for night mode.
- **1.4.1 Use of colour:** status is never shown by colour alone (rule 4).
- **2.5.8 Target size (minimum, AA):** 24×24 CSS px or enough spacing. We go far beyond this (48–64 px). 2.5.5 (AAA) is 44×44. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · https://w3.org/WAI/standards-guidelines/wcag/new-in-22/
- **3.3.7 Redundant entry and 3.3.8 Accessible authentication (new in 2.2):** don't make people retype the shelter, phone or counts, and don't use passwords or puzzles to log in. Use OTP from the phone number or a magic link through Telegram instead. Caretakers stay logged in on a device bound to their shelter.
- **2.4.11 Focus not obscured:** the sticky bottom bar must not hide focused fields.
- **3.1.1 / 3.1.2 Language of page and parts:** use `<html lang="hi">` and `lang="en"` on English spans so TalkBack switches voices. TalkBack supports Hindi through Google Text-to-speech, and Hindi voice data may need a one-time download on some phones, which is part of onboarding. https://support.google.com/accessibility/android/answer/11101402
- **Accessible names:** every icon button gets a Hindi accessible name (`aria-label="कंबल जोड़ें"`). Counters use `role="spinbutton"` or a native `<input type="number">` with `aria-valuenow`. Changes in a count are announced politely ("कंबल: 12").
- **2.3.3 / prefers-reduced-motion:** no parallax or confetti. Keep transitions at 150 ms or less and turn them off when the user asks for reduced motion. This also helps old CPUs.
- **Zoom:** support 200% text zoom and Android "Large font" without clipping. Use rem units, wrap labels, and never set fixed heights on text containers.

### C5. Icon set (recommendations and licences)

Licences:

| Library | Licence | Attribution needed? |
|---|---|---|
| Lucide | ISC (parts MIT from Feather) | No (keep the licence file) |
| Tabler Icons | MIT | No |
| Phosphor | MIT | No |
| OpenMoji | CC BY-SA 4.0 | **Yes**, plus share-alike for modified icons |
| Noto Emoji | Apache 2.0 for the images, OFL for the font **[verify on repo]** | Licence notice |

Sources: https://lucide.dev/license.md · https://icon-sets.iconify.design/openmoji/ · https://github.com/googlefonts/noto-emoji

**Strategy.** For the caretaker and volunteer views, use **colour emoji-style art from Noto Emoji (Apache 2.0) or OpenMoji**. These are lifelike images, which recognise better than line icons for low-literacy users. Export the SVGs into the app so that rendering doesn't depend on the phone's emoji font version. Use **Tabler or Lucide line icons** for coordinator chrome such as navigation and tables. Two items, **blanket** and **ground sheet**, have no Unicode emoji or good open icon, so draw two simple custom SVGs: a folded striped blanket and a rolled mat. Keep them in the same filled style.

| Concept | Primary (filled / lifelike) | Line icon (coordinator) | Notes |
|---|---|---|---|
| Blanket | **Custom SVG** (folded blanket with stripes) | Tabler `blanket` **[verify]** / Lucide `bed` | No Unicode emoji exists |
| Ground sheet / mat | **Custom SVG** (rolled mat) | Lucide `rectangle-horizontal` / Tabler `layout-bottombar` (weak) | Test with caretakers; consider a photo |
| Adult jacket | Noto 🧥 coat (U+1F9E5) | Tabler `jacket` **[verify]** / Lucide `shirt` | |
| Child jacket | 🧥 + small 🧒 badge, or a smaller coat | Tabler `baby-carriage` (confirmed) as a modifier | Size difference alone is not enough; add the child badge |
| Socks | Noto 🧦 (U+1F9E6) | Phosphor `Sock` **[verify]** | |
| Cap | Noto 🧢 billed cap (U+1F9E2), or custom woollen beanie | Tabler `hat` / Phosphor `BaseballCap` **[verify]** | A beanie is more accurate; 🧢 is recognisable |
| Women and children present | Noto 👩‍👧 (woman and girl) | Tabler `woman` + `baby-carriage`; Lucide `baby` | |
| Elderly | Noto 🧓 older person / 👵 | Tabler `old` **[verify]** | |
| Wet / rain | Noto 🌧 / 💧 | Lucide `cloud-rain`, `droplets` | |
| People count | Noto 👥 + number | Lucide `users` / Tabler `users-group` | Always show the number big |
| Shelter (rain basera) | Noto 🏠 / ⛺ (a tent matches tent shelters) | Lucide `house` / Tabler `building-community` | Photo of the actual shelter on its card is best |
| Volunteer / scooter | Noto 🛵 (U+1F6F5) | Tabler `scooter` / Lucide `bike` | |
| Collection point | Noto 📦 + 📍 | Lucide `warehouse`, `map-pin`, `package` | |
| Phone call / helpline | Noto 📞 | Lucide `phone-call` | Always green, always bottom-right |
| Fire danger (closed room) | Noto 🔥 inside a red ⛔ circle | Lucide `flame` + `ban` | |
| Delivered / received | ✔ in a green circle | Lucide `circle-check` | Pair with "पहुँचा दिया" |

Before the demo, check every **[verify]** name in the live icon browsers (tabler.io/icons, phosphoricons.com, lucide.dev/icons). Then run a **5-minute card-sort test**: show caretakers printed icons and ask "ये क्या है?" (what is this?). Keep any icon that at least 4 of 5 people name correctly.

### C6. Offline and 2G/3G performance budget

- **Baseline.** Alex Russell's 2024 "performance inequality gap" sets budgets for first load in **5 s at P75**. A markup-centric site gets **about 2.5 MiB total with 100 KiB of JS**. A 3 s target gets **about 75 KiB of JS** in a markup-centric site. His reference device is the Galaxy A51 class, and many caretakers will have cheaper phones than that. https://infrequently.org/2024/01/performance-inequality-gap-2024/
- **Budget for Blanket Run (caretaker and volunteer routes):**

| Asset | Budget (compressed) |
|---|---|
| HTML + CSS for the app shell | ≤ 30 KB |
| JS (framework + app) | **≤ 100 KB** (prefer Preact, Svelte or vanilla; no heavy UI kit, no moment.js) |
| Icons (inline SVG sprite) | ≤ 25 KB |
| Hindi audio clips (lazy, cached) | ≤ 15 KB each, about 20 clips ≈ 300 KB, fetched after first paint |
| Web fonts | **0 KB** (system Devanagari) |
| Maps | Not on caretaker routes; coordinator and volunteer use a "📍 Open in Google Maps" link instead of an embedded map |
| **First load total** | **≤ 200 KB**, giving an interactive screen in under 5 s on slow 3G (about 400 kbps, 400 ms RTT) |

- **Caching strategy (Workbox or a hand-written service worker):**
  - The app shell, icons and safety cards are **precached** and versioned.
  - Shelter list and open tasks use **stale-while-revalidate**: show the last known state immediately with a "last updated 10 min ago" label.
  - Writes (requests, claims, deliveries) go into an **IndexedDB outbox**. They are replayed with Background Sync (supported in Chromium/Android) or on the next `online` event and app open. Each write carries a client UUID so the server ignores duplicates. Conflicts such as "someone else took this" come back as friendly messages (string 28).
  - Audio clips are **cache-first** after the first play, or prefetched on Wi-Fi.
- **Other points:**
  - Keep the web app manifest `display: standalone`, with a small icon set.
  - Add an "Add to home screen" prompt after the second visit, not on the first.
  - Compress with Brotli and use HTTP/2 (CloudFront).
  - Test with Chrome DevTools "Slow 3G" plus 6× CPU throttle, and on a real ₹6–8k Android phone.
- **Telegram bot as the lighter path.** Telegram is already installed and handles its own offline queueing. Inline keyboards give big tap buttons ("🧣 कंबल +5"). Voice notes deliver the audio prompts. Use it for caretakers who won't install anything.

### C7. Delhi-specific safety content (why rule 12 exists)

- Deaths from carbon monoxide given off by **angithi (coal braziers) in closed rooms** recur every Delhi winter. Fifteen people died this way in January 2024 alone. Six died in two incidents on 14 January 2024, with windows shut or doors locked from inside. An AIIMS-related study found that 95% of CO deaths occurred in winter. The Delhi Fire Service advises never burning a fire in a closed space.
  - https://www.siasat.com/deadly-winter-15-died-in-jan-after-inhaling-angithi-smoke-in-delhi-2967280/
  - https://www.indiatvnews.com/delhi/delhi-6-including-4-of-family-die-after-inhaling-toxic-fumes-of-coal-braziers-in-2-separate-incidents-cold-wave-angithi-smoke-2024-01-14-911805
  - https://www.deccanherald.com/india/delhi/six-die-after-inhaling-toxic-fumes-from-coal-braziers-in-two-separate-incidents-in-delhi-2848409
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC5848400/
- **Hypothermia signs** (NHS and nidirect): shivering, cold pale skin, slurred speech, fast breathing, tiredness, confusion. **When shivering stops it is getting worse**, and it is an emergency. People with hypothermia often don't realise they have it, so others must watch for it.
  - https://www.nhs.uk/conditions/hypothermia/
  - https://www.nidirect.gov.uk/conditions/hypothermia
- **Where the safety cards appear.** Show them in the app's Help screen, push them as a Telegram message on nights below 8 °C, and print them as a one-page poster for each shelter (picture-first, with large Hindi).

---

## Part D. Quick-test plan (before the demo, about 1 hour)

1. **Icon card sort:** 5 people, 15 icons, target at least 80% named correctly.
2. **Glove test:** a volunteer wearing woollen gloves completes Claim → Picked up → Delivered with no mis-taps. Use touchscreen gloves too if available.
3. **Slow-3G and throttled-CPU load test:** first screen in under 5 s, and the outbox survives airplane mode followed by a reload.
4. **TalkBack test:** with Android set to Hindi, the counter announces "कंबल, 12" and the buttons read correctly.
5. **Read-aloud test of the microcopy:** an older caretaker reads strings 7–20. Replace any word they hesitate on.
