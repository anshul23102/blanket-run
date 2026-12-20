# Hindi review sheet

Every Hindi string changed in the copy pass of 19 Dec 2026, with its English meaning. A native Hindi speaker can check all of it in about 15 minutes. "NS?" in the note column means a native speaker is needed for that line: the wording is a judgement call (usually gender-neutral phrasing or a plain-word replacement for jargon). Lines without "NS?" are straightforward fixes (danda, register, term drift, or a translation of a changed English line).

## Style rules the copy follows

- Polite आप register; imperatives in -एँ/-ें (बताएँ, जाएँ), never -इए.
- Gender-neutral verbs: no जाऊँगा/जाऊँगी. Buttons use action labels ("यह काम लें") or "जाना है".
- Fixed terms: रैन बसेरा (shelter), वॉलंटियर (volunteer), कंबल, ब्लैंकेट रन, कलेक्शन पॉइंट, दरी, महिला (not औरत), गरम (adjective; गर्मी and गर्माहट keep their spelling), फ़ोन करें (not कॉल करें), आईडी.
- Danda (।) ends full sentences; short labels have no stop. Latin digits 0-9.
- Nukta kept for ज़ and फ़; not used for ख, ग or क.
- Times: "रात 9:00 बजे" (सुबह / दोपहर / शाम / रात first). Dates: "18 दिसंबर". Written by `formatTime` and `formatDate` in `web/src/i18n.tsx`; the strings never add बजे themselves.
- Emergency numbers: "112 (इमरजेंसी)" and "102 (दिल्ली एम्बुलेंस सेवा)". 108 is not used anywhere.
- Items that are counted use a unit word: "5 जोड़ी मोज़े", "20 कप गरम चाय" (see `itemQty` in `web/src/i18n.tsx`).

## Strings

| Key | Hindi | English | Note |
|---|---|---|---|
| `need.fewer_items` | कम चीज़ें दिखाएँ | Show fewer items | NS? was: और चीज़ें छिपाएँ |
| `need.women_children` | यहाँ महिलाएँ और बच्चे हैं | Women and children are here | was: यहाँ औरतें और बच्चे हैं |
| `need.wet` | आज रात बारिश हुई है, सब गीला है | It rained tonight and everything is wet | NS? was: आज रात गीला है / बारिश हुई है |
| `need.sent_offline` | फ़ोन में सेव हो गया ✔ नेट आते ही भेज देंगे। | Saved on your phone ✔ We will send it when the network is back. | was: फ़ोन में सेव हो गया ✔ नेट आते ही भेज देंगे |
| `need.for_someone_else_hint` | सड़क पर किसी को ठंड लग रही है? जगह बताएँ। | Is someone out in the cold? Tell us where. | was: सड़क पर किसी को ठंड लग रही है? जगह बताइए |
| `need.someone_else_where` | सबसे पास का रैन बसेरा चुनें। सामान वहीं पहुँचेगा। | Choose the nearest shelter (rain basera). The items will be sent there. | was: सबसे पास का रैन बसेरा चुनें — सामान वहीं पहुँचेगा |
| `need.nothing_yet` | कम से कम एक चीज़ चुनें। | Choose at least one item. | was: कम से कम एक चीज़ चुनें |
| `recv.button` | सामान मिल गया | Items received | was: सामान मिला ✅ |
| `run.claim` | यह काम लें | Take this run | NS? was: मैं ले जाऊँगा/जाऊँगी |
| `run.claim_short` | यह काम लें | Take this run | NS? was: ले जाऊँगा |
| `run.claimed` | आपने यह काम ले लिया ✔ | You have taken this run ✔ | was: आपने ये काम ले लिया ✔ |
| `run.delivered_confirm` | {item} पहुँचाने का काम पूरा हुआ? | Delivered {item}? | NS? was: {n} {item} पहुँचा दिए? |
| `run.taken_by_other` | यह काम किसी और ने ले लिया है। | Someone else took this run. | was: ये काम किसी और ने ले लिया है |
| `run.taken_next` | अगला काम नीचे है। | Here is the next run. | NS? was: अगला काम नीचे है |
| `run.plan_changed` | प्लान बदल गया है। नया काम देखें। | The plan has changed. See the new run. | NS? was: प्लान बदल गया है — नया काम देखें |
| `run.go_instead` | अब {place} जाएँ | Go to {place} instead | was: अब {place} जाइए |
| `run.go_instead_btn` | ठीक है, वहाँ जाना है | OK, I'll go there | NS? was: ठीक है, वहाँ जाऊँगा |
| `run.no_new_run` | अभी कोई और जगह नहीं है। सामान वापस कलेक्शन पॉइंट पर रख दें। | There is no other place right now. Return the items to the collection point. | was: अभी कोई और जगह नहीं — सामान वापस केंद्र पर रख दें |
| `run.cancel_claim` | यह काम छोड़ें | Release this run | NS? was: मैं नहीं जा पाऊँगा/पाऊँगी |
| `run.thanks` | शुक्रिया! आज रात {n} लोगों को गर्मी मिली। | Thank you! {n} people are warmer tonight. | NS? was: शुक्रिया! आज {n} लोगों को गर्मी मिली |
| `run.thanks.one` | शुक्रिया! आज रात 1 व्यक्ति को गर्मी मिली। | Thank you! 1 person is warmer tonight. | NS? |
| `run.hold_left` | मिनट आपके लिए रोके गए | Minutes held for you | NS? was: रुका हुआ |
| `run.none` | अभी कोई काम नहीं है। सब पूरा हो चुका है ✔ | No runs right now. Everything is covered ✔ | was: अभी कोई काम नहीं — सब पूरा है ✔ |
| `run.load` | यहाँ लगभग {n} लोग सोते हैं। {item} ले जाएँ। | About {n} people sleep here. Take {item}. | NS? was: भीड़ ≈ {n}, ले जाएँ {m} |
| `run.covered_tonight` | {by} ने {time} ओढ़ाया। | Covered tonight by {by} at {time}. | NS? was: आज रात {by} ने {time} पर ओढ़ाया |
| `run.already_covered` | यहाँ आज रात पहले ही सामान बँट चुका है | Already covered tonight | NS? was: आज रात यहाँ पहले ही बँट चुका है |
| `run.already_covered_q` | {by} ने {time} यहाँ से {dist} मीटर दूर सामान बाँटा था। फिर भी जाएँ? | {by} covered a spot {dist} m away at {time}. Go anyway? | NS? was: {by} ने {time} पर {dist} मीटर दूर बाँटा। फिर भी जाएँ? |
| `run.go_anyway` | फिर भी जाना है | Go anyway | was: फिर भी जाऊँगा |
| `run.pick_other` | दूसरा काम चुनें | Pick another run | was: कोई और काम |
| `run.quiet_title` | सोते हुए को चुपचाप ओढ़ाएँ | Covering someone who is asleep | NS? was: चुपचाप ओढ़ाएँ |
| `run.quiet_woke` | जगाना पड़ा (चोरी का डर) | Had to wake them (theft risk) | NS? was: जगाया (चोरी का डर) |
| `run.quiet_count.one` | 1 व्यक्ति को ओढ़ाया | 1 person covered | NS? |
| `run.priority` | ज़रूरत का स्कोर | Need score | NS? was: ज़रूरत |
| `status.problem` | दिक्कत है! | Problem! | was: दिक्कत है ! |
| `net.offline` | नेट नहीं है। आप काम करते रहें। | No internet. You can keep working. | was: नेट नहीं है — आप काम करते रहिए |
| `net.pending.one` | 1 काम भेजना बाकी | 1 waiting to send |  |
| `err.generic` | कुछ गड़बड़ हुई। दोबारा दबाएँ। | Something went wrong. Tap again. | was: कुछ गड़बड़ हुई। दोबारा दबाएँ |
| `gen.theme_night` | रात मोड | Night mode | NS? was: रात |
| `gen.theme_day` | दिन मोड | Day mode | NS? was: दिन |
| `gen.loading` | लोड हो रहा है… | Loading… | was: लोड हो रहा है |
| `help.button` | मदद | Help | was: 📞 मदद |
| `help.title` | मदद और फ़ोन नंबर | Help and phone numbers | was: मदद और फ़ोन |
| `help.call_emergency` | 112 पर फ़ोन करें (इमरजेंसी) | Call 112 (emergency) | was: इमरजेंसी: 112 पर फ़ोन करें |
| `help.call_ambulance` | 102 पर फ़ोन करें (दिल्ली एम्बुलेंस सेवा) | Call 102 (Delhi ambulance service) | was: एम्बुलेंस: 108 |
| `help.call_shelter_board` | 14461 पर फ़ोन करें (DUSIB रैन बसेरा हेल्पलाइन) | Call 14461 (DUSIB shelter helpline) | was: रैन बसेरा हेल्पलाइन: 14461 |
| `help.control_room` | 011-23378789 पर फ़ोन करें (DUSIB कंट्रोल रूम) | Call 011-23378789 (DUSIB control room) | was: DUSIB कंट्रोल रूम: 011-23378789 |
| `help.call_dusib` | 14461 पर फ़ोन करें (DUSIB) | Call 14461 (DUSIB) | was: DUSIB 14461 पर फ़ोन करें |
| `safety.hypo_check` | ठंड के खतरे के निशान जाँचें | Cold-danger check: signs to look for | was: ठंड से खतरा जाँचें |
| `safety.hypo_title` | ठंड से खतरा: ये निशान देखें | Danger from the cold: watch for these signs | was: ठंड से खतरा — ये निशान देखें |
| `safety.signs_seen.one` | 1 निशान दिखा | 1 sign seen |  |
| `safety.hypo_worse` | काँपना अचानक बंद हो जाए तो खतरा बढ़ गया है। तुरंत 112 (इमरजेंसी) पर फ़ोन करें। | If shivering suddenly stops, it is getting worse. Call 112 (emergency) now. | was: काँपना अचानक बंद हो जाए तो खतरा बढ़ गया है — तुरंत 112 या 108 |
| `safety.hypo_do` | सूखे कपड़े पहनाएँ, कंबल में लपेटें, गरम मीठा पेय दें (सिर्फ़ अगर होश में हों)। | Put dry clothes on them, wrap them in a blanket, and give a warm sweet drink (only if they are awake). | was: सूखे कपड़े पहनाएँ, कंबल में लपेटें, गर्म मीठा पेय दें (अगर होश में हों) |
| `safety.hypo_dont` | शराब न दें। हाथ-पैर न रगड़ें। आग के बिल्कुल पास न बिठाएँ। | No alcohol. Do not rub their hands and feet. Do not seat them right next to a fire. | was: शराब न दें, हाथ-पैर न रगड़ें, आग के बिल्कुल पास न बिठाएँ |
| `safety.fire_closed_room` | बंद कमरे में अंगीठी या आग कभी न जलाएँ। गैस दिखती नहीं, पर जान ले लेती है। | Never burn an angithi or any fire in a closed room. The gas is invisible, but it kills. | NS? was: बंद कमरे में अंगीठी या आग कभी न जलाएँ — धुआँ नहीं दिखता, पर जान ले लेता है |
| `safety.fire_sleep` | अंगीठी जलाकर कभी न सोएँ। खिड़की या दरवाज़ा थोड़ा खुला रखें। | Never sleep with an angithi burning. Keep a window or door slightly open. | was: अंगीठी जलाकर कभी न सोएँ। खिड़की-दरवाज़ा थोड़ा खुला रखें |
| `safety.co_signs` | सिर दर्द, चक्कर या उल्टी जैसा लगे तो तुरंत बाहर खुली हवा में जाएँ। | Headache, dizziness or nausea? Go outside into fresh air immediately. | was: सिर दर्द, चक्कर, उल्टी जैसा लगे तो तुरंत बाहर खुली हवा में जाएँ |
| `safety.wet` | गीले कपड़े तुरंत बदलें। गीले कपड़ों से ठंड जल्दी लगती है। | Change wet clothes immediately. Wet clothes make you cold fast. | was: गीले कपड़े तुरंत बदलें — गीला कपड़ा ठंड जल्दी लाता है |
| `night.banner` | आज रात: {level} | Tonight: {level} | was: आज रात {level} |
| `home.privacy` | हम कंबल गिनते हैं, लोगों को नहीं। कोई नाम, चेहरा या आईडी नहीं। पुलिस या कार्रवाई करने वाले किसी भी विभाग को कोई जानकारी नहीं दी जाती। | We count blankets, not people. No names, no faces, no ID. Nothing is shared with the police or any enforcement agency. | NS? was: हम कंबल गिनते हैं, लोग नहीं। कोई नाम, चेहरा या आईडी नहीं, और पुलिस या प्रशासन को कोई जानकारी नहीं दी जाती। |
| `demo.cluster` | डेमो जगह | Demo spot | was: डेमो क्लस्टर |
| `demo.simulated` | नकली (डेमो) | Simulated | NS? was: सिम्युलेटेड |
| `board.expires_in` | इस काम के लिए बचा समय | Time left on this claim | was: होल्ड बाकी |
| `board.outcome_clusters` | रात 11:00 बजे से पहले ओढ़ाई गई जगहें | Street spots covered before 11:00 PM | NS? was: 11 बजे से पहले ओढ़ाए गए क्लस्टर |
| `board.official` | सरकारी गिनती: {n} लोग | Official count: {n} people | was: सरकारी: {n} |
| `board.official.one` | सरकारी गिनती: 1 व्यक्ति | Official count: 1 person |  |
| `board.official_when` | आखिरी रिपोर्ट: {date} | Last reported {date} | was: आखिरी रिपोर्ट {date} |
| `board.caretaker_says` | केयरटेकर के अनुसार: {n} लोग | Caretaker says: {n} people | was: केयरटेकर: {n} |
| `board.caretaker_says.one` | केयरटेकर के अनुसार: 1 व्यक्ति | Caretaker says: 1 person |  |
| `board.caretaker_when` | {time} | At {time} | NS? was: {time} बजे |
| `board.location_unknown` | जगह का पता नहीं है | Location unknown | was: जगह पता नहीं |
| `board.why` | यह ऊपर क्यों है | Why it ranks here | was: क्यों ऊपर |
| `token.how` | यह कार्ड किसी को भी दिखाएँ। वे आपके लिए कंबल माँग सकते हैं। | Show this card to anyone. They can ask for a blanket for you. | was: किसी को भी यह कार्ड दिखाएँ — वो आपके लिए कंबल माँग सकते हैं |
| `token.no_id` | आईडी की ज़रूरत नहीं। कोई पैसा नहीं। | No ID needed. No money. | was: कोई पहचान पत्र नहीं चाहिए। कोई पैसा नहीं। |
| `token.unknown` | यह कोड नहीं मिला। | We could not find this code. | was: यह कोड नहीं मिला |
| `token.for` | इस रैन बसेरे के लिए | For this shelter (rain basera) | was: इस रैन बसेरा के लिए |
| `replay.sub` | असली रैन बसेरे, डेमो माँगें | Real shelters, simulated needs | was: असली रैन बसेरे, सिम्युलेटेड माँगें |
| `replay.missing` | रिकॉर्डिंग फ़ाइल अभी नहीं बनी है। छोटा नमूना चल रहा है। | The recording file is not built yet. A short sample is playing. | was: रिकॉर्डिंग फ़ाइल अभी नहीं बनी — छोटा नमूना चल रहा है |
| `replay.redirects` | दूसरी जगह भेजे गए | Sent elsewhere | NS? was: रास्ता बदला |
| `replay.ev.claim` | काम लिया | Taken | NS? was: लिया |
| `replay.ev.warning` | पहले ही ओढ़ाया जा चुका | Already covered | NS? was: पहले से बँटा |
| `replay.ev.redirect` | दूसरी जगह भेजा | Sent elsewhere | NS? was: रास्ता बदला |
| `gen.lang_short` | English | हिंदी | was: EN |
| `run.taken_full` | यह काम किसी और ने ले लिया है। अगला काम नीचे है। | Someone else took this run. Here is the next one. | was: ये काम किसी और ने ले लिया है — अगला काम नीचे है |
| `run.already_covered_here` | {by} ने {time} यहीं सामान बाँटा था। फिर भी जाएँ? | {by} already covered this spot at {time}. Go anyway? | NS? was: {by} ने आज रात {time} पर यहीं बाँटा था। फिर भी जाएँ? |
| `night.banner_past` | उस रात: {level} | That night: {level} | was: उस रात {level} |
| `help.page_lead` | पहले जान बचाने वाले नंबर। नीचे बताएँ कि क्या हुआ है। | Life-saving numbers first. Pick what is happening. | was: पहले जान बचाने वाले नंबर। नीचे बताइए क्या हुआ है। |
| `help.not_call` | ब्लैंकेट रन आपके लिए फ़ोन नहीं करता। नंबर आप खुद दबाएँ। | Blanket Run does not call for you. You tap the number yourself. | was: Blanket Run आपके लिए फ़ोन नहीं करता। नंबर आप खुद दबाएँ। |
| `help.where_label` | आप कहाँ हैं? (आस-पास की कोई जगह या निशानी) | Where are you? (name a landmark nearby) | NS? was: आप कहाँ हैं? (पास की पहचान) |
| `help.num.112` | इमरजेंसी: पुलिस, एम्बुलेंस, फ़ायर | Emergency: police, ambulance, fire | was: पुलिस · एम्बुलेंस · फ़ायर |
| `help.num.102` | दिल्ली एम्बुलेंस सेवा | Delhi ambulance service | was: एम्बुलेंस (दिल्ली CATS) |
| `help.num.181` | महिला हेल्पलाइन (राष्ट्रीय) | Women helpline (national) | NS? was: महिला हेल्पलाइन 181 |
| `help.num.14416` | टेली-मानस (मानसिक स्वास्थ्य) | Tele-MANAS (mental health) | was: टेली-मानस (मन की मदद) |
| `help.num.14461` | DUSIB रैन बसेरा हेल्पलाइन | DUSIB helpline for shelters (rain basera) | NS? was: रैन बसेरा हेल्पलाइन (DUSIB) |
| `help.sit.not_responding.title` | कोई जवाब नहीं दे रहा या बेहोश है | Not responding or unconscious | was: कोई जवाब नहीं दे रहा / बेहोश |
| `help.sit.not_responding.say` | मैं {where} पर हूँ। यहाँ एक व्यक्ति बेहोश है और आवाज़ देने पर जवाब नहीं दे रहा। एम्बुलेंस भेजें। | I am at {where}. A person is unconscious and does not answer when I call. Please send an ambulance. | was: मैं {where} पर हूँ। यहाँ एक आदमी बेहोश है, आवाज़ देने पर जवाब नहीं दे रहा। एम्बुलेंस भेजिए। |
| `help.sit.hypothermia.title` | बहुत काँपना या बोली लड़खड़ाना | Shivering hard or slurred speech | NS? was: बहुत ठंड से काँप रहा है / बोली लड़खड़ा रही है |
| `help.sit.hypothermia.say` | मैं {where} पर हूँ। एक व्यक्ति पर ठंड का बहुत बुरा असर हुआ है: बहुत काँपना, बोली लड़खड़ाना, बहुत नींद। एम्बुलेंस चाहिए। | I am at {where}. A person is badly affected by the cold: shivering, slurred speech, very sleepy. We need an ambulance. | NS? was: मैं {where} पर हूँ। एक आदमी को बहुत ठंड लग गई है। काँप रहा है, बोली लड़खड़ा रही है, बहुत नींद आ रही है। एम्बुलेंस चाहिए। |
| `help.sit.hypothermia.do` | हवा से बचाएँ। गीले कपड़े हटाकर सूखे पहनाएँ, सिर ढकें, कंबल लपेटें। पूरी तरह होश में हों तभी गरम मीठा पेय दें। शराब न दें। | Get them out of the wind. Swap wet clothes for dry ones, cover the head, wrap in a blanket. Give a warm sweet drink only if fully awake. No alcohol. | was: हवा से बचाएँ। गीले कपड़े हटाकर सूखे पहनाएँ, सिर ढकें, कंबल लपेटें। होश में हो तो गर्म मीठा पेय दें। शराब नहीं। |
| `help.sit.child_alone.say` | मैं {where} पर हूँ। यहाँ रात में एक बच्चा अकेला है। चाइल्डलाइन की मदद चाहिए। | I am at {where}. A child is alone here at night. We need Childline help. | was: मैं {where} पर हूँ। यहाँ एक बच्चा रात में अकेला है। चाइल्डलाइन की मदद चाहिए। |
| `help.sit.child_alone.do` | बच्चे के पास, सबको दिखते हुए रुकें। उसे खुद कहीं न ले जाएँ। जगह की निशानी याद रखें। खतरा हो तो 112 (इमरजेंसी) पर फ़ोन करें। | Stay near the child, in plain sight. Do not take the child anywhere yourself. Remember the landmark. If there is danger, call 112 (emergency). | NS? was: बच्चे के पास, दिखते हुए रुकें। उसे खुद कहीं न ले जाएँ। जगह की पहचान याद रखें। खतरा हो तो 112। |
| `help.sit.woman_danger.title` | महिला को खतरा है या उसे परेशान किया जा रहा है | A woman is in danger or being harassed | was: औरत को खतरा / परेशान किया जा रहा है |
| `help.sit.woman_danger.say` | मैं {where} पर हूँ। यहाँ एक महिला खतरे में है और उसे परेशान किया जा रहा है। पुलिस तुरंत चाहिए। | I am at {where}. A woman is in danger here and is being harassed. We need the police now. | was: मैं {where} पर हूँ। यहाँ एक औरत को खतरा है, उसे परेशान किया जा रहा है। पुलिस तुरंत चाहिए। |
| `help.sit.woman_danger.do` | अकेले किसी से न भिड़ें। दूर से नज़र रखें और लोकेशन भेजें। महिला वॉलंटियर: Himmat Plus का SOS दबाएँ। | Do not confront anyone alone. Keep watching from a distance and share the location. Women volunteers: press the Himmat Plus SOS. | was: अकेले भिड़ें नहीं। दूर से देखते रहें और लोकेशन भेजें। महिला स्वयंसेवक: Himmat Plus का SOS दबाएँ। |
| `help.sit.smoke.say` | मैं {where} पर हूँ। बंद टेंट या कमरे में अंगीठी जल रही थी। लोगों को सिर दर्द और उल्टी है, और बहुत नींद आ रही है। एम्बुलेंस चाहिए। | I am at {where}. A brazier was burning in a closed tent or room. People have a headache and vomiting and are very drowsy. We need an ambulance. | was: मैं {where} पर हूँ। बंद टेंट या कमरे में अंगीठी जल रही थी। लोगों को सिर दर्द, उल्टी और बहुत नींद है। एम्बुलेंस चाहिए। |
| `help.sit.smoke.do` | पहले सबको खुली हवा में निकालें। अंगीठी बाहर रखें। फिर 112 (इमरजेंसी) पर फ़ोन करें। अंगीठी जलती हो तो कोई न सोए। | First get everyone into fresh air. Keep the brazier outside. Then call 112 (emergency). Nobody sleeps with a brazier burning. | NS? was: पहले सबको खुली हवा में निकालें। अंगीठी बाहर रखें। फिर 112 लगाएँ। अंगीठी जलाकर कोई न सोए। |
| `help.sit.elderly.title` | बुज़ुर्ग अकेले हैं या फँसे हैं | An elderly person is alone or stranded | was: बुज़ुर्ग अकेले हैं / फँसे हैं |
| `help.sit.elderly.do` | उन्हें हवा से बचाएँ और कंबल दें। उनके पास रुकें। हालत बिगड़े तो 112 (इमरजेंसी) पर फ़ोन करें। | Shield them from the wind and give a blanket. Stay with them. If they get worse, call 112 (emergency). | was: उन्हें हवा से बचाकर कंबल दें। उनके पास रुकें। हालत बिगड़े तो 112। |
| `help.sit.mental.title` | बहुत परेशान हैं (जान का खतरा नहीं) | Very distressed (no immediate danger) | NS? was: बहुत परेशान हैं (खतरा नहीं) |
| `help.sit.mental.say` | यहाँ कोई बहुत परेशान हैं और किसी से बात करना चाहते हैं। | A person here is very distressed and wants to talk to someone. | NS? was: यहाँ एक इंसान बहुत परेशान है और किसी से बात करना चाहता है। |
| `help.sit.mental.do` | शांति से सुनें। अकेला न छोड़ें। खुद को नुकसान पहुँचाने का डर हो तो 112 (इमरजेंसी) पर फ़ोन करें। | Listen calmly. Do not leave them alone. If you fear they may harm themselves, call 112 (emergency). | was: शांति से सुनें। अकेला न छोड़ें। खुद को नुकसान का खतरा लगे तो 112। |
| `help.sit.needs_bed.do` | DUSIB की रेस्क्यू वैन रात 10:00 बजे से सुबह 4:00 बजे तक चलती हैं। 14461 न लगे तो कंट्रोल रूम का नंबर लगाएँ। | DUSIB's rescue vans run from 10:00 PM to 4:00 AM. If 14461 does not connect, call the control room. | was: DUSIB की रेस्क्यू वैन रात 10 से सुबह 4 बजे तक चलती है। 14461 न लगे तो कंट्रोल रूम का नंबर लगाएँ। |
| `sos.footer` | यह संदेश ब्लैंकेट रन से बना है। इससे किसी को फ़ोन नहीं गया। | This message was made by Blanket Run. It has not called anyone. | was: यह संदेश Blanket Run से बना है। इससे किसी को फ़ोन नहीं गया। |
| `sos.location_off` | लोकेशन नहीं मिली। जगह की कोई निशानी लिखें। | Could not get your location. Type a landmark. | was: लोकेशन नहीं मिली। जगह की पहचान लिखें। |
| `sos.cond.not_responding` | जवाब नहीं दे रहे | Not responding | NS? was: जवाब नहीं दे रहा |
| `sos.cond.woman` | महिला खतरे में है | Woman in danger | was: औरत को खतरा |
| `alert.demo` | डेमो नमूना: 9 नवंबर का असली अलर्ट | Demo sample: a real alert from 9 November | was: डेमो नमूना: असली अलर्ट, 9 नवंबर का |
| `alert.none_sub` | NDMA SACHET हर 15 मिनट में देखा जाता है। | NDMA SACHET is checked every 15 minutes. | was: NDMA SACHET हर 15 मिनट में देखा जाता है |
| `smog.mask` | हवा खराब है (AQI {aqi})। कंबल के साथ मास्क दें। | Air is poor (AQI {aqi}). Give masks with the blankets. | was: हवा खराब है (AQI {aqi}). कंबल के साथ मास्क दें। |
| `smog.priority` | हवा बहुत खराब है (AQI {aqi})। बुज़ुर्गों और बच्चों को पहले मास्क और कंबल दें। | Air is very poor (AQI {aqi}). Masks and blankets first for the elderly and children. | was: हवा बहुत खराब है (AQI {aqi}). बुज़ुर्गों और बच्चों को पहले मास्क और कंबल दें। |
| `smog.source` | हवा की गुणवत्ता: Open-Meteo, {time} | Air quality: Open-Meteo, {time} | was: हवा: Open-Meteo, {time} |
| `official.line` | सरकारी गिनती: {cap} में से {n} (DUSIB, {date} की रात) | Official count: {n} of {cap} (DUSIB, night of {date}) | was: सरकारी: {n}/{cap} (DUSIB, {date} की रात) |
| `official.reporting` | {total} में से {n} रैन बसेरों ने गिनती भेजी | {n} of {total} shelters reported | was: {n} में से {total} शेल्टर ने गिनती भेजी |
| `goonj.note` | स्रोत: goonj.org। जब तक पुष्टि न हो, यह हमारा साथी नहीं है। | Source: goonj.org. Not a partner unless confirmed. | was: स्रोत: goonj.org. जब तक पुष्टि न हो, यह हमारा साथी नहीं है। |
| `donate.never_holds` | ब्लैंकेट रन पैसा अपने पास नहीं रखता। पैसा सीधे संस्था के UPI में जाता है। | Blanket Run never holds money. Your payment goes straight to the NGO's own UPI. | was: Blanket Run पैसा नहीं रखता। पैसा सीधे संस्था के UPI में जाता है। |
| `donate.upi_pay` | UPI से भुगतान करें | Pay with UPI | was: UPI से भेजें |
| `donate.80g_yes` | 80G: हाँ। रसीद संस्था देती है। | 80G: yes. The NGO issues the receipt. | was: 80G: हाँ। रसीद संस्था देती है |
| `donate.goods_note` | सामान (कंबल, जैकेट) पर 80G लागू नहीं होता। रसीद पर लिखा होगा: यह 80G प्रमाणपत्र नहीं है। | Goods (blankets, jackets) are not eligible for 80G. The receipt will say: "This is not an 80G certificate." | was: सामान (कंबल, जैकेट) 80G के लायक नहीं है। रसीद पर लिखा होगा: यह 80G प्रमाणपत्र नहीं है। |
| `donate.darpan` | NGO दर्पण आईडी | NGO Darpan ID | was: NGO दर्पण ID |
| `donate.darpan_check` | आईडी खुद जाँचें: ngodarpan.gov.in | Check the ID yourself: ngodarpan.gov.in | was: ID हाथ से जाँचें: ngodarpan.gov.in |
| `donate.no_pan` | हम PAN या आधार कभी नहीं माँगते और न रखते हैं। | We never ask for or store PAN or Aadhaar. | was: हम PAN या आधार नहीं माँगते या रखते। |
| `onboard.title` | वॉलंटियर बनने से पहले | Before you volunteer | was: स्वयंसेवक बनने से पहले |
| `onboard.lead` | आपका डेटा कैसे रखा जाएगा, यह जानना आपका अधिकार है। | You have a right to know how your data is kept. | was: आपका डेटा कैसे रखा जाएगा, यह जानना आपका हक़ है। |
| `onboard.dpdp_1` | हम सिर्फ़ यह रखते हैं: आपका फ़ोन नंबर और आपके काम (किसने क्या, कहाँ पहुँचाया)। | We keep only your phone number and your runs (who carried what, and where). | was: हम सिर्फ़ यह रखते हैं: आपका फ़ोन नंबर और आपके रन (किसने क्या कहाँ पहुँचाया)। |
| `onboard.dpdp_2` | इसका इस्तेमाल सिर्फ़ काम तय करने और रात की गिनती के लिए होता है। इसे न बेचा जाता है, न किसी से साझा किया जाता है। | It is used only to plan runs and count the night. It is never sold or shared. | NS? was: इसका इस्तेमाल सिर्फ़ रन तय करने और रात की गिनती के लिए होता है। बेचा या बाँटा नहीं जाता। |
| `onboard.dpdp_3` | सड़क पर मदद पाने वालों के नाम, फ़ोन नंबर, फ़ोटो, आधार या कोई निजी पहचान हम नहीं रखते। सिर्फ़ गिनती। | We keep no names, phone numbers, photos, Aadhaar or other personal identity of the people you help on the street. Counts only. | was: सड़क पर मदद पाने वालों के नाम, फ़ोन, फ़ोटो, आधार या निजी पहचान हम नहीं रखते। सिर्फ़ गिनती। |
| `onboard.himmat_title` | महिला वॉलंटियर: Himmat Plus ऐप लगाएँ | Women volunteers: install Himmat Plus | was: महिला स्वयंसेवक: Himmat Plus ऐप लगाएँ |
| `onboard.women_q` | क्या आप महिला वॉलंटियर हैं? | Are you a woman volunteer? | was: क्या आप महिला स्वयंसेवक हैं? |
| `onboard.hypo_title` | ठंड से खतरे के निशान याद रखें | Remember the signs of cold danger | was: ठंड से खतरा: याद रखें |
| `onboard.hypo_body` | बहुत काँपना, बोली लड़खड़ाना, उलझन, बहुत गहरी नींद। इनमें से कुछ भी दिखे तो 112 (इमरजेंसी) या 102 (दिल्ली एम्बुलेंस सेवा) पर फ़ोन करें। गीले कपड़े बदलें, सिर ढकें। शराब न दें। | Heavy shivering, slurred speech, confusion, deep sleepiness. If you see any of these, call 112 (emergency) or 102 (Delhi ambulance service). Change wet clothes, cover the head. No alcohol. | was: बहुत काँपना, बोली लड़खड़ाना, उलझन, बहुत नींद। इनमें से कुछ भी दिखे तो 112 या 102 लगाएँ। गीले कपड़े बदलें, सिर ढकें। शराब न दें। |
| `onboard.skip_ok` | आप इसे बाद में भी पढ़ सकते हैं: मदद → वॉलंटियर सूचना | You can read this again later: Help → Volunteer notice | was: आप बाद में भी पढ़ सकते हैं: मदद → स्वयंसेवक सूचना |
| `help.volunteer_notice` | वॉलंटियर सूचना और डेटा | Volunteer notice and data | was: स्वयंसेवक सूचना और डेटा |
| `donate.receipt_money` | रसीद संस्था खुद जारी करती है (80G तभी, जब संस्था के पास हो)। | Receipt: issued by the NGO itself (with 80G only if the NGO has it). | was: रसीद संस्था खुद जारी करती है (80G हो तो उसी में)। |
| `onboard.delete_done_local` | इस फ़ोन का डेटा मिटा दिया गया ✔ सर्वर से मिटाने का अनुरोध अभी जुड़ा नहीं है। वहाँ से भी हटवाना हो तो आयोजक से कहें। | This phone's data is deleted ✔ The request to delete it from the server is not connected yet. Ask the organiser if you need it removed there too. | was: इस फ़ोन का डेटा मिटा दिया ✔ सर्वर से मिटाने का अनुरोध अभी जुड़ा नहीं है। ज़रूरत हो तो आयोजक से कहें। |
| `onboard.bar` | वॉलंटियर सूचना | Volunteer notice | was: स्वयंसेवक सूचना |
| `board.tile_unmet` | अभी कितनी कमी है | Still short now | NS? was: अभी कितना बाकी |
| `board.tile_unmet_sub` | चीज़ें जो अभी पहुँचानी बाकी हैं | Items not yet delivered | NS? was: अभी पहुँचना बाकी |
| `board.tile_clusters` | रात 11:00 बजे से पहले ओढ़ाई गई जगहें | Street spots covered before 11:00 PM | NS? was: 11 बजे से पहले ओढ़ाई जगहें |
| `board.tile_clusters_sub` | सड़क की वे जगहें जहाँ सामान पहुँचा | Street spots reached | NS? was: सड़क की जगहें जहाँ पहुँचे |
| `board.tile_holds` | समय खत्म होने वाले काम | Claims about to expire | NS? was: होल्ड खत्म होने वाले हैं |
| `board.tile_holds_sub` | 10 मिनट से कम बचे हैं | Under 10 minutes left | was: 10 मिनट से कम बाकी |
| `board.as_of` | {time} का आँकड़ा | As of {time} | NS? was: {time} तक का |
| `board.strip_9` | रात 9:00 बजे | 9:00 PM | was: रात 9 बजे |
| `board.strip_11` | रात 11:00 बजे | 11:00 PM | was: रात 11 बजे |
| `board.strip_missing` | दर्ज नहीं हुआ: उस समय बोर्ड खुला नहीं था। | Not recorded: the board was not open then. | was: दर्ज नहीं: उस समय बोर्ड खुला नहीं था |
| `board.gap_note` | स्टॉक और सड़क की जगहें उस ज़िले में गिनी जाती हैं जहाँ सबसे पास का रैन बसेरा है। यह तालिका सिर्फ़ कोऑर्डिनेटर को दिखती है। | Stock and street spots are counted in the district of the nearest shelter. Only the coordinator sees this table. | was: स्टॉक और सड़क के क्लस्टर उस ज़िले में गिने गए हैं जिसके सबसे पास का रैन बसेरा है। यह तालिका सिर्फ़ कोऑर्डिनेटर देखते हैं। |
| `board.dq_title` | आँकड़ों की गुणवत्ता | Data quality | was: आँकड़ों की हालत |
| `board.dq_official` | सरकारी आँकड़े (DUSIB): {total} में से {reporting} रैन बसेरों ने रिपोर्ट किया, {time} तक। | Official data (DUSIB): {reporting} of {total} shelters reported, as of {time}. | NS? was: सरकारी आँकड़े: DUSIB, {total} में से {reporting} ने रिपोर्ट किया, {time} तक |
| `board.dq_official_unknown` | सरकारी आँकड़े (DUSIB): कितने रैन बसेरों ने रिपोर्ट किया, यह पता नहीं। {time} तक। | Official data (DUSIB): the number of shelters that reported is unknown, as of {time}. | NS? was: सरकारी आँकड़े: DUSIB, कितनों ने रिपोर्ट किया पता नहीं, {time} तक |
| `board.dq_blank` | सरकारी रिपोर्ट में खाली जगह का मतलब 'पता नहीं' है, शून्य नहीं। | A blank in the official report means unknown, never zero. | was: सरकारी रिपोर्ट में खाली जगह का मतलब है 'पता नहीं', शून्य नहीं। |
| `board.dq_missing.one` | 1 रैन बसेरे का आँकड़ा नहीं आया | 1 shelter sent no figure |  |
| `board.dq_refusals` | आज रात रैन बसेरे ने कितनी बार आईडी माँगी (वॉलंटियर की गिनती): {n} | Times a shelter asked for ID tonight, counted by volunteers: {n} | NS? was: आज रात कितनी बार रैन बसेरे ने आईडी माँगी (वॉलंटियर के टैप): {n} |
| `cluster.hospital_hint` | यहाँ मरीज़ों के परिवार बाहर सोते हैं। लोग ज़्यादा हैं और वार्ड के पास जगह नहीं। पहले दरी और कंबल ले जाएँ। | Patients' families sleep outside here. There are many people and no space near the ward. Bring ground sheets and blankets first. | was: यहाँ मरीज़ों के परिवार बाहर सोते हैं। लोग ज़्यादा, वार्ड के पास जगह नहीं: पहले ज़मीन की चादर और कंबल। |
| `sighting.title` | यहाँ जो दिखे, वह बताएँ | Report what you see here | was: यहाँ जो दिखे वह बताएँ |
| `sighting.sent` | दर्ज हुआ। सिर्फ़ रिपोर्ट की किस्म और समय रखा जाता है। कोई नाम नहीं। | Noted. Only the type of report and the time are saved. No names. | was: दर्ज हुआ। सिर्फ़ किस्म और समय। कोई नाम नहीं। |
| `sighting.vol_moved` | {time} बताया गया: लोग चले गए | Reported at {time}: people moved away | NS? was: {time} पर बताया गया: लोग चले गए |
| `sighting.vol_cleared` | {time} बताया गया: जगह खाली है | Reported at {time}: spot is empty | NS? was: {time} पर बताया गया: जगह खाली |
| `sighting.coord_moved` | लोग चले गए | People moved | was: जगह बदली |
| `run.flag_woman` | यहाँ महिला वॉलंटियर की माँग है | A woman volunteer was requested | was: महिला वॉलंटियर माँगी गई है |
| `cards.id_how` | अगर केयरटेकर आईडी माँगें, तो विनम्रता से यह बात कहें और यह कार्ड दिखाएँ। बहस न करें। | If the caretaker asks for ID, say it kindly and show this card. Do not argue. | was: अगर केयरटेकर आईडी माँगें, तो प्यार से कहें और यह कार्ड दिखाएँ। बहस न करें। |
| `cards.id_logged_offline` | फ़ोन में सेव हो गया। नेट आने पर भेज देंगे। | Saved on this phone. It will be sent when the network is back. | was: फ़ोन में सेव। नेट आने पर भेज देंगे। |
| `cards.food_title` | रात 9:30 बजे के बाद का खाना | Food after 9:30 PM | was: रात 9:30 के बाद खाना |
| `cards.food_body` | सरकारी खाना (अटल कैंटीन) शाम 6:30 बजे से रात 9:30 बजे तक मिलता है, उसके बाद सुबह तक कुछ नहीं। रात में गरम चाय या खाना सबसे काम की चीज़ है। | Government food (Atal Canteen) is served from 6:30 PM to 9:30 PM, then nothing until morning. Hot tea or food at night is the most useful thing you can bring. | NS? was: सरकारी खाना (अटल कैंटीन) शाम 6:30 से रात 9:30 तक मिलता है, उसके बाद सुबह तक कुछ नहीं। रात में गरम चाय या खाना सबसे काम की मदद है। |
| `cards.food_src` | समय अखबारों की रिपोर्ट के आधार पर है। जाने से पहले पूछ लें। | Hours are as reported in the press. Check before you plan. | was: समय अख़बारों की रिपोर्ट के हिसाब से है: जाने से पहले पूछ लें। |
| `cards.tb_title` | 2 हफ़्ते या उससे ज़्यादा की खाँसी | Cough for 2 weeks or more | was: 2 हफ़्ते से ज़्यादा की खाँसी |
| `help.routes_title` | किसी की मदद के और रास्ते | More ways to get someone help | was: मदद के और रास्ते |
| `help.route_unwell` | बीमार हैं, उलझन में हैं या अपनी देखभाल नहीं कर पा रहे | Unwell, confused or cannot look after themselves | NS? was: बीमार, उलझे हुए या अपनी देखभाल नहीं कर पा रहे |
| `help.route_unwell_do` | 14461 पर DUSIB से रेस्क्यू टीम या समाज कल्याण विभाग भेजने को कहें। जान का खतरा हो तो 112 (इमरजेंसी) पर फ़ोन करें। | Ask DUSIB on 14461 to send the rescue team or Social Welfare. If someone is in danger, call 112 (emergency). | was: 14461 पर DUSIB से रेस्क्यू टीम या समाज कल्याण विभाग भेजने को कहें। इमरजेंसी हो तो 112 पर फ़ोन करें। |
| `help.vans_note` | 13 वैन क्लस्टर 3 से 16 को कवर करती हैं। सूची स्कैन की हुई PDF थी और उसके नंबर जाँचे नहीं गए हैं, इसलिए कोई नंबर नहीं दिखाया गया है। | The 2026-27 list has 13 rescue vans covering clusters 3 to 16. The list was a scanned PDF and its numbers have not been checked, so none are shown. | NS? was: 13 वैन, क्लस्टर 3 से 16 के लिए एक-एक। सूची स्कैन की हुई PDF थी और नंबर जाँचे नहीं गए हैं, इसलिए कोई नंबर नहीं दिखाया। |
| `report.back` | बोर्ड पर वापस जाएँ | Back to board | was: बोर्ड पर वापस |
| `report.units_short` | अभी कितनी कमी है | Items still short | was: अभी कितना बाकी |
| `report.on_the_way` | रास्ते में काम | Runs on the way | was: रास्ते में |
| `report.stock_units` | स्टॉक में चीज़ें | Items in stock | was: स्टॉक में |
| `report.made` | बनाई गई: {time} | Made at {time} | was: {time} पर बनी |
| `report.no_data` | बोर्ड का डेटा अभी नहीं आया। | No board data yet. | was: बोर्ड का डेटा अभी नहीं आया |
| `board.in_progress.one` | 1 अभी चल रही है | 1 still in progress |  |
| `board.strip_caption` | हर समय पर कितनी चीज़ें कम पड़ रही थीं | Items still short at each time | NS? was: हर समय पर कितना सामान बाकी था |
| `run.hold_countdown` | आपके लिए रोका गया: {n} मिनट | Held for you: {n} min | NS? |
| `gen.refresh` | ताज़ा करें | Refresh |  |
| `run.notes` | ध्यान दें | Notes |  |
| `run.progress` | प्रगति | Progress |  |
| `replay.clock` | घड़ी | Clock |  |
| `replay.time` | समय | Time |  |
| `board.updated` | अपडेट: {time} | Updated {time} |  |
| `board.volunteer_demo` | डेमो वॉलंटियर | Demo volunteer |  |
| `board.cov_none` | आज रात अभी तक नहीं ओढ़ाया गया। | Not covered yet tonight. |  |
| `demo.tag` | डेमो | Demo |  |
| `cluster.about_people` | यहाँ लगभग {n} लोग सोते हैं | About {n} people sleep here | NS? |
| `token.unknown_next` | केयरटेकर से नया कार्ड माँगें, या 14461 पर फ़ोन करें। | Ask the caretaker for a new card, or call 14461. | NS? |
| `token.unknown_call` | 14461 पर फ़ोन करें | Call 14461 |  |
| `intake: item_ground_sheet` | दरी | Ground sheets | was: दरी/चटाई |
| `intake: item_jacket_adult` | बड़ों की जैकेट | Adult jackets | was: जैकेट/स्वेटर (बड़े) |
| `intake: item_jacket_child` | बच्चों की जैकेट | Children's jackets | was: जैकेट/स्वेटर (बच्चे) |
| `intake: item_shawl` | शॉल या चादर | Shawls or chadars | was: शॉल/चादर |
| `intake: ask_ground_sheet` | कितनी दरी चाहिए? | How many ground sheets do you need? | was: कितनी दरी/चटाई चाहिए? |
| `intake: ask_jacket_adult` | बड़ों के लिए कितनी जैकेट चाहिए? | How many adult jackets do you need? | was: बड़ों के लिए कितनी जैकेट/स्वेटर चाहिए? |
| `intake: ask_jacket_child` | बच्चों के लिए कितनी जैकेट चाहिए? | How many children's jackets do you need? | was: बच्चों के लिए कितनी जैकेट/स्वेटर चाहिए? |
| `intake: ask_hint` | संख्या के साथ चीज़ का नाम भी लिखें, जैसे: 50 थाली खाना या 30 कंबल। | Send the number, for example: 30 blankets. | was: संख्या लिखकर भेजें, जैसे: 30 कंबल |
| `intake: card_people` | आज रात लोगों की संख्या | People tonight | was: आज रात लोग |
| `intake: flag_womenChildren` | महिलाएँ और बच्चे | Women and children | was: महिलाएँ/बच्चे |
| `intake: saved` | ✅ दर्ज हो गया। वॉलंटियर अब इसे देख सकते हैं। | ✅ Recorded. Volunteers can see it now. | NS? was: ✅ दर्ज हो गया। स्वयंसेवकों को दिख रहा है। |
| `intake: linked` | ✅ आपका रैन बसेरा जुड़ गया। अब ज़रूरत लिखें या बोलकर भेजें, जैसे: "30 कंबल, 10 दरी"। | ✅ Your shelter (rain basera) is linked. Now type or say your need, for example: "30 blankets, 10 ground sheets". | was: ✅ आपका शेल्टर जुड़ गया। अब ज़रूरत लिखें या बोलकर भेजें, जैसे: "30 कंबल, 10 दरी"। |
| `intake: bad_token` | यह कोड नहीं मिला। रैन बसेरे पर लगे QR कोड को फिर से स्कैन करें। | We could not find this code. Please scan the QR code at the shelter again. | was: यह कोड नहीं मिला। शेल्टर पर लगे QR को फिर से स्कैन करें। |
| `intake: not_linked` | पहले अपने रैन बसेरे का QR कोड स्कैन करें, या /start <कोड> भेजें। | First scan your shelter's QR code, or send /start <code>. | was: पहले अपने शेल्टर का QR स्कैन करें, या /start <कोड> भेजें। |
| `intake: heard` | आपका संदेश मिल गया। समझ रहे हैं… | Got your message. Working on it… | was: आपका संदेश मिल गया, समझ रहे हैं… |
| `intake: voice_empty` | आवाज़ समझ नहीं आई। कृपया लिखकर भेजें, जैसे: 30 कंबल। | We could not understand the voice note. Please type it, for example: 30 blankets. | was: आवाज़ समझ नहीं आई। कृपया लिखकर भेजें, जैसे: 30 कंबल |
| `intake: help` | ज़रूरत लिखें या बोलें: "30 कंबल, 10 दरी, 20 मोज़े"। गरम चाय, खाना, बिस्कुट, मास्क, सैनिटरी पैड और साबुन भी माँग सकते हैं। महिलाएँ और बच्चे, बुज़ुर्ग या बारिश हो तो वह भी लिखें। | Type or say what you need: "30 blankets, 10 ground sheets, 20 socks". You can also ask for hot tea, food, biscuits, masks, sanitary pads and soap. If women and children, elderly people or rain apply, mention that too. | NS? was: ज़रूरत लिखें या बोलें: "30 कंबल, 10 दरी, 20 मोज़े"। गरम चाय, खाना, बिस्कुट, मास्क, सैनिटरी पैड और साबुन भी माँग सकते हैं। महिलाएँ/बच्चे, बुज़ुर्ग या बारिश हो तो वह भी लिखें। |
| `intake: emergency` | किसी की हालत ठंड से बिगड़ रही हो तो तुरंत 112 (इमरजेंसी) पर फ़ोन करें। | If someone is getting worse from the cold, call 112 (emergency) now. | NS? was: किसी की हालत ठंड से बिगड़ रही हो तो तुरंत 112 पर कॉल करें। |
| `intake: helpline` | ज़रूरत हो तो 14461 पर फ़ोन करें। | If you need help, call 14461. | was: ज़रूरत हो तो 14461 पर कॉल करें |
| `intake: rate_limited` | बहुत ज़्यादा संदेश हो गए। एक घंटे बाद फिर भेजें, या 14461 पर फ़ोन करें। | Too many messages. Please try again in an hour, or call 14461. | was: बहुत ज़्यादा संदेश हो गए। एक घंटे बाद फिर भेजें, या 14461 पर कॉल करें। |
| `intake: too_many_tries` | बहुत बार गलत कोड डाला गया। एक घंटे बाद फिर कोशिश करें, या रैन बसेरे का QR कोड स्कैन करें। | Too many wrong codes. Try again in an hour, or scan the QR code at the shelter. | was: बहुत बार गलत कोड डाला गया। एक घंटे बाद फिर कोशिश करें, या शेल्टर का QR स्कैन करें। |
| `ui.no_match` | कोई रैन बसेरा नहीं मिला | No shelter (rain basera) found | English changed only |
| `home.step3` | रैन बसेरे की माँग भेजें | Send a request from a shelter (rain basera) | English changed only |
| `home.demo_note` | डेमो डेटा: रैन बसेरे असली DUSIB रिकॉर्ड हैं। माँग, स्टॉक और सड़क की जगहें नकली हैं। | Demo data: the shelters (rain basera) are real DUSIB records. Needs, stock and street spots are simulated. | was: "क्लस्टर नकली हैं" and a semicolon. NS? |
| `help.nearby_body` | सबसे पास का अस्पताल, पुलिस थाना और रैन बसेरा यहाँ दिखेगा। तब तक ऊपर के नंबरों पर फ़ोन करें। | The nearest hospital, police station and shelter (rain basera) will be listed here. Until then, call the numbers above. | English changed only |
| `ui.token_next` | केयरटेकर से नया कार्ड माँगें, या 14461 पर फ़ोन करें। | Ask the caretaker for a new card, or call 14461. | now names the number (was "the shelter helpline") |
| `ui.shelters_count` | {n} रैन बसेरे | {n} shelters | English was "{n} rain baseras" |
| `ui.shelters_count.one` | 1 रैन बसेरा | 1 shelter | new |

## Item and group names (core/src/items.ts)

| Key | Hindi | English | Note |
|---|---|---|---|
| `item.shawl` | शॉल या चादर | Shawl or chadar | was: शॉल-चादर. "या" says it is one or the other, like the English. |
| `item.jacket_child` | बच्चों की जैकेट | Child's jacket | Hindi unchanged. English was "Child jacket". |
| `group.food` | खाना-पीना | Food and drink | was: खाना और चाय (biscuits are not tea). NS? |
| `group.children` | बच्चों के लिए | For children | was: बच्चे (a bare noun above two items). English was "Children". NS? |

The other 15 item names and the "Warmth / गर्माहट" and "Hygiene and health / सफ़ाई और सेहत" group names were reviewed and left as they are.


## Redesign pages (added 20 Dec 2026): strings that still need a native Hindi reader

The redesign ("Raat Patti", `docs/DESIGN-V3.md`) added new Hindi text for the Dashboard, Needs, Runs, Stock, Map, Districts and shelters, Directory, Reports and Help pages. **None of it has been read by a native Hindi speaker.** This section does not copy all of it (about 900 keys). It lists what needs a reader, in priority order, and points at the files to open. Every file has a matching `.en.json`, so a reviewer can read both side by side.

### Where the strings are

| Page | Hindi file (`web/src/i18n/`) | Keys |
|---|---|---|
| Navigation, language switch, Night Strip | `shell.hi.json` | 35 |
| Dashboard | `dashboard.hi.json` | 151 |
| Needs | `needs.hi.json` | 106 |
| Runs | `runs.hi.json` (plus `volunteer2.hi.json` for the take, picked up and hand back buttons) | 47 (43) |
| Stock | `stock.hi.json` | 49 |
| Map | `map.hi.json` | 79 |
| Districts and shelters | `districts.hi.json` | 176 |
| Directory (texts; entry names are in `data/directory.json`) | `directory.hi.json` | 149 |
| Reports and print | `reports.hi.json` | 54 |
| Help (scripts, cards, SOS) | `help.hi.json` | 149 |
| District names and hotspot names | `data/districts.json` (`nameHi`) | see below |

### 1. Phone scripts (highest priority: a person reads these aloud to a dispatcher)

`help.hi.json`, eight `help.sit.*.say` keys (not responding, hypothermia, child alone, woman in danger, brazier smoke, elderly person, very distressed, needs a bed), and the matching `help.sit.*.do` "until help comes" lines. `{where}` is filled with the landmark the person typed. Examples:

| Key | Hindi | English |
|---|---|---|
| `help.sit.not_responding.say` (help.hi.json) | मैं {where} पर हूँ। यहाँ एक व्यक्ति बेहोश है और आवाज़ देने पर जवाब नहीं दे रहा। एम्बुलेंस भेजें। | I am at {where}. A person is unconscious and does not answer when I call. Please send an ambulance. |
| `help.sit.hypothermia.say` (help.hi.json) | मैं {where} पर हूँ। एक व्यक्ति पर ठंड का बहुत बुरा असर हुआ है: बहुत काँपना, बोली लड़खड़ाना, बहुत नींद। एम्बुलेंस चाहिए। | I am at {where}. A person is badly affected by the cold: shivering, slurred speech, very sleepy. We need an ambulance. |
| `help.sit.child_alone.say` (help.hi.json) | मैं {where} पर हूँ। यहाँ रात में एक बच्चा अकेला है। चाइल्डलाइन की मदद चाहिए। | I am at {where}. A child is alone here at night. We need Childline help. |
| `help.sit.needs_bed.say` (help.hi.json) | मैं {where} पर हूँ। यहाँ लोग खुले में सो रहे हैं। रैन बसेरा या रेस्क्यू वैन चाहिए। | I am at {where}. People are sleeping in the open here. We need a night shelter or the rescue van. |

Please check: is "बेहोश" the right word for "unconscious", is "चाइल्डलाइन" how a caller would say it, and does each line sound natural when spoken on a phone.

### 2. District names (13 revenue districts and DUSIB's labels)

`data/districts.json`. The file marks each Hindi name `nameHiVerified`. Only "नई दिल्ली" is marked true; the other 12 are translations. The DUSIB labels (`legacy`) have Hindi too, plus "Unknown / अज्ञात".

| English | Hindi | Marked confirmed |
|---|---|---|
| Outer North Delhi | बाहरी उत्तरी दिल्ली | no |
| Old Delhi | पुरानी दिल्ली | no |
| Central North Delhi | मध्य-उत्तर दिल्ली | no |
| North West Delhi | उत्तर-पश्चिमी दिल्ली | no |
| West Delhi | पश्चिमी दिल्ली | no |
| South West Delhi | दक्षिण-पश्चिमी दिल्ली | no |
| Central Delhi | मध्य दिल्ली | no |
| New Delhi | नई दिल्ली | yes |
| North Delhi | उत्तरी दिल्ली | no |
| North East Delhi | उत्तर-पूर्वी दिल्ली | no |
| East Delhi | पूर्वी दिल्ली | no |
| South East Delhi | दक्षिण-पूर्वी दिल्ली | no |
| South Delhi | दक्षिणी दिल्ली | no |

DUSIB labels: Central / मध्य दिल्ली, East / पूर्वी दिल्ली, New Delhi / नई दिल्ली, North / उत्तरी दिल्ली, North East / उत्तर-पूर्वी दिल्ली, North West / उत्तर-पश्चिमी दिल्ली, Shahdara / शाहदरा, South / दक्षिणी दिल्ली, South East / दक्षिण-पूर्वी दिल्ली, South West / दक्षिण-पश्चिमी दिल्ली, West / पश्चिमी दिल्ली, Unknown / अज्ञात.

Check especially "मध्य-उत्तर दिल्ली" (Central North), "बाहरी उत्तरी दिल्ली" (Outer North) and "शाहदरा" (Shahdara, reported to be dissolved), and the note `d.note13` that explains why two district lists appear on one page.

### 3. Hotspot names ("where people sleep rough")

`data/districts.json`, `districts[].hotspots[].nameHi`: 48 entries across the 13 districts, 44 with a Hindi name (the 4 blurred ones deliberately carry no name). Several end with "(ज़िला जाँचें)" ("verify the district"). These are place names from NGO and OpenStreetMap sources, so spelling of Hindi place names (for example "फ़तेहपुरी", "आज़ादपुर", "मॉनेस्ट्री मार्केट") should be checked against how Delhi people write them. The "who is most at risk" lines (`vuln.*` in `districts.hi.json`) are also sensitive wording: please read them for tone.

### 4. Runs, Stock, Needs, Map, Directory: wording to check

| Key | Hindi | English |
|---|---|---|
| `nav.runs` (shell.hi.json) | काम | Runs |
| `nav.directory` (shell.hi.json) | हेल्पलाइन | Directory |
| `nav.tonight` (shell.hi.json) | आज रात की ज़रूरत | Tonight's need |
| `lang.both_label` (shell.hi.json) | दोनों भाषाएँ दिखाएँ | Show both languages |
| `rn.why_shelter` (runs.hi.json) | {place} में {item} की कमी है। {point} से उठाएँ। | {place} is short of {item}. Collect at {point}. |
| `rn.handback_hint` (runs.hi.json) | वापस करना सिर्फ़ इसी फ़ोन पर होता है। होल्ड अपने आप खत्म हो जाता है। | Handing back works on this phone only. The hold ends by itself. |
| `rn.released_more` (runs.hi.json) | यह सिर्फ़ इस फ़ोन को पता है। समन्वयक को खबर नहीं जाती, और होल्ड अपने आप खत्म हो जाता है। | Only this phone knows. The coordinator is not told, and the hold ends by itself. |
| `rn.c_note` (runs.hi.json) | जिनका होल्ड सबसे पहले खत्म होगा वे ऊपर हैं। होल्ड अपने आप खत्म होता है; ऐप में रद्द करने का बटन नहीं है। | Holds that end soonest come first. A hold ends by itself; the app has no cancel. |
| `rn.c_why_held` (runs.hi.json) | {point} पर होल्ड है, {place} के लिए। अभी उठाया नहीं गया। | Held at {point} for {place}. Not picked up yet. |
| `sk.cover_h` (stock.hi.json) | कितनी रातें चलेगा, सबसे कम पहले | Nights of cover, lowest first |
| `sk.cover_note` (stock.hi.json) | स्टॉक को आज रात की खुली माँगों से भाग देकर निकाला गया है। मान लिया गया है कि हर रात इतनी ही माँग होगी। | Stock divided by what open requests ask for tonight. It assumes every night asks as much as tonight. |
| `sk.tag_short` (stock.hi.json) | कम पड़ेगा | Short |
| `sk.tag_low` (stock.hi.json) | कम है | Low |
| `sk.confirm_zero` (stock.hi.json) | हर गिनती शून्य है। सहेजने पर यह केंद्र खाली दिखेगा। | Every count is zero. Saving will show this point as empty. |
| `n.f_review` (needs.hi.json) | जाँच ज़रूरी | Needs review |
| `n.why_review` (needs.hi.json) | गिनती ज़्यादा लगती है, पहले जाँचें | counts look too high, check first |
| `n.district_note` (needs.hi.json) | सड़क का ठिकाना सबसे पास के रैन बसेरे के ज़िले में गिना जाता है। | A street spot is counted in the district of the nearest shelter. |
| `m.leg_shelter` (map.hi.json) | रैन बसेरा: गोल। जितना बड़ा और गरम रंग का गोला, उतना ज़्यादा सामान कम। | Shelter: round. A bigger, warmer round means more items missing. |
| `m.leg_area` (map.hi.json) | महिलाओं और बच्चों का ठिकाना: चौड़ा धुंधला इलाक़ा, कभी एक बिंदु नहीं। | Women and children spot: a wide blurred area, never a pin. |
| `d.row_why` (districts.hi.json) | {n} आश्रय, काग़ज़ पर {beds} बिस्तर | {n} shelters, {beds} beds on paper |
| `d.new13_foot` (districts.hi.json) | {n} आश्रयों की जगह प्रकाशित नहीं है, इसलिए वे इस सूची में नहीं हैं। उनकी जगह का अंदाज़ा नहीं लगाया जाता। | {n} shelters have no published location, so they are not in this view. They are never guessed. |
| `status.few_reports` (districts.hi.json) | कम रिपोर्ट | Few reports |
| `press.none` (districts.hi.json) | रिपोर्ट नहीं आई | Not reported |
| `status.secondary` (directory.hi.json) | अन्य स्रोत | Other source |
| `tag.conflict` (directory.hi.json) | स्रोत आपस में अलग | Sources disagree |
| `hidden_why.conflict` (directory.hi.json) | इसके लिए स्रोत अलग-अलग नंबर देते हैं। हम वह दिखाते हैं जो आधिकारिक साइट पर है, यह छिपा रखा है। | Sources give different numbers for this. We show the one the official site lists and keep this one hidden. |
| `call.via` (directory.hi.json) | कंट्रोल रूम के ज़रिए | through the control room |
| `foot` (directory.hi.json) | हर प्रविष्टि {date} को उसके स्रोत से मिलाई गई। नंबर बदल सकते हैं: कॉल न लगे तो 112 लगाएँ। | Every entry was checked against its source on {date}. Numbers can change: if a call does not connect, dial 112. |
| `dash.att_report_why` (dashboard.hi.json) | रिपोर्ट नहीं आई का मतलब खाली नहीं है। मानने से पहले फ़ोन करें। | Not reported is not empty. Call before you assume. |
| `dash.att_silent_why` (dashboard.hi.json) | सबसे पुराना: {name}। चुप्पी का मतलब ज़रूरत नहीं, ऐसा नहीं है। | Oldest: {name}. Silence does not mean no need. |
| `rp.why_slip` (reports.hi.json) | रैन बसेरे के दरवाज़े पर हाथ से भरें। स्वयंसेवक और केयरटेकर दोनों दस्तख़त करें। | Fill in by hand at the shelter door. Volunteer and caretaker both sign. |

Points for the reviewer, found while writing this section (not yet fixed):

- **Term drift.** The style rules above fix रैन बसेरा (shelter), वॉलंटियर (volunteer) and कलेक्शन पॉइंट (collection point). The new files also use "आश्रय" for shelter (`d.lead`, `d.row_why`), "स्वयंसेवक" for volunteer (`rp.why_slip`), "समन्वयक" for coordinator (`rn.released_more`; the older files use कोऑर्डिनेटर), and "केंद्र" or "संग्रह केंद्र" for collection point (`sk.confirm_zero`, `m.sub`). Please pick one word for each and say which.
- **Nuqta.** The style rules say no nuqta on ख, ग, क. The new files mix "नक्शा" (`nav.map`) with "नक़्शे" (`d.new13_sub`) and "इलाका/इलाक़ा".
- **"Runs" is "काम"** in the navigation, as in the older screens ("दौड़" is avoided on purpose, see `docs/A11Y-AUDIT.md`, finding 17).
- **"होल्ड"** (the 45-minute hold) is used in the Runs strings. Is there a plainer word?
- **"Hand back" and "I can't make it"** are in `volunteer2.hi.json` (`v2.cant_make`, `v2.release_confirm`). The new `rn.released_more` says in Hindi that only this phone knows and that the hold ends by itself: please check it is clear that nothing is cancelled for the coordinator.
- **Directory labels** "पुष्ट / अन्य स्रोत / अपुष्ट" (verified, other source, unverified): will a non-expert understand "अन्य स्रोत"?
- **Nights of cover** ("कितनी रातें चलेगा") in Stock is a new idea; please check that the sentence in `sk.cover_note` reads as arithmetic, not a promise.
