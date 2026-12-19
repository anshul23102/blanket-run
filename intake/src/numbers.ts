// Number reading for Hindi, Hinglish and English caretaker messages.
// The LLM may only report counts that this module can find in the text, so it must be
// generous about spellings but strict about words that only look like numbers:
//   - "do"/"दो" is 2 only before a noun ("do kambal"); otherwise it is the verb "give" ("bhej do").
//   - "saath" is 60 only before a noun; "ke saath" means "with".
// Each number is also tagged with the noun it belongs to (item / people / other), so a count
// of people ("40 log") can never stand in for a count of blankets.

import type { ItemType } from '@br/core';

export type MentionKind = 'item' | 'people' | 'other' | 'unknown';
export interface NumberMention { value: number; kind: MentionKind; start: number; end: number }

/** Romanised spellings of 1..100. Several spellings per number. */
const ROMAN: Record<number, string[]> = {
  1: ['ek', 'ik'], 2: ['do', 'doh'], 3: ['teen', 'tin', 'theen'], 4: ['chaar', 'char', 'chhar'],
  5: ['paanch', 'panch', 'paach', 'paanc', 'panj'], 6: ['chhah', 'chhe', 'chheh', 'chah', 'che', 'chhey'],
  7: ['saat', 'sat'], 8: ['aath', 'ath', 'aat'], 9: ['nau', 'nao'], 10: ['das', 'dus', 'dass'],
  11: ['gyarah', 'gyaarah', 'gyara', 'gyaara', 'gyrah'], 12: ['barah', 'baarah', 'baara'], 13: ['terah', 'tehrah'],
  14: ['chaudah', 'chaudha', 'chauda', 'chodah', 'choda', 'chouda', 'choudah'], 15: ['pandrah', 'pandra', 'pandhrah', 'pandara'],
  16: ['solah', 'sola', 'solha'], 17: ['satrah', 'satra', 'sattrah'], 18: ['atharah', 'athara', 'attharah', 'athaara', 'atharh'],
  19: ['unnees', 'unnis', 'unis', 'unees'], 20: ['bees', 'bis'], 21: ['ikkees', 'ikkis', 'ikis'],
  22: ['baees', 'bais', 'baais', 'baeis'], 23: ['teis', 'teyis', 'teees', 'teyees', 'teiis'], 24: ['chaubees', 'chaubis', 'chobis', 'choubees', 'chaubiss'],
  25: ['pachees', 'pachchees', 'pachis', 'pacchis', 'pachchis', 'pacchees'], 26: ['chhabbees', 'chhabbis', 'chabbis', 'chabbees'],
  27: ['sattaees', 'sattais', 'sataees', 'sattaeis'], 28: ['atthaees', 'atthais', 'athais', 'athaees', 'atthaeis'],
  29: ['untees', 'untis', 'unatis'], 30: ['tees', 'tis', 'thees'], 31: ['iktees', 'iktis', 'ikattis'], 32: ['battees', 'battis', 'batis'],
  33: ['taintees', 'taintis', 'tetis', 'taitis', 'tentis'], 34: ['chauntees', 'chauntis', 'chountis', 'chotis', 'chautis'],
  35: ['paintees', 'paintis', 'pentis', 'paitis'], 36: ['chhattees', 'chhattis', 'chattis', 'chatees'],
  37: ['saintees', 'saintis', 'sentis', 'saitis'], 38: ['adtees', 'adtis', 'artees', 'artis', 'adhtis'],
  39: ['untalees', 'untalis', 'unchalis'], 40: ['chalees', 'chalis', 'chaalis', 'chaalees'], 41: ['iktalees', 'iktalis'],
  42: ['bayalees', 'bayalis', 'byalis', 'bayaalis'], 43: ['taintalees', 'taintalis', 'tetalis', 'tentalis'],
  44: ['chavalees', 'chavalis', 'chawalis', 'chauvalis', 'chauwalis'], 45: ['paintalees', 'paintalis', 'pentalis'],
  46: ['chhiyalees', 'chhiyalis', 'chiyalis', 'chhyalis'], 47: ['saintalees', 'saintalis', 'sentalis'],
  48: ['adtalees', 'adtalis', 'artalis', 'artalees'], 49: ['unchaas', 'unchas', 'unchaasa'], 50: ['pachaas', 'pachas', 'pachaass'],
  51: ['ikyavan', 'ikyawan', 'ikyaavan'], 52: ['baavan', 'bavan', 'bawan', 'baawan'], 53: ['tirepan', 'tirpan', 'tirapan'],
  54: ['chauvan', 'chauwan', 'chowan', 'chauvvan'], 55: ['pachpan', 'pachapan'], 56: ['chhappan', 'chappan', 'chapan'],
  57: ['sattavan', 'sattawan', 'satavan'], 58: ['atthavan', 'athawan', 'athavan', 'atthawan'], 59: ['unsath', 'unsadh', 'unsaath'],
  60: ['saath', 'sath'], 61: ['iksath', 'iksaath'], 62: ['baasath', 'basath', 'baasadh'], 63: ['tirsath', 'tiresath'],
  64: ['chaunsath', 'chosath', 'chausath', 'chounsath'], 65: ['painsath', 'pensath', 'paisath'], 66: ['chhiyasath', 'chiyasath', 'chhiyaasath'],
  67: ['sadsath', 'sarsath', 'sadasath'], 68: ['adsath', 'arsath', 'adasath'], 69: ['unhattar', 'unahattar'], 70: ['sattar', 'sattr'],
  71: ['ikhattar', 'ikahattar'], 72: ['bahattar', 'behattar'], 73: ['tihattar', 'tehattar'], 74: ['chauhattar', 'chohattar'],
  75: ['pachhattar', 'pachattar', 'pachahattar'], 76: ['chhihattar', 'chihattar', 'chhiyahattar'], 77: ['satattar', 'sathattar', 'satahattar'],
  78: ['athattar', 'athahattar'], 79: ['unyasi', 'unasi', 'unnasi'], 80: ['assi', 'asi'], 81: ['ikyasi', 'ikyaasi'],
  82: ['bayasi', 'byasi'], 83: ['tirasi', 'tiraasi'], 84: ['chaurasi', 'chorasi'], 85: ['pachasi', 'pachaasi'], 86: ['chhiyasi', 'chiyasi'],
  87: ['sattasi', 'sataasi'], 88: ['atthasi', 'athasi', 'athaasi'], 89: ['navasi', 'nawasi', 'nevasi'], 90: ['nabbe', 'nabbey', 'nabe'],
  91: ['ikyanave', 'ikyanve', 'ikyaanave'], 92: ['baanave', 'banave', 'baanve', 'banve'], 93: ['tiranave', 'tiranve'],
  94: ['chauranave', 'chauranve', 'choranave'], 95: ['pachanave', 'pachanve', 'pachaanave'], 96: ['chhiyanave', 'chhiyanve', 'chiyanave'],
  97: ['sattanave', 'sattanve', 'sataanave'], 98: ['atthanave', 'atthanve', 'athanave'], 99: ['ninyanave', 'ninyanve', 'ninnyanave'],
  100: ['sau', 'sao'],
};

/** Devanagari spellings of 1..100 (after normalise: nukta removed, chandrabindu → anusvara). */
const DEVA: Record<number, string[]> = {
  1: ['एक'], 2: ['दो'], 3: ['तीन'], 4: ['चार'], 5: ['पांच', 'पाँच'], 6: ['छह', 'छः', 'छे', 'छ'], 7: ['सात'], 8: ['आठ'], 9: ['नौ'], 10: ['दस'],
  11: ['ग्यारह'], 12: ['बारह'], 13: ['तेरह'], 14: ['चौदह'], 15: ['पंद्रह', 'पन्द्रह'], 16: ['सोलह'], 17: ['सत्रह'], 18: ['अठारह', 'अट्ठारह'],
  19: ['उन्नीस', 'उनीस'], 20: ['बीस'], 21: ['इक्कीस'], 22: ['बाईस', 'बाइस'], 23: ['तेईस', 'तेइस'], 24: ['चौबीस'], 25: ['पच्चीस', 'पचीस'],
  26: ['छब्बीस'], 27: ['सत्ताईस', 'सत्ताइस'], 28: ['अट्ठाईस', 'अठाईस', 'अट्ठाइस'], 29: ['उनतीस', 'उन्तीस'], 30: ['तीस'], 31: ['इकतीस', 'इकत्तीस'],
  32: ['बत्तीस'], 33: ['तैंतीस', 'तेंतीस', 'तैतीस'], 34: ['चौंतीस', 'चौतीस'], 35: ['पैंतीस', 'पेंतीस'], 36: ['छत्तीस'], 37: ['सैंतीस', 'सेंतीस'],
  38: ['अड़तीस', 'अडतीस'], 39: ['उनतालीस', 'उन्तालीस'], 40: ['चालीस'], 41: ['इकतालीस'], 42: ['बयालीस', 'ब्यालीस'], 43: ['तैंतालीस', 'तेंतालीस'],
  44: ['चवालीस', 'चौवालीस', 'चौआलीस'], 45: ['पैंतालीस', 'पेंतालीस'], 46: ['छियालीस', 'छयालीस'], 47: ['सैंतालीस', 'सेंतालीस'],
  48: ['अड़तालीस', 'अडतालीस'], 49: ['उनचास', 'उन्चास'], 50: ['पचास'], 51: ['इक्यावन', 'इक्कावन'], 52: ['बावन'], 53: ['तिरेपन', 'तिरपन'],
  54: ['चौवन', 'चव्वन'], 55: ['पचपन'], 56: ['छप्पन'], 57: ['सत्तावन'], 58: ['अट्ठावन', 'अठावन'], 59: ['उनसठ'], 60: ['साठ'], 61: ['इकसठ'],
  62: ['बासठ'], 63: ['तिरसठ'], 64: ['चौंसठ', 'चौसठ'], 65: ['पैंसठ', 'पेंसठ'], 66: ['छियासठ'], 67: ['सड़सठ', 'सरसठ'], 68: ['अड़सठ', 'अरसठ'],
  69: ['उनहत्तर'], 70: ['सत्तर'], 71: ['इकहत्तर'], 72: ['बहत्तर'], 73: ['तिहत्तर'], 74: ['चौहत्तर'], 75: ['पचहत्तर'], 76: ['छिहत्तर', 'छियहत्तर'],
  77: ['सतहत्तर', 'सत्तहत्तर'], 78: ['अठहत्तर', 'अठत्तर'], 79: ['उन्यासी', 'उनासी'], 80: ['अस्सी'], 81: ['इक्यासी'], 82: ['बयासी'], 83: ['तिरासी'],
  84: ['चौरासी'], 85: ['पचासी'], 86: ['छियासी'], 87: ['सत्तासी'], 88: ['अट्ठासी'], 89: ['नवासी'], 90: ['नब्बे'], 91: ['इक्यानवे', 'इक्यानबे'],
  92: ['बानवे', 'बानबे'], 93: ['तिरानवे', 'तिरानबे'], 94: ['चौरानवे', 'चौरानबे'], 95: ['पचानवे', 'पचानबे'], 96: ['छियानवे', 'छियानबे'],
  97: ['सत्तानवे', 'सत्तानबे'], 98: ['अट्ठानवे', 'अट्ठानबे'], 99: ['निन्यानवे', 'निन्यानबे'], 100: ['सौ'],
};

const EN: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, dozen: 12,
};
const EN_TENS = new Set([20, 30, 40, 50, 60, 70, 80, 90]);

/** Multipliers. "dedh"/"dhai"/"sava" are only numbers in front of one of these. */
const HUNDRED = new Set(['sau', 'sao', 'hundred', 'सौ']);
const THOUSAND = new Set(['hazaar', 'hazar', 'hajar', 'hajaar', 'thousand', 'हजार']);
const FRACTION: Record<string, number> = { dedh: 1.5, dedgh: 1.5, 'डेढ': 1.5, dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5, sava: 1.25, sawa: 1.25, 'सवा': 1.25 };

/** Words that are numbers only when a noun follows ("do kambal" vs "bhej do"). */
const GATED = new Set(['do', 'doh', 'sath', 'chah', 'che', 'दो']);

/** Lowercase; remove nukta; chandrabindu → anusvara. */
function normalise(w: string): string {
  return w.toLowerCase().normalize('NFC').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902')
    .replace(/क़/g, 'क').replace(/ख़/g, 'ख').replace(/ग़/g, 'ग').replace(/ज़/g, 'ज').replace(/ड़/g, 'ड').replace(/ढ़/g, 'ढ').replace(/फ़/g, 'फ');
}
/** Extra folding for romanised Hindi only: long vowels, aspirate doubling, repeated letters. */
function foldRoman(w: string): string {
  return w.replace(/ee/g, 'i').replace(/aa/g, 'a').replace(/oo/g, 'u').replace(/w/g, 'v').replace(/chch/g, 'ch').replace(/cch/g, 'ch')
    .replace(/chh/g, 'ch').replace(/(.)\1+/g, '$1');
}
const isLatin = (w: string) => /^[a-z]+$/.test(w);
const fold = (w: string) => (isLatin(w) ? foldRoman(w) : w);

const WORD_VALUE = new Map<string, number>();
const COLLISIONS: string[] = [];
function addWord(w: string, v: number) {
  const k = fold(normalise(w));
  const prior = WORD_VALUE.get(k);
  if (prior !== undefined && prior !== v) COLLISIONS.push(`${k}:${prior}/${v}`);
  WORD_VALUE.set(k, v);
}
for (const [v, ws] of Object.entries(ROMAN)) for (const w of ws) addWord(w, Number(v));
for (const [v, ws] of Object.entries(DEVA)) for (const w of ws) addWord(w, Number(v));

/** Romanised spellings that fold to the same key but mean different numbers (should be empty). */
export function romanNumberCollisions(): string[] { return [...COLLISIONS]; }

// ---- noun lexicons (normalised, not folded) ----
const set = (s: string) => new Set(s.split(/\s+/).filter(Boolean).map(normalise));
const ITEM_WORDS = set(`kambal kambalon kambl kmbal kmbl kammal kambals kamble blanket blankets blankt blankts blanktes rajai razai rajaai rajaiyan quilt quilts
  dari dariyan darri chatai chataai chataiyan mat mats tirpal tarpal tarpaulin tarpaulins tarp plastic sheet sheets groundsheet groundsheets ground
  jacket jackets jaket jakit jackt sweater sweaters swetar sweter sweatar sveter coat coats hoodie hoodies
  moze moje moza moja mojey mozey jurab jurabe jurabein socks sock topi topiyan topiya topiyaan cap caps beanie monkeycap
  shawl shawls shaal shal shaul chadar chaddar chadder chadre chadaren chaadar chaadaren chadars
  gloves glove dastane dastana dastaane dastaney dastaaney dasstane
  sleeping sleepingbag sleepingbags
  chai chaay chay tea chaiy
  khana khaana khane bhojan meal meals food dinner lunch
  biscuit biscuits biskut biskit biscut biscits parle
  mask masks maask maaskh
  sanitary sanitry pad pads napkin napkins sanitarypad sanitarypads
  sabun saabun sabbun soap soaps
  कंबल कम्बल कंबलों रजाई दरी दरियां चटाई चटाइयां तिरपाल प्लास्टिक शीट जैकेट जेकेट स्वेटर कोट मोज़े मोजे मोजा मोज़ा जुराब जुराबें टोपी टोपियां टोपियाँ
  शॉल शाल शौल चादर चादरें चद्दर दस्ताने दस्ताना स्लीपिंग चाय खाना खाने भोजन बिस्कुट बिस्किट बिस्कुट्स मास्क सैनिटरी पैड पैड्स नैपकिन साबुन`);
const PEOPLE_WORDS = set(`log logon logo aadmi admi aadmiyon mard purush aurat auratein auraten auraton aurton aurtein mahila mahilayen mahilayein mahilaon
  bachche bachcha bachchon bachhe bacche bache bacchon bachon bachchiyan ladkiyan ladke buzurg bujurg buzurgon bujurgon budhe boodhe
  people persons person men women children kids child elderly elders seniors families family parivar sadasya members inmates
  लोग लोगों आदमी पुरुष मर्द औरत औरतें औरतों महिला महिलाएं महिलाएँ महिलाओं बच्चे बच्चा बच्चों बच्ची बच्चियां बुज़ुर्ग बुजुर्ग बूढ़े परिवार सदस्य`);
const OTHER_WORDS = set(`baje bje baj degree degrees c celsius km rs rupaye rupees rupay saal sal years year yrs umar number no num ns tarikh date
  december dec january jan minute minat ghante ghanta hour hours bed beds bistar phone mobile pm am
  बजे डिग्री किमी रुपये रुपए साल वर्ष उम्र नंबर तारीख दिसंबर जनवरी मिनट घंटे बेड बिस्तर फोन`);
const FILLERS = set(`aur more extra garam garm warm mote mota moti thick bade bada badi big large chhote chote chhota small naye naya new achhe ache good
  jodi joda jode pair pairs piece pieces pcs pc nag adad x और गरम गर्म मोटे बड़े छोटे नए नये जोड़ी जोड़े पीस
  hot packet packets pkt pack packs box dabba cup cups glass glasses gilas gillas plate plates thali thaali serving servings portion portions
  कप गिलास पैकेट प्लेट थाली गरमागरम`);
const BACK_FILLERS = set(`chahiye chaiye chahie chahiyen chaahiye chahia chaahie needed need required req hai hain he h ke ki ka liye lie for total kul
  चाहिए चाहिये है हैं के की का लिए लिये कुल`);

function kindOfWord(w: string): MentionKind | null {
  if (ITEM_WORDS.has(w)) return 'item';
  if (PEOPLE_WORDS.has(w)) return 'people';
  if (OTHER_WORDS.has(w)) return 'other';
  return null;
}

// ---- tokenizer ----
type Tok = { t: 'num'; v: number } | { t: 'word'; w: string } | { t: 'sep' };
const DEVA_DIGITS = '०१२३४५६७८९';

function tokenize(text: string): Tok[] {
  const s = text.replace(/[०-९]/g, (d) => String(DEVA_DIGITS.indexOf(d)));
  const out: Tok[] = [];
  const re = /(\d{1,3}(?:,\d{3})+|\d+)|([\p{L}\p{M}]+)|([,.;!?\n|।]+)/gu;
  for (const m of s.matchAll(re)) {
    if (m[1]) out.push({ t: 'num', v: Number(m[1].replace(/,/g, '')) });
    else if (m[2]) out.push({ t: 'word', w: normalise(m[2]) });
    else out.push({ t: 'sep' });
  }
  return out;
}

const wordAt = (toks: Tok[], i: number): string | null => { const k = toks[i]; return k && k.t === 'word' ? k.w : null; };

/** Value of a single token as a number word or digit, ignoring gating. */
function rawValue(toks: Tok[], i: number): { v: number; english: boolean } | null {
  const k = toks[i];
  if (!k) return null;
  if (k.t === 'num') return { v: k.v, english: false };
  if (k.t !== 'word') return null;
  if (EN[k.w] !== undefined) return { v: EN[k.w]!, english: true };
  const v = WORD_VALUE.get(fold(k.w));
  return v === undefined ? null : { v, english: false };
}

function nounFollows(toks: Tok[], i: number): boolean {
  for (let j = i; j < i + 3 && j < toks.length; j++) {
    const w = wordAt(toks, j);
    if (!w) return false;
    if (HUNDRED.has(w) || THOUSAND.has(w) || ITEM_WORDS.has(w) || PEOPLE_WORDS.has(w)) return true;
    if (!FILLERS.has(w)) return false;
  }
  return false;
}

/** Value of token i as the start of a number, honouring gated words. */
function valueAt(toks: Tok[], i: number): { v: number; english: boolean } | null {
  const r = rawValue(toks, i);
  if (!r) return null;
  const w = wordAt(toks, i);
  if (w && (GATED.has(w) || GATED.has(fold(w))) && !nounFollows(toks, i + 1)) return null;
  return r;
}

function classify(toks: Tok[], s: number, e: number): MentionKind {
  const prev = wordAt(toks, s - 1);
  if (prev && ITEM_WORDS.has(prev)) return 'item';
  for (let j = e + 1; j <= e + 4 && j < toks.length; j++) {
    const w = wordAt(toks, j);
    if (!w) break;
    const k = kindOfWord(w);
    if (k) return k;
    if (!FILLERS.has(w)) break;
  }
  for (let j = s - 1; j >= s - 4 && j >= 0; j--) {
    const w = wordAt(toks, j);
    if (!w) break;
    const k = kindOfWord(w);
    if (k) return k;
    if (!FILLERS.has(w) && !BACK_FILLERS.has(w)) break;
  }
  return 'unknown';
}

/** Every number in the text, in order, with the kind of noun it belongs to. */
export function numberMentions(text: string): NumberMention[] {
  const toks = tokenize(text ?? '');
  const out: NumberMention[] = [];
  let i = 0;
  while (i < toks.length) {
    const start = i;
    const w = wordAt(toks, i);
    let value: number | null = null;
    // fractions: "dedh sau" = 150
    if (w && FRACTION[w] !== undefined) {
      const next = wordAt(toks, i + 1);
      if (next && HUNDRED.has(next)) { value = FRACTION[w]! * 100; i += 2; }
      else if (next && THOUSAND.has(next)) { value = FRACTION[w]! * 1000; i += 2; }
      else { i++; continue; }
    } else if (w && (HUNDRED.has(w) || THOUSAND.has(w))) {
      value = HUNDRED.has(w) ? 100 : 1000; i++;
    } else {
      const r = valueAt(toks, i);
      if (!r) { i++; continue; }
      value = r.v; i++;
      // English "twenty five"
      if (r.english && EN_TENS.has(value)) {
        const n = rawValue(toks, i);
        if (n && n.english && n.v >= 1 && n.v <= 9) { value += n.v; i++; }
      }
      const mult = wordAt(toks, i);
      if (mult && HUNDRED.has(mult) && value >= 1 && value <= 99) { value *= 100; i++; }
      else if (mult && THOUSAND.has(mult) && value >= 1 && value <= 99) { value *= 1000; i++; }
    }
    // "ek sau bees" / "one hundred and twenty"
    if (value !== null && value >= 100 && value % 100 === 0 && value < 1000) {
      let j = i;
      if (wordAt(toks, j) === 'and') j++;
      const n = rawValue(toks, j);
      if (n && n.v >= 1 && n.v <= 99 && toks[j]!.t === 'word') {
        if (n.english && EN_TENS.has(n.v)) {
          const u = rawValue(toks, j + 1);
          if (u && u.english && u.v >= 1 && u.v <= 9) { value += n.v + u.v; i = j + 2; }
          else { value += n.v; i = j + 1; }
        } else if (!GATED.has(fold(wordAt(toks, j)!)) || nounFollows(toks, j + 1)) { value += n.v; i = j + 1; }
      }
    }
    if (value !== null) out.push({ value, kind: classify(toks, start, i - 1), start, end: i - 1 });
  }
  return out;
}

/** All numbers in the text, in order of appearance. */
export function numbersIn(text: string): number[] {
  return numberMentions(text).map((m) => m.value);
}

// ---- deterministic reading, used when the model is unavailable ----
const words = (s: string) => s.split(/\s+/).filter(Boolean).map(normalise);
const ITEM_OF_WORD = new Map<string, ItemType>();
for (const [item, list] of Object.entries({
  blanket: 'kambal kambalon kambl kmbal kmbl kammal kambals kamble blanket blankets blankt blankts blanktes rajai razai rajaai rajaiyan quilt quilts कंबल कम्बल कंबलों रजाई',
  ground_sheet: 'dari dariyan darri chatai chataai chataiyan mat mats tirpal tarpal tarpaulin tarpaulins tarp plastic sheet sheets groundsheet groundsheets ground दरी दरियां चटाई चटाइयां तिरपाल प्लास्टिक शीट',
  jacket_adult: 'jacket jackets jaket jakit jackt coat coats hoodie hoodies जैकेट जेकेट कोट',
  socks: 'moze moje moza moja mojey mozey jurab jurabe jurabein socks sock मोज़े मोजे मोजा मोज़ा जुराब जुराबें',
  cap: 'topi topiyan topiya topiyaan cap caps beanie monkeycap टोपी टोपियां टोपियाँ',
  shawl: 'shawl shawls shaal shal shaul chadar chaddar chadder chadre chadaren chaadar chaadaren chadars शॉल शाल शौल चादर चादरें चद्दर',
  gloves: 'gloves glove dastane dastana dastaane dastaney dastaaney dasstane दस्ताने दस्ताना',
  sleeping_bag: 'sleeping sleepingbag sleepingbags स्लीपिंग',
  sweater: 'sweater sweaters swetar sweter sweatar sveter स्वेटर',
  hot_tea: 'chai chaay chay tea chaiy चाय',
  hot_meal: 'khana khaana khane bhojan meal meals food dinner lunch खाना खाने भोजन',
  biscuits: 'biscuit biscuits biskut biskit biscut biscits parle बिस्कुट बिस्किट बिस्कुट्स',
  mask: 'mask masks maask maaskh मास्क',
  sanitary_pads: 'sanitary sanitry pad pads napkin napkins sanitarypad sanitarypads सैनिटरी पैड पैड्स नैपकिन',
  soap: 'sabun saabun sabbun soap soaps साबुन',
}) as [ItemType, string][]) for (const w of words(list)) ITEM_OF_WORD.set(w, item);

/**
 * Plain "<number> <item word>" pairs, no model involved: each number that belongs to an item word
 * (before or right after it) and the item it names; numbers that belong to people are listed apart.
 * Same rules as numberMentions, so "40 log" never becomes an item count.
 */
export function itemMentions(text: string): { items: { item: ItemType; value: number }[]; people: number[] } {
  const toks = tokenize(text ?? '');
  const items: { item: ItemType; value: number }[] = [];
  const people: number[] = [];
  for (const m of numberMentions(text)) {
    if (m.kind === 'people') { people.push(m.value); continue; }
    if (m.kind !== 'item') continue;
    let word: string | null = null;
    const prev = wordAt(toks, m.start - 1);
    if (prev && ITEM_OF_WORD.has(prev)) word = prev;
    for (let j = m.end + 1; !word && j <= m.end + 4 && j < toks.length; j++) {
      const w = wordAt(toks, j);
      if (!w) break;
      if (ITEM_OF_WORD.has(w)) word = w;
      else if (!FILLERS.has(w)) break;
    }
    const item = word ? ITEM_OF_WORD.get(word) : undefined;
    if (item) items.push({ item, value: m.value });
  }
  return { items, people };
}

/** Every item the text names, in any spelling (with or without a number). */
export function itemsNamedIn(text: string): Set<ItemType> {
  const out = new Set<ItemType>();
  for (const k of tokenize(text ?? '')) {
    if (k.t === 'word') { const item = ITEM_OF_WORD.get(k.w); if (item) out.add(item); }
  }
  return out;
}

/** The item named first in the text (any spelling), or null. Used to ask the right follow-up question. */
export function firstItemIn(text: string): ItemType | null {
  for (const k of tokenize(text ?? '')) {
    if (k.t === 'word') { const item = ITEM_OF_WORD.get(k.w); if (item) return item; }
  }
  return null;
}
