import { describe, it, expect } from 'vitest';
import { ITEM_TYPES } from '@br/core';
import { itemMentions, numbersIn, firstItemIn } from '../src/numbers.js';
import { extractNeed, fallbackExtract, RECORD_NEED_TOOL, SYSTEM_PROMPT, buildConverseInput } from '../src/extract.js';
import { t, followUpFor, itemLabel, confirmCard } from '../src/i18n.js';
import { FIXTURES, echoConverse, toolResponse } from './helpers.js';

describe('catalogue in the bot', () => {
  it('the record_need tool lists every item id, in items and in itemsWithoutCount', () => {
    const schema = (RECORD_NEED_TOOL.toolSpec!.inputSchema as { json: any }).json;
    expect(Object.keys(schema.properties.items.properties).sort()).toEqual([...ITEM_TYPES].sort());
    expect([...schema.properties.itemsWithoutCount.items.enum].sort()).toEqual([...ITEM_TYPES].sort());
  });
  it('the system prompt names every id and the Hindi/Hinglish words', () => {
    for (const id of ITEM_TYPES) expect(SYSTEM_PROMPT, id).toContain(`- ${id}:`);
    for (const w of ['chai', 'garam khana', 'biscuit', 'shawl', 'chadar', 'dastane', 'sleeping bag', 'sweater', 'mask', 'sanitary pad', 'sabun', 'bachchon ka kambal']) {
      expect(SYSTEM_PROMPT.toLowerCase()).toContain(w);
    }
    expect(buildConverseInput('x').toolConfig).toBeDefined();
  });
  it('every item has a label and a follow-up question in Hindi and English', () => {
    for (const id of ITEM_TYPES) {
      for (const lang of ['hi', 'en'] as const) {
        expect(itemLabel(id, lang), `${id} ${lang}`).toBeTruthy();
        expect(followUpFor(id, lang), `${id} ${lang}`).toMatch(/\?$/);
      }
      expect(followUpFor(id, 'hi')).toMatch(/[\u0900-\u097F]/);
      expect(followUpFor(id, 'en')).toMatch(/^How many /);
    }
  });
  it('follow-up questions use correct Hindi number agreement', () => {
    expect(followUpFor('socks', 'hi')).toBe('कितनी जोड़ी मोज़े चाहिए?');
    expect(followUpFor('hot_tea', 'hi')).toBe('गरम चाय के कितने कप चाहिए?');
    expect(followUpFor('hot_meal', 'hi')).toBe('गरम खाने की कितनी थाली चाहिए?');
    expect(followUpFor('biscuits', 'en')).toBe('How many packets of biscuits do you need?');
  });
  it('the confirm card shows food and hygiene lines', () => {
    const card = confirmCard({ counts: { hot_tea: 40, soap: 10 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: null }, 'en');
    expect(card).toContain('Hot tea (cups): 40');
    expect(card).toContain('Soap: 10');
    expect(t.hi.help).toContain('चाय');
  });
});

describe('number reading with the new words', () => {
  const read = (s: string) => itemMentions(s);
  it('reads the new item words next to numbers', () => {
    expect(read('20 chai chahiye').items).toEqual([{ item: 'hot_tea', value: 20 }]);
    expect(read('60 थाली गरम खाना').items).toEqual([{ item: 'hot_meal', value: 60 }]);
    expect(read('25 chadar').items).toEqual([{ item: 'shawl', value: 25 }]);
    expect(read('30 packet sanitary pad').items).toEqual([{ item: 'sanitary_pads', value: 30 }]);
    expect(read('100 मास्क और 40 साबुन').items).toEqual([{ item: 'mask', value: 100 }, { item: 'soap', value: 40 }]);
    expect(read('15 sleeping bag aur 10 dastane').items).toEqual([{ item: 'sleeping_bag', value: 15 }, { item: 'gloves', value: 10 }]);
    expect(read('30 biscuit').items).toEqual([{ item: 'biscuits', value: 30 }]);
    expect(read('tees dastane').items).toEqual([{ item: 'gloves', value: 30 }]);
  });
  it('a sweater with no age is a sweater, a jacket is an adult jacket', () => {
    expect(read('10 स्वेटर').items).toEqual([{ item: 'sweater', value: 10 }]);
    expect(read('10 jacket').items).toEqual([{ item: 'jacket_adult', value: 10 }]);
  });
  it('"do" in "bhej do" is not 2, but "do chai" is', () => {
    expect(numbersIn('chai bhej do bhaiya')).toEqual([]);
    expect(numbersIn('khana de do')).toEqual([]);
    expect(numbersIn('do chai chahiye')).toEqual([2]);
  });
  it('people counts never become item counts', () => {
    const m = read('50 log hain, unke liye garam khana chahiye');
    expect(m.items).toEqual([]);
    expect(m.people).toEqual([50]);
    expect(read('80 logon ke liye chai').items).toEqual([]);
    expect(read('15 auraton ke liye sanitary pad chahiye').items).toEqual([]);
  });
  it('knows which item was named first, in any spelling', () => {
    expect(firstItemIn('hello kya aap chai bhej sakte hain')).toBe('hot_tea');
    expect(firstItemIn('सैनिटरी पैड चाहिए')).toBe('sanitary_pads');
    expect(firstItemIn('hello')).toBeNull();
  });
});

describe('extractNeed with the new items', () => {
  it('"chai" with no number asks how many cups, never a blanket question', async () => {
    const r = await extractNeed('chai chahiye', { converse: async () => toolResponse({ items: {}, itemsWithoutCount: ['hot_tea'], womenChildren: false, elderly: false, wetNight: false, confidence: 0.4 }) });
    expect(r).toEqual({ ok: false, item: 'hot_tea', followUp: 'गरम चाय के कितने कप चाहिए?' });
    const en = await extractNeed('chai chahiye', { converse: async () => toolResponse({ items: {}, itemsWithoutCount: ['hot_tea'], womenChildren: false, elderly: false, wetNight: false, confidence: 0.4 }) }, { lang: 'en' });
    expect(en).toMatchObject({ ok: false, followUp: 'How many cups of hot tea do you need?' });
  });
  it('when the model says nothing, the follow-up is about the item the caretaker named', async () => {
    const r = await extractNeed('sabun chahiye', { converse: async () => toolResponse({ items: {}, itemsWithoutCount: [], womenChildren: false, elderly: false, wetNight: false, confidence: 0.2 }) });
    expect(r).toMatchObject({ ok: false, item: 'soap' });
  });
  it('without the model (Bedrock down), it still asks about the right item', async () => {
    const r = await extractNeed('garam chai chahiye', { converse: async () => { throw new Error('throttled'); } });
    expect(r).toMatchObject({ ok: false, item: 'hot_tea' });
  });
  it('an invented count for a new item is refused (the number must be in the message)', async () => {
    const r = await extractNeed('chai chahiye', { converse: async () => toolResponse({ items: { hot_tea: 50 }, itemsWithoutCount: [], womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: false, item: 'hot_tea' });
  });
  it('a people count is refused as an item count', async () => {
    const r = await extractNeed('50 log ka garam khana chahiye', { converse: async () => toolResponse({ items: { hot_meal: 50 }, itemsWithoutCount: [], womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: false, item: 'hot_meal' });
  });
  it('an unknown item id from the model is ignored, never stored', async () => {
    const r = await extractNeed('20 sofa aur 30 kambal', { converse: async () => toolResponse({ items: { sofa: 20, blanket: 30 }, itemsWithoutCount: [], womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 }) });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 30 } });
    expect((r as { counts: object }).counts).not.toHaveProperty('sofa');
  });
  it('the model-free fallback reads the new words', () => {
    const r = fallbackExtract('20 chai aur 40 sabun, 60 log hain');
    expect(r).toMatchObject({ ok: true, counts: { hot_tea: 20, soap: 40 }, peopleTonight: 60 });
  });
  it('has at least 20 new fixtures for the catalogue, covering follow-ups and mixed items', () => {
    const fresh = FIXTURES.filter((f) => Number(f.id.slice(1)) >= 45);
    expect(fresh.length).toBeGreaterThanOrEqual(20);
    expect(fresh.filter((f) => !f.expect.ok).length).toBeGreaterThanOrEqual(5);
  });
  it('the echo model gets every new fixture right', async () => {
    const converse = echoConverse();
    for (const f of FIXTURES.filter((x) => Number(x.id.slice(1)) >= 45)) {
      const r = await extractNeed(f.text, { converse });
      if (f.expect.ok) expect(r, f.id).toMatchObject({ ok: true, counts: f.expect.counts });
      else expect(r, f.id).toMatchObject({ ok: false, item: f.expect.missing });
    }
  });
});
