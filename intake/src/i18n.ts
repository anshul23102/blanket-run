// Every user-facing string of the Telegram/voice intake. Hindi first, English second.
import { ITEM_TYPES, type Counts, type ItemType, type Need } from '@br/core';

export type Lang = 'hi' | 'en';
export const HELPLINE_HI = 'ज़रूरत हो तो 14461 पर फ़ोन करें।';
export const HELPLINE_EN = 'If you need help, call 14461.';

/** Order of lines on the confirm card: the catalogue order, the original six first. */
export const ITEM_ORDER: readonly ItemType[] = ITEM_TYPES;

export const t = {
  hi: {
    item_blanket: 'कंबल', item_ground_sheet: 'दरी', item_jacket_adult: 'बड़ों की जैकेट', item_jacket_child: 'बच्चों की जैकेट',
    item_socks: 'मोज़े (जोड़ी)', item_cap: 'टोपी',
    item_shawl: 'शॉल या चादर', item_gloves: 'दस्ताने (जोड़ी)', item_sleeping_bag: 'स्लीपिंग बैग', item_sweater: 'स्वेटर',
    item_hot_tea: 'गरम चाय (कप)', item_hot_meal: 'गरम खाना (थाली)', item_biscuits: 'बिस्कुट (पैकेट)',
    item_mask: 'मास्क', item_sanitary_pads: 'सैनिटरी पैड (पैकेट)', item_soap: 'साबुन', item_child_blanket: 'बच्चों के कंबल',
    ask_blanket: 'कितने कंबल चाहिए?', ask_ground_sheet: 'कितनी दरी चाहिए?',
    ask_jacket_adult: 'बड़ों के लिए कितनी जैकेट चाहिए?', ask_jacket_child: 'बच्चों के लिए कितनी जैकेट चाहिए?',
    ask_socks: 'कितनी जोड़ी मोज़े चाहिए?', ask_cap: 'कितनी टोपियाँ चाहिए?',
    ask_shawl: 'कितने शॉल या चादर चाहिए?', ask_gloves: 'कितनी जोड़ी दस्ताने चाहिए?', ask_sleeping_bag: 'कितने स्लीपिंग बैग चाहिए?',
    ask_sweater: 'कितने स्वेटर चाहिए?', ask_hot_tea: 'गरम चाय के कितने कप चाहिए?', ask_hot_meal: 'गरम खाने की कितनी थाली चाहिए?',
    ask_biscuits: 'बिस्कुट के कितने पैकेट चाहिए?', ask_mask: 'कितने मास्क चाहिए?', ask_sanitary_pads: 'सैनिटरी पैड के कितने पैकेट चाहिए?',
    ask_soap: 'कितने साबुन चाहिए?', ask_child_blanket: 'बच्चों के लिए कितने कंबल चाहिए?',
    ask_hint: 'संख्या के साथ चीज़ का नाम भी लिखें, जैसे: 50 थाली खाना या 30 कंबल।',
    card_title: 'आपकी ज़रूरत:', card_people: 'आज रात लोगों की संख्या', card_question: 'सही है?',
    flag_womenChildren: 'महिलाएँ और बच्चे', flag_elderly: 'बुज़ुर्ग', flag_wetNight: 'गीली रात',
    btn_yes: '✅ हाँ', btn_edit: '✏️ बदलें',
    saved: '✅ दर्ज हो गया। वॉलंटियर अब इसे देख सकते हैं।',
    already_saved: 'यह ज़रूरत पहले ही दर्ज है।',
    edit: 'ठीक है, सही संख्या के साथ फिर से लिखें या बोलें।',
    linked: '✅ आपका रैन बसेरा जुड़ गया। अब ज़रूरत लिखें या बोलकर भेजें, जैसे: "30 कंबल, 10 दरी"।',
    bad_token: 'यह कोड नहीं मिला। रैन बसेरे पर लगे QR कोड को फिर से स्कैन करें।',
    not_linked: 'पहले अपने रैन बसेरे का QR कोड स्कैन करें, या /start <कोड> भेजें।',
    heard: 'आपका संदेश मिल गया। समझ रहे हैं…',
    voice_empty: 'आवाज़ समझ नहीं आई। कृपया लिखकर भेजें, जैसे: 30 कंबल।',
    error: 'कुछ गड़बड़ हुई। कृपया थोड़ी देर बाद फिर से भेजें।',
    help: 'ज़रूरत लिखें या बोलें: "30 कंबल, 10 दरी, 20 मोज़े"। गरम चाय, खाना, बिस्कुट, मास्क, सैनिटरी पैड और साबुन भी माँग सकते हैं। महिलाएँ और बच्चे, बुज़ुर्ग या बारिश हो तो वह भी लिखें।',
    emergency: 'किसी की हालत ठंड से बिगड़ रही हो तो तुरंत 112 (इमरजेंसी) पर फ़ोन करें।',
    helpline: HELPLINE_HI,
    speak_question: 'सही है तो हाँ दबाएँ।',
    rate_limited: 'बहुत ज़्यादा संदेश हो गए। एक घंटे बाद फिर भेजें, या 14461 पर फ़ोन करें।',
    too_many_tries: 'बहुत बार गलत कोड डाला गया। एक घंटे बाद फिर कोशिश करें, या रैन बसेरे का QR कोड स्कैन करें।',
    voice_too_long: 'आवाज़ संदेश 60 सेकंड से छोटा रखें, या लिखकर भेजें।',
    start_no_code: 'नमस्ते! यह रैन बसेरे की ज़रूरत भेजने का बॉट है।\nजुड़ने के लिए: 1) रैन बसेरे पर लगा QR कोड स्कैन करें। 2) Telegram खुले तो नीचे "START" दबाएँ। कोड न मिले तो अपने कोऑर्डिनेटर से पूछें।\nमदद के लिए /help भेजें।',
    unsupported: 'फ़ोटो, फ़ाइल या स्टिकर हम नहीं पढ़ सकते। कृपया ज़रूरत लिखकर या बोलकर भेजें, जैसे: 30 कंबल।',
    unsupported_unlinked: 'फ़ोटो या फ़ाइल हम नहीं पढ़ सकते। पहले रैन बसेरे का QR कोड स्कैन करें, फिर ज़रूरत लिखकर या बोलकर भेजें।',
    demo_title: '🧪 डेमो: बॉट ने यह समझा',
    demo_note: 'यह चैट अभी किसी रैन बसेरे से जुड़ी नहीं है, इसलिए कुछ भी दर्ज नहीं हुआ। असली ज़रूरत भेजने के लिए: 1) रैन बसेरे पर लगा QR कोड स्कैन करें, या कोड कार्ड पर लिखा कोड लें। 2) Telegram में "START" दबाएँ (या /start <कोड> भेजें)। 3) फिर वही संदेश दोबारा भेजें।',
    demo_ask_note: 'यह डेमो है: कुछ भी दर्ज नहीं हुआ। QR कोड स्कैन करके चैट जोड़ें, तब असली ज़रूरत भेजें।',
    steps: 'कैसे भेजें: 1) ज़रूरत लिखें या बोलें। 2) कार्ड देखकर "✅ हाँ" दबाएँ। 3) गलत हो तो "✏️ बदलें" दबाएँ।',
  },
  en: {
    item_blanket: 'Blankets', item_ground_sheet: 'Ground sheets', item_jacket_adult: 'Adult jackets', item_jacket_child: "Children's jackets",
    item_socks: 'Socks (pairs)', item_cap: 'Caps',
    item_shawl: 'Shawls or chadars', item_gloves: 'Gloves (pairs)', item_sleeping_bag: 'Sleeping bags', item_sweater: 'Sweaters',
    item_hot_tea: 'Hot tea (cups)', item_hot_meal: 'Hot meals (plates)', item_biscuits: 'Biscuits (packets)',
    item_mask: 'Masks', item_sanitary_pads: 'Sanitary pads (packets)', item_soap: 'Soap', item_child_blanket: "Children's blankets",
    ask_blanket: 'How many blankets do you need?', ask_ground_sheet: 'How many ground sheets do you need?',
    ask_jacket_adult: 'How many adult jackets do you need?', ask_jacket_child: "How many children's jackets do you need?",
    ask_socks: 'How many pairs of socks do you need?', ask_cap: 'How many caps do you need?',
    ask_shawl: 'How many shawls or chadars do you need?', ask_gloves: 'How many pairs of gloves do you need?',
    ask_sleeping_bag: 'How many sleeping bags do you need?', ask_sweater: 'How many sweaters do you need?',
    ask_hot_tea: 'How many cups of hot tea do you need?', ask_hot_meal: 'How many plates of hot food do you need?',
    ask_biscuits: 'How many packets of biscuits do you need?', ask_mask: 'How many masks do you need?',
    ask_sanitary_pads: 'How many packets of sanitary pads do you need?', ask_soap: 'How many bars of soap do you need?',
    ask_child_blanket: "How many children's blankets do you need?",
    ask_hint: 'Write the number together with the item, for example: 50 plates of food, or 30 blankets.',
    card_title: 'Your need:', card_people: 'People tonight', card_question: 'Is this right?',
    flag_womenChildren: 'Women and children', flag_elderly: 'Elderly', flag_wetNight: 'Wet night',
    btn_yes: '✅ Yes', btn_edit: '✏️ Change',
    saved: '✅ Recorded. Volunteers can see it now.',
    already_saved: 'This need is already recorded.',
    edit: 'OK, send it again with the right numbers.',
    linked: '✅ Your shelter (rain basera) is linked. Now type or say your need, for example: "30 blankets, 10 ground sheets".',
    bad_token: 'We could not find this code. Please scan the QR code at the shelter again.',
    not_linked: "First scan your shelter's QR code, or send /start <code>.",
    heard: 'Got your message. Working on it…',
    voice_empty: 'We could not understand the voice note. Please type it, for example: 30 blankets.',
    error: 'Something went wrong. Please send it again in a little while.',
    help: 'Type or say what you need: "30 blankets, 10 ground sheets, 20 socks". You can also ask for hot tea, food, biscuits, masks, sanitary pads and soap. If women and children, elderly people or rain apply, mention that too.',
    emergency: 'If someone is getting worse from the cold, call 112 (emergency) now.',
    helpline: HELPLINE_EN,
    speak_question: 'If this is right, press yes.',
    rate_limited: 'Too many messages. Please try again in an hour, or call 14461.',
    too_many_tries: 'Too many wrong codes. Try again in an hour, or scan the QR code at the shelter.',
    voice_too_long: 'Please keep voice notes under 60 seconds, or type it.',
    start_no_code: 'Hello! This bot sends your shelter\'s needs. To link: 1) scan the QR code at the shelter, 2) press START when Telegram opens. No code? Ask your coordinator.\nSend /help for help.',
    unsupported: 'We cannot read photos, files or stickers. Please type or say what you need, for example: 30 blankets.',
    unsupported_unlinked: 'We cannot read photos or files. First scan the shelter QR code, then type or say what you need.',
    demo_title: '🧪 Demo: what the bot understood',
    demo_note: 'This chat is not linked to a shelter, so NOTHING was saved. To send a real need: 1) scan the QR code at the shelter, or get the code from the token card. 2) Press START in Telegram (or send /start <code>). 3) Send the same message again.',
    demo_ask_note: 'This is a demo: nothing was saved. Scan the QR code to link this chat, then send a real need.',
    steps: 'How to send: 1) type or say your need. 2) check the card and press "✅ Yes". 3) if wrong, press "✏️ Change".',
  },
} as const;

export type Key = keyof typeof t.hi;

export function itemLabel(item: ItemType, lang: Lang): string { return t[lang][`item_${item}` as Key]; }
export function followUpFor(item: ItemType, lang: Lang): string { return t[lang][`ask_${item}` as Key]; }

export interface CardNeed { counts: Counts; flags: Need['flags']; peopleTonight: number | null }

export function confirmCard(need: CardNeed, lang: Lang): string {
  const L = t[lang];
  const lines: string[] = [L.card_title];
  for (const item of ITEM_ORDER) {
    const n = need.counts[item];
    if (n) lines.push(`• ${itemLabel(item, lang)}: ${n}`);
  }
  const flags = (['womenChildren', 'elderly', 'wetNight'] as const).filter((f) => need.flags[f]).map((f) => L[`flag_${f}`]);
  if (flags.length) lines.push(`⚠️ ${flags.join(' · ')}`);
  if (need.peopleTonight !== null) lines.push(`${L.card_people}: ${need.peopleTonight}`);
  lines.push(L.card_question);
  return lines.join('\n');
}

/** Short text for the Polly voice note: numbers and items only. */
export function spokenCard(need: CardNeed, lang: Lang): string {
  const parts = ITEM_ORDER.filter((i) => need.counts[i]).map((i) => `${need.counts[i]} ${itemLabel(i, lang).replace(/[()/]/g, ' ')}`);
  return `${parts.join(', ')}. ${t[lang].speak_question}`;
}

export function savedText(lang: Lang): string { return `${t[lang].saved}\n${t[lang].helpline}`; }

/** Hindi unless the message looks like plain English. */
export function detectLang(text: string): Lang {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hinglish = /^(kambal|kmbal|chahiye|chaiye|hai|hain|aur|ke|ki|liye|bhej|bhejo|log|bachche|topi|moze|moje|dari|chatai|aaj|raat|bhaiya|sir|ji|jaldi|bahut|thand|chai|garam|khana|sabun|chadar|dastane)$/;
  const english = /^(need|needs|blankets?|please|tonight|people|we|have|socks|caps|and|for|the|send|sheets?|tea|food|meals?|biscuits?|masks?|soap|gloves|shawls?|sweaters?|pads?)$/;
  const en = words.filter((w) => english.test(w)).length;
  const hi = words.filter((w) => hinglish.test(w)).length;
  return en > 0 && en > hi ? 'en' : 'hi';
}

/** Demo card for a chat that is not linked: what was understood, with an explicit "nothing saved" note. No question, no buttons. */
export function demoCard(need: CardNeed, lang: Lang): string {
  const body = confirmCard(need, lang).split('\n').slice(1, -1); // drop the title and the "is this right?" line
  const other: Lang = lang === 'hi' ? 'en' : 'hi';
  return [t[lang].demo_title, ...body, t[lang].demo_note, t[other].demo_note].join('\n');
}
