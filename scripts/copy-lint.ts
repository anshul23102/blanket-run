/**
 * Deterministic copy linter for every user-visible string.
 *   npx tsx scripts/copy-lint.ts          exit 1 when any rule fires
 *   npx tsx scripts/copy-lint.ts --json   machine-readable output
 * Rules are documented in docs/research/14-ux-copy-audit.md. Style decisions encoded here:
 *  - English: sentence case. Proper nouns and acronyms keep their canonical case (BRANDS).
 *  - Hindi: danda (।) ends a sentence, never a Latin full stop. Latin digits by design.
 *  - Hindi: nukta kept for ज़ and फ़ (loan words), dropped for ख़/ग़ (current house style).
 *  - Hindi: gender-neutral verbs, imperative in -एँ/-ें form, रैन बसेरा (not शेल्टर).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface Violation { file: string; key: string; rule: string; msg: string; value: string }
type Dict = Record<string, string>;
type V = Omit<Violation, 'file'>;
interface Opts { emoji?: boolean }

/** English strings that are allowed to start in lowercase (units). Everything else must be capitalised. */
export const EN_LOWERCASE_ALLOW = new Set<string>(['run.km', 'gen.minutes']);

const BRANDS = [
  'DUSIB', 'Telegram', 'WhatsApp', 'Google Maps', 'Apple Maps', 'SOS', 'UPI', 'AQI', 'NDMA', 'TB', 'OK', 'ID', 'NGO',
  'Blanket Run', 'Goonj', 'Hindi', 'Delhi', 'Childline', 'Himmat Plus', 'Play Store', 'Tele-MANAS', 'Elderline', 'PAN', 'Aadhaar', 'AIIMS',
];
const BRAND_RES = BRANDS.map((b) => ({ b, re: new RegExp(`(?<![\\w.@/-])${b.replace(/[-]/g, '\\-').replace(/ /g, '\\s')}(?![\\w@/-]|\\.\\w)`, 'gi') }));

const EN_MISSPELL = ['recieve', 'seperat', 'occured', 'adress', 'accomodat', 'definately', 'wich ', 'tommorow', 'tonite', 'beleive', 'untill', 'embarass', 'neccessary', 'occurence', 'goverment', 'enviroment', 'sheild'];
const HI_MISSPELL = ['कम्बल', 'एंबुलेंस', 'ऐम्बुलेंस', 'कोआर्डिनेटर', 'कोर्डिनेटर', 'रेन बसेरा', 'रैन-बसेरा', 'रैनबसेरा', 'टेलीमानस', 'वालंटियर', 'वोलंटियर', 'हेल्प लाइन', 'मौजे', 'एप '];

/** Words that must carry a nukta (ज़ / फ़). The same word without it is wrong or at least inconsistent with the rest of the app. */
const HI_NUKTA = ['जरूर', 'जरुरत', 'ज्यादा', 'फोन', 'सिर्फ(?!़)', 'मोजे', 'बाजार', 'कमजोर', 'जिला', 'जिले', 'हफ्ते', 'हफ्ता', 'फायर', 'बुजुर्ग', 'जमीन', 'इंतजार', 'मजबूत', 'रफ्तार', 'जवाब़'];

const HI_DRIFT: [RegExp, string][] = [
  [/शेल्टर/, 'use रैन बसेरा (one word for the place everywhere)'],
  [/Blanket Run/, 'use ब्लैंकेट रन in Hindi text'],
  [/स्वयंसेवक/, 'use वॉलंटियर (the role label); pick one word'],
  [/(?:बताइए|जाइए|भेजिए|कीजिए|दीजिए|देखिए|चुनिए|लीजिए|आइए)/, 'register: use the -एँ/-ें imperative (बताएँ, जाएँ) throughout'],
  [/गर्म(?![ाी])/, 'write the adjective as गरम (गर्मी and गर्माहट keep their form)'],
  [/औरत/, 'use महिला (औरत is colloquial and reads as less respectful)'],
  [/कॉल करें/, 'use फ़ोन करें (one verb for calling, as the web app does)'],
  [/सिम्युलेटेड/, 'use नकली (डेमो) or डेमो instead of the transliteration'],
  [/(?:AM|PM)\s*बजे|बजे\s*(?:AM|PM)/, 'times: Hindi is "रात 9:00 बजे", English is "9:00 PM"; never mix them'],
];

export function placeholders(s: string): string[] {
  return [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort();
}

const mk = (key: string, rule: string, msg: string, value: string): V => ({ key, rule, msg, value });

function common(key: string, s: string, o: Opts): V[] {
  const out: V[] = [];
  if (/ {2,}/.test(s)) out.push(mk(key, 'double-space', 'two or more spaces in a row', s));
  if (s !== s.trim()) out.push(mk(key, 'edge-space', 'leading or trailing whitespace', s));
  if (/\s[,.;:!?।]/.test(s) && !/\s\.{2,}/.test(s)) out.push(mk(key, 'space-before-punct', 'space before punctuation', s));
  if (/\.\.\./.test(s)) out.push(mk(key, 'ascii-ellipsis', 'use the … character', s));
  if (!o.emoji && s.includes('✅')) out.push(mk(key, 'check-glyph', 'use ✔ (text glyph), not the ✅ emoji, so every confirmation looks the same', s));
  if (/(?<![\w.])108(?![\w.])/.test(s)) out.push(mk(key, 'ambulance-108', 'say 112 (emergency) and 102 (Delhi ambulance service); 108 is not used anywhere', s));
  const bare = s.replace(/\{\w+\}/g, '');
  for (const { b, re } of BRAND_RES) {
    for (const m of bare.matchAll(re)) {
      if (m[0] !== b && m[0].replace(/\s+/g, ' ') !== b) out.push(mk(key, 'brand-case', `write "${b}", not "${m[0]}"`, s));
    }
  }
  return out;
}

export function lintEn(key: string, s: string, o: Opts = {}): V[] {
  const out = common(key, s, o);
  const first = s.trimStart()[0] ?? '';
  if (/[a-z]/.test(first) && !EN_LOWERCASE_ALLOW.has(key)) out.push(mk(key, 'en-lowercase-start', 'English text starts in lowercase', s));
  if (/(?<![\d:])\b\d{1,2}\s?(?:AM|PM)\b/.test(s)) out.push(mk(key, 'time-format', 'write times with minutes: "9:00 PM", not "9 PM"', s));
  if (/\b\d+\s?h\b/.test(s)) out.push(mk(key, 'unit-hours', 'write "hours", not "h"', s));
  if (/\b(?:e\.g\.|i\.e\.)/i.test(s)) out.push(mk(key, 'abbrev', 'write "for example" / "that is" in full', s));
  if (/\breplay\b/i.test(s)) out.push(mk(key, 'en-term-drift', 'use "Recorded night" (one name for the replay feature)', s));
  if (/\brain basera \(shelter\)/i.test(s)) out.push(mk(key, 'en-term-drift', 'write "Shelter (rain basera)", in that order', s));
  if (/\b[A-Za-z]{3,}\.\s+[A-Za-z]/.test(s.replace(/\b(?:Mr|Dr|St)\./g, '')) && !/[.?!…✔)"”:]$/.test(s)) out.push(mk(key, 'missing-final-stop', 'a multi-sentence string must end with a full stop', s));
  const low = s.toLowerCase();
  for (const w of EN_MISSPELL) if (low.includes(w)) out.push(mk(key, 'misspelling', `known misspelling "${w.trim()}"`, s));
  return out;
}

export function lintHi(key: string, raw: string, o: Opts = {}): V[] {
  const s = raw.normalize('NFC');
  const out = common(key, s, o);
  const hasDeva = /[\u0900-\u097F]/.test(s);
  if (hasDeva) {
    if (/।\s+\S/.test(s) && !/[।?!…✔)"”:]$/.test(s)) out.push(mk(key, 'missing-final-stop', 'a multi-sentence string must end with a danda (।)', s));
    if (/(?:[\u0900-\u097F)\]"'”’])\.(?:\s|$)/.test(s) || /\.\s+[\u0900-\u097F]/.test(s) || /[A-Za-z}]\.$/.test(s)) {
      out.push(mk(key, 'hi-latin-fullstop', 'Latin full stop where a danda (।) is expected', s));
    }
  }
  if (/[\u0966-\u096F]/.test(s)) out.push(mk(key, 'hi-devanagari-digit', 'Devanagari digit; the app uses Latin digits', s));
  if (/।।|।[^\s"”)’]/.test(s)) out.push(mk(key, 'hi-danda-spacing', 'double danda or no space after danda', s));
  for (const w of HI_MISSPELL) if (s.includes(w)) out.push(mk(key, 'misspelling', `banned spelling "${w.trim()}"`, s));
  for (const w of HI_NUKTA) if (new RegExp(w).test(s)) out.push(mk(key, 'hi-nukta', `missing nukta in "${w.replace(/\(.*\)/, '')}"`, s));
  if (/ऊ[ँं]ग[ाी]/.test(s)) out.push(mk(key, 'hi-gendered', 'gendered first-person verb (-ऊँगा/-ऊँगी); use a neutral phrasing', s));
  for (const [re, why] of HI_DRIFT) if (re.test(s)) out.push(mk(key, 'hi-term-drift', why, s));
  return out;
}

export function lintPair(file: string, hi: Dict, en: Dict, dup: Set<string> = new Set(), o: Opts = {}): Violation[] {
  const out: V[] = [];
  for (const k of Object.keys(hi)) if (!(k in en)) out.push(mk(k, 'key-missing-en', 'key exists in hi but not in en', hi[k]!));
  for (const k of Object.keys(en)) if (!(k in hi)) out.push(mk(k, 'key-missing-hi', 'key exists in en but not in hi', en[k]!));
  for (const k of Object.keys(en)) {
    if (!(k in hi)) continue;
    out.push(...lintEn(k, en[k]!, o), ...lintHi(k, hi[k]!, o));
    if (!en[k]!.trim() || !hi[k]!.trim()) out.push(mk(k, 'empty', 'empty string', k));
    const a = placeholders(hi[k]!).join(','), b = placeholders(en[k]!).join(',');
    if (a !== b) out.push(mk(k, 'placeholder-mismatch', `hi has {${a}} but en has {${b}}`, `${hi[k]} | ${en[k]}`));
    if (dup.has(k)) out.push(mk(k, 'duplicate-key', 'key is defined in more than one i18n file (the later file silently wins)', en[k]!));
  }
  const seen = new Set<string>();
  return out.map((v) => ({ file, ...v })).filter((v) => {
    const id = `${v.key}|${v.rule}|${v.msg}`;
    return seen.has(id) ? false : (seen.add(id), true);
  });
}

/** Within one locale, straight and curly quotes must not be mixed: the minority style is flagged. */
export function quoteStyle(file: string, d: Dict): Violation[] {
  const straight = Object.keys(d).filter((k) => /['"]/.test(d[k]!));
  const curly = Object.keys(d).filter((k) => /[‘’“”]/.test(d[k]!));
  if (!straight.length || !curly.length) return [];
  const minority = straight.length <= curly.length ? straight : curly;
  return minority.map((key) => ({ file, key, rule: 'quote-style-mixed', msg: 'straight and curly quotes are mixed in this locale', value: d[key]! }));
}

const readJson = (p: string): Dict => JSON.parse(readFileSync(p, 'utf8'));

export async function lintAll(root: string): Promise<Violation[]> {
  const dir = join(root, 'web/src/i18n');
  const pairs: [string, string, string][] = [
    ['web/src/i18n/{hi,en}.json', 'hi.json', 'en.json'],
    ['web/src/i18n/help.{hi,en}.json', 'help.hi.json', 'help.en.json'],
    ['web/src/i18n/wave2.{hi,en}.json', 'wave2.hi.json', 'wave2.en.json'],
    ['web/src/i18n/ui.{hi,en}.json', 'ui.hi.json', 'ui.en.json'],
    ['web/src/i18n/signin.{hi,en}.json', 'signin.hi.json', 'signin.en.json'],
  ];
  const data = pairs.map(([label, h, e]) => ({ label, hi: readJson(join(dir, h)), en: readJson(join(dir, e)) }));
  const out: Violation[] = [];
  for (const [i, p] of data.entries()) {
    const others = new Set(data.filter((_, j) => j !== i).flatMap((q) => Object.keys(q.en)));
    const dup = new Set(Object.keys(p.en).filter((k) => others.has(k)));
    out.push(...lintPair(p.label, p.hi, p.en, dup));
  }
  const allHi = Object.assign({}, ...data.map((p) => p.hi)) as Dict;
  const allEn = Object.assign({}, ...data.map((p) => p.en)) as Dict;
  out.push(...quoteStyle('web (hi)', allHi), ...quoteStyle('web (en)', allEn));

  const { t } = await import(pathToFileURL(join(root, 'intake/src/i18n.ts')).href) as { t: { hi: Dict; en: Dict } };
  out.push(...lintPair('intake/src/i18n.ts', t.hi, t.en, new Set(), { emoji: true }));

  const emergency = readJson(join(root, 'data/emergency.json')) as unknown as { numbers: Record<string, { agency: string }> };
  for (const [num, v] of Object.entries(emergency.numbers)) {
    for (const x of common(`numbers.${num}.agency`, v.agency, {})) out.push({ file: 'data/emergency.json', ...x });
  }
  return out;
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const vs = await lintAll(root);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(vs, null, 1));
  } else {
    for (const v of vs) console.log(`${v.file}  ${v.key}  [${v.rule}] ${v.msg}\n    ${JSON.stringify(v.value)}`);
    const by = new Map<string, number>();
    for (const v of vs) by.set(v.rule, (by.get(v.rule) ?? 0) + 1);
    console.log(`\n${vs.length} violation(s)` + (vs.length ? ': ' + [...by].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r}=${n}`).join(', ') : ''));
  }
  process.exit(vs.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void main();
