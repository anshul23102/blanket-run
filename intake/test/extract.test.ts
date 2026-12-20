import { describe, it, expect, afterEach, vi } from 'vitest';
import { numbersIn, numberMentions, romanNumberCollisions } from '../src/numbers.js';
import { extractNeed, RECORD_NEED_TOOL, SYSTEM_PROMPT } from '../src/extract.js';
import { FIXTURES, echoConverse, fixedConverse } from './helpers.js';

describe('numbersIn', () => {
  it('reads Hinglish number words in order (plan case)', () => {
    expect(numbersIn('tees kambal aur das bachche')).toEqual([30, 10]);
  });
  it('reads digits next to Devanagari (plan case)', () => {
    expect(numbersIn('30 कंबल')).toEqual([30]);
  });
  it('reads Devanagari digits', () => {
    expect(numbersIn('७५ कंबल, १२० लोग')).toEqual([75, 120]);
  });
  it('reads Devanagari number words', () => {
    expect(numbersIn('पच्चीस कंबल और दस दरी')).toEqual([25, 10]);
    expect(numbersIn('चालीस टोपी, पचास मोज़े')).toEqual([40, 50]);
    expect(numbersIn('तीस')).toEqual([30]);
    expect(numbersIn('पाँच और पांच')).toEqual([5, 5]);
  });
  it('reads romanised spelling variants', () => {
    expect(numbersIn('chaar char chaalis chalis paanch panch pachaas pachas')).toEqual([4, 4, 40, 40, 5, 5, 50, 50]);
    expect(numbersIn('pachees pachchees pachis')).toEqual([25, 25, 25]);
    expect(numbersIn('ek teen das bees nabbe')).toEqual([1, 3, 10, 20, 90]);
  });
  it('reads sau, do sau, dedh sau and compounds', () => {
    expect(numbersIn('sau kambal')).toEqual([100]);
    expect(numbersIn('do sau kambal')).toEqual([200]);
    expect(numbersIn('दो सौ कंबल')).toEqual([200]);
    expect(numbersIn('dedh sau')).toEqual([150]);
    expect(numbersIn('ek sau bees')).toEqual([120]);
    expect(numbersIn('2 sau kambal')).toEqual([200]);
  });
  it('treats "do"/"दो" as the verb "give", not 2, unless a noun follows', () => {
    expect(numbersIn('kambal bhej do')).toEqual([]);
    expect(numbersIn('दो सौ कंबल भेज दो')).toEqual([200]);
    expect(numbersIn('do kambal de do')).toEqual([2]);
    expect(numbersIn('Hello, do you have blankets?')).toEqual([]);
  });
  it('treats "saath" after ke/ki as "with", not 60', () => {
    expect(numbersIn('bachchon ke saath 3 auratein')).toEqual([3]);
    expect(numbersIn('saath kambal')).toEqual([60]);
  });
  it('reads English number words and grouped digits', () => {
    expect(numbersIn('twenty-five blankets and forty socks')).toEqual([25, 40]);
    expect(numbersIn('2,000 blankets')).toEqual([2000]);
    expect(numbersIn('one hundred blankets')).toEqual([100]);
  });
  it('returns [] when there is no number', () => {
    expect(numbersIn('kambal chahiye jaldi')).toEqual([]);
    expect(numbersIn('')).toEqual([]);
  });
  it('covers every Hindi number word from 1 to 100 in Devanagari', () => {
    const words = 'एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ'.split(' ');
    expect(words).toHaveLength(100);
    // each word followed by a noun so that दो is read as 2
    expect(words.map((w) => numbersIn(`${w} कंबल`)[0])).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });
  it('covers every Hindi number word from 1 to 100 in romanised form', () => {
    const words = 'ek do teen chaar paanch chhah saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnees bees ikkees baees teis chaubees pachees chhabbees sattaees atthaees untees tees iktees battees taintees chauntees paintees chhattees saintees adtees untalees chalees iktalees bayalees taintalees chavalees paintalees chhiyalees saintalees adtalees unchaas pachaas ikyavan baavan tirepan chauvan pachpan chhappan sattavan atthavan unsath saath iksath baasath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satattar athattar unyasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe ikyanave baanave tiranave chauranave pachanave chhiyanave sattanave atthanave ninyanave sau'.split(' ');
    expect(words).toHaveLength(100);
    expect(words.map((w) => numbersIn(`${w} kambal`)[0])).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });
  it('has no romanised spelling that normalises to two different numbers', () => {
    expect(romanNumberCollisions()).toEqual([]);
  });
  it('tags the noun each number belongs to', () => {
    const m = numberMentions('40 log hain, kambal 30');
    expect(m.map((x) => [x.value, x.kind])).toEqual([[40, 'people'], [30, 'item']]);
    expect(numberMentions('raat 11 baje 20 kambal').map((x) => x.kind)).toEqual(['other', 'item']);
  });
});

describe('extractNeed', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('forces the record_need tool with the default model id', async () => {
    const converse = echoConverse();
    await extractNeed('30 कंबल चाहिए', { converse });
    const input = converse.calls[0]!;
    expect(input.modelId).toBe('amazon.nova-lite-v1:0');
    expect(input.toolConfig?.toolChoice).toEqual({ tool: { name: 'record_need' } });
    expect(input.toolConfig?.tools?.[0]).toEqual(RECORD_NEED_TOOL);
    expect(input.system?.[0]?.text).toBe(SYSTEM_PROMPT);
    expect(input.messages?.[0]?.content?.[0]?.text).toBe('30 कंबल चाहिए');
  });

  it('reads the model id from BEDROCK_MODEL_ID', async () => {
    vi.stubEnv('BEDROCK_MODEL_ID', 'amazon.nova-micro-v1:0');
    const converse = echoConverse();
    await extractNeed('30 कंबल चाहिए', { converse });
    expect(converse.calls[0]!.modelId).toBe('amazon.nova-micro-v1:0');
  });

  it('the system prompt teaches the Hindi item words', () => {
    for (const w of ['कंबल', 'kambal', 'dari', 'चटाई', 'tarpaulin', 'moze', 'टोपी', 'bachchon', 'buzurg', 'baarish', 'auratein']) {
      expect(SYSTEM_PROMPT).toContain(w);
    }
  });

  it('parses "tees kambal aur das bachche"', async () => {
    const r = await extractNeed('tees kambal aur das bachche', { converse: echoConverse() });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 30 }, flags: { womenChildren: true } });
  });

  it('a model that invents 50 blankets for "kambal chahiye" gets a follow-up (plan case)', async () => {
    const r = await extractNeed('kambal chahiye', { converse: fixedConverse({ items: { blanket: 50 }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toEqual({ ok: false, followUp: 'कितने कंबल चाहिए?', item: 'blanket' });
  });

  it('does not let the people count stand in for a blanket count', async () => {
    const r = await extractNeed('40 log hain, kambal chahiye', { converse: fixedConverse({ items: { blanket: 40 }, peopleTonight: 40, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: false, item: 'blanket' });
  });

  it('does not let one number back two items', async () => {
    const r = await extractNeed('20 kambal', { converse: fixedConverse({ items: { blanket: 20, cap: 20 }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toEqual({ ok: false, followUp: 'कितनी टोपियाँ चाहिए?', item: 'cap' });
  });

  it('a bare number that answers "how many plates?" counts for the plates, while "50 log" stays people', async () => {
    const text = '50 log ka khana chahiye\n50 गरम खाना (थाली)';
    const r = await extractNeed(text, { converse: fixedConverse({ items: { hot_meal: 50 }, peopleTonight: 50, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: true, counts: { hot_meal: 50 }, peopleTonight: 50 });
  });

  it('without the answering number, "50 log ka khana" still asks how many plates', async () => {
    const r = await extractNeed('50 log ka khana chahiye', { converse: fixedConverse({ items: { hot_meal: 50 }, peopleTonight: 50, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: false, item: 'hot_meal' });
  });

  it('rejects a changed number (300 for "30 kambal")', async () => {
    const r = await extractNeed('30 kambal', { converse: fixedConverse({ items: { blanket: 300 }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r.ok).toBe(false);
  });

  it.each([[30.5], [-5], [5000], ['30']])('rejects a malformed count %s', async (bad) => {
    const text = bad === 5000 ? '5000 kambal' : '30 kambal';
    const r = await extractNeed(text, { converse: fixedConverse({ items: { blanket: bad }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r.ok).toBe(false);
  });

  it('asks about the item the model says has no count', async () => {
    const r = await extractNeed('30 kambal aur topi bhi', { converse: fixedConverse({ items: { blanket: 30 }, itemsWithoutCount: ['cap'], womenChildren: false, elderly: false, wetNight: false, confidence: 0.8 }) });
    expect(r).toMatchObject({ ok: false, item: 'cap' });
  });

  it('drops an invented peopleTonight but keeps the need', async () => {
    const r = await extractNeed('30 kambal', { converse: fixedConverse({ items: { blanket: 30 }, peopleTonight: 55, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 30 }, peopleTonight: null });
  });

  it('ignores zero counts and unknown items', async () => {
    const r = await extractNeed('30 kambal', { converse: fixedConverse({ items: { blanket: 30, cap: 0, food: 30 }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 30 } });
    if (r.ok) expect(Object.keys(r.counts)).toEqual(['blanket']);
  });

  it('asks a follow-up when the model returns no tool call', async () => {
    const converse = async () => ({ $metadata: {}, output: { message: { role: 'assistant' as const, content: [{ text: '30 blankets' }] } } }) as unknown as import('@aws-sdk/client-bedrock-runtime').ConverseCommandOutput;
    const r = await extractNeed('30 kambal', { converse });
    expect(r.ok).toBe(false);
  });

  it('asks a follow-up when Bedrock fails and the text has no readable number (a readable one uses the deterministic fallback: see wave1a-telegram.test.ts)', async () => {
    const converse = async () => { throw new Error('ThrottlingException'); };
    const r = await extractNeed('kambal chahiye', { converse });
    expect(r.ok).toBe(false);
  });

  it('gives the follow-up in English when asked', async () => {
    const r = await extractNeed('need blankets', { converse: fixedConverse({ items: {}, itemsWithoutCount: ['blanket'], womenChildren: false, elderly: false, wetNight: false, confidence: 0.4 }) }, { lang: 'en' });
    expect(r).toMatchObject({ ok: false, followUp: 'How many blankets do you need?' });
  });

  it('clamps confidence to 0..1', async () => {
    const r = await extractNeed('30 kambal', { converse: fixedConverse({ items: { blanket: 30 }, womenChildren: false, elderly: false, wetNight: false, confidence: 7 }) });
    expect(r).toMatchObject({ ok: true, confidence: 1 });
  });

  it(`fixture accuracy is >= 90% with the echo model (${FIXTURES.length} messages)`, async () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(30);
    const converse = echoConverse();
    const misses: string[] = [];
    for (const f of FIXTURES) {
      const r = await extractNeed(f.text, { converse });
      const good = f.expect.ok
        ? r.ok && JSON.stringify(sortKeys(r.counts)) === JSON.stringify(sortKeys(f.expect.counts)) && r.peopleTonight === f.expect.peopleTonight
          && JSON.stringify(r.flags) === JSON.stringify(f.expect.flags)
        : !r.ok && r.item === f.expect.missing;
      if (!good) misses.push(`${f.id}: ${JSON.stringify(r)}`);
    }
    const accuracy = (FIXTURES.length - misses.length) / FIXTURES.length;
    console.info(`fixture accuracy (echo model): ${(accuracy * 100).toFixed(1)}% of ${FIXTURES.length}${misses.length ? `; misses ${misses.join(' | ')}` : ''}`);
    expect(accuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('every fixture count is traceable to a number in its text', () => {
    for (const f of FIXTURES) {
      if (!f.expect.ok) continue;
      const nums = numbersIn(f.text);
      for (const v of Object.values(f.expect.counts)) expect(nums, f.id).toContain(v);
    }
  });
});

function sortKeys(o: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
}
