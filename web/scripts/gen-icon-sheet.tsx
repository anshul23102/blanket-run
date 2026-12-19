/**
 * Writes docs/icons.html: every icon at 24 / 32 / 48 px beside its English and Hindi label, in the light and
 * the night theme. Run: npx tsx --tsconfig web/tsconfig.json web/scripts/gen-icon-sheet.tsx
 * The labels here are for the contact sheet only; the app takes its labels from the i18n files.
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICON_NAMES, Icon, Mark, type IconName } from '../src/icons';
import { ITEM_META } from '../../core/src/items';

const UI: Record<string, [string, string]> = {
  claim: ['Claim a run', 'काम लें'], picked_up: ['Picked up', 'सामान उठाया'], delivered: ['Delivered', 'पहुँचा दिया'],
  open: ['Open', 'खुला'], hold: ['Reserved (time left)', 'आपके लिए रुका है'], on_way: ['On the way', 'रास्ते में'],
  route: ['Redirect / route', 'रास्ता बदला'], check_circle: ['Done', 'हो गया'], phone: ['Phone call', 'फ़ोन करें'],
  help: ['Help (life ring)', 'मदद'], help_circle: ['Question', 'सवाल'], back: ['Back', 'पीछे'], arrow: ['Go', 'आगे'],
  chevron_right: ['Open', 'खोलें'], chevron_down: ['Expand', 'और देखें'], check: ['Yes / done', 'हाँ'], x: ['Close', 'बंद करें'],
  plus: ['Add', 'जोड़ें'], minus: ['Remove', 'घटाएँ'], refresh: ['Refresh', 'फिर लोड करें'], undo: ['Undo', 'वापस लें'],
  copy: ['Copy', 'कॉपी करें'], share: ['Share', 'भेजें'], settings: ['Settings', 'सेटिंग'], language: ['Language', 'भाषा'],
  pin: ['Place', 'जगह'], navigate: ['Navigate', 'रास्ता दिखाएँ'], clock: ['Time', 'समय'], search: ['Search', 'खोजें'],
  lock: ['Private', 'निजी'], download: ['Install', 'इंस्टॉल करें'], wifi_off: ['No internet', 'नेट नहीं'], cloud_off: ['Offline', 'ऑफ़लाइन'],
  sun: ['Day mode', 'दिन'], moon: ['Night mode', 'रात'], printer: ['Print', 'प्रिंट'], play: ['Play', 'चलाएँ'], pause: ['Pause', 'रोकें'],
  map: ['Map', 'नक्शा'], doc: ['Document', 'पन्ना'], flag: ['Flag', 'निशान'], droplet: ['Wash / water', 'धोएँ'],
  thermo: ['Cold danger', 'ठंड का खतरा'], alert: ['Warning', 'सावधानी'], info: ['Information', 'जानकारी'], danger: ['Danger', 'खतरा'],
  eye: ['View', 'देखें'], sleep: ['Sleeping', 'सो रहे हैं'], shelter: ['Rain basera (shelter)', 'रैन बसेरा'], hospital: ['Hospital', 'अस्पताल'],
  police: ['Police', 'पुलिस'], ambulance: ['Ambulance', 'एम्बुलेंस'], point: ['Collection point', 'कलेक्शन पॉइंट'],
  street_cluster: ['People sleeping outside', 'खुले में सोने वाले'], hospital_cluster: ['People at a hospital', 'अस्पताल के बाहर'],
  station: ['Station', 'स्टेशन'], market: ['Market', 'बाज़ार'], van: ['Rescue van', 'रेस्क्यू वैन'], scooter: ['Volunteer', 'वॉलंटियर'],
  women_children: ['Women and children', 'महिलाएँ और बच्चे'], elderly: ['Elderly', 'बुज़ुर्ग'], people: ['People', 'लोग'], woman: ['Woman', 'महिला'],
  wet: ['Wet night', 'गीली रात'], sighting: ['Sighting', 'देखा गया'], eviction: ['Eviction', 'हटाया गया'], no_id: ['ID not required', 'आईडी नहीं चाहिए'],
  flame: ['Fire', 'आग'], fire_ban: ['No fire indoors', 'बंद जगह में आग नहीं'], co: ['Smoke / CO', 'धुआँ'], cough: ['Cough / TB', 'खाँसी / टीबी'], user: ['Person', 'व्यक्ति'],
  shirt: ['Shirt', 'कमीज़'],
};

const label = (n: string): [string, string] => {
  const m = (ITEM_META as Record<string, { en: string; hi: string }>)[n];
  return m ? [m.en, m.hi] : (UI[n] ?? [n, n]);
};
const isItem = (n: string) => n in ITEM_META;

const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const rows = (names: IconName[]) =>
  names.map((n) => {
    const [en, hi] = label(n);
    const ic = (s: number) => renderToStaticMarkup(createElement(Icon, { name: n, size: s }));
    return `<tr><td class="s">${ic(24)}</td><td class="s">${ic(32)}</td><td class="s">${ic(48)}</td><td><b lang="hi">${hi}</b><br><span lang="en">${en}</span><br><code>${n}</code></td></tr>`;
  }).join('\n');
const items = ICON_NAMES.filter(isItem);
const ui = ICON_NAMES.filter((n) => !isItem(n));
const block = (theme: 'day' | 'night') => `
<section data-theme="${theme}">
  <h2>${theme === 'day' ? 'Day (light)' : 'Night'}</h2>
  <h3>Items (17)</h3><table>${rows(items)}</table>
  <h3>Interface, places, people (${ui.length})</h3><table>${rows(ui)}</table>
</section>`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Blanket Run icons</title>
<style>
${css}
@font-face{font-family:'Hind';font-weight:400;src:url('../web/public/fonts/hind-devanagari-400.woff2');unicode-range:U+0900-097F}
@font-face{font-family:'Hind';font-weight:600;src:url('../web/public/fonts/hind-devanagari-600.woff2');unicode-range:U+0900-097F}
@font-face{font-family:'Hind';font-weight:400;src:url('../web/public/fonts/hind-latin-400.woff2');unicode-range:U+0000-00FF}
@font-face{font-family:'Hind';font-weight:600;src:url('../web/public/fonts/hind-latin-600.woff2');unicode-range:U+0000-00FF}
body{margin:0;font-family:var(--font);background:#888;color:#111}
header{padding:24px;background:#222;color:#fff}
main{display:grid;grid-template-columns:1fr 1fr}
@media(max-width:900px){main{grid-template-columns:1fr}}
section{background:var(--bg);color:var(--ink);padding:24px}
table{border-collapse:collapse;width:100%}
td{border-bottom:1px solid var(--line);padding:8px 12px;vertical-align:middle;line-height:1.5}
td.s{width:56px;text-align:center}
code{color:var(--ink-3);font-size:12px}
.ic{display:inline-block;vertical-align:middle}
.ic .t{fill:var(--ic-a,currentColor);fill-opacity:.26}
h2,h3{margin:12px 0 4px}
</style></head><body>
<header><div style="display:flex;gap:16px;align-items:center">${renderToStaticMarkup(createElement(Mark, { size: 48 }))}<div><b style="font-size:20px">Blanket Run icon set</b><br>24 px grid, 2 px round stroke, items tinted. Lucide (ISC) and Feather (MIT) paths plus custom drawings. ${ICON_NAMES.length} icons.</div></div></header>
<main>${block('day')}${block('night')}</main></body></html>`;
writeFileSync(new URL('../../docs/icons.html', import.meta.url), html);
console.log('wrote docs/icons.html', ICON_NAMES.length, 'icons');
