import { describe, expect, it } from 'vitest';
import { lintEn, lintHi, lintPair, placeholders, EN_LOWERCASE_ALLOW } from './copy-lint';

const rules = (vs: { rule: string }[]) => vs.map((v) => v.rule);

describe('lintEn', () => {
  it('accepts a clean sentence', () => {
    expect(lintEn('k', 'Your request is ready.')).toEqual([]);
  });
  it('flags a lowercase start', () => {
    expect(rules(lintEn('k', 'unknown'))).toContain('en-lowercase-start');
  });
  it('accepts digits, placeholders and quotes at the start', () => {
    expect(lintEn('k', '24 hours')).toEqual([]);
    expect(lintEn('k', '{level} tonight')).toEqual([]);
    expect(lintEn('k', '"30 blankets"')).toEqual([]);
  });
  it('honours the unit allowlist', () => {
    expect(EN_LOWERCASE_ALLOW.has('run.km')).toBe(true);
    expect(lintEn('run.km', 'km')).toEqual([]);
  });
  it('flags double, leading and trailing spaces', () => {
    expect(rules(lintEn('k', 'Two  spaces'))).toContain('double-space');
    expect(rules(lintEn('k', ' Lead'))).toContain('edge-space');
    expect(rules(lintEn('k', 'Trail '))).toContain('edge-space');
  });
  it('flags a space before punctuation', () => {
    expect(rules(lintEn('k', 'Hello , world'))).toContain('space-before-punct');
    expect(rules(lintEn('k', 'Hello .'))).toContain('space-before-punct');
  });
  it('flags wrongly cased proper nouns and acronyms', () => {
    expect(rules(lintEn('k', 'Call dusib now'))).toContain('brand-case');
    expect(rules(lintEn('k', 'Send on telegram'))).toContain('brand-case');
    expect(rules(lintEn('k', 'Press sos'))).toContain('brand-case');
    expect(rules(lintEn('k', 'Ok, go'))).toContain('brand-case');
    expect(lintEn('k', 'Press SOS on Telegram. OK, go. DUSIB helps.')).toEqual([]);
  });
  it('flags known misspellings', () => {
    expect(rules(lintEn('k', 'Recieved your request'))).toContain('misspelling');
  });
  it('flags the emoji check mark', () => {
    expect(rules(lintEn('k', 'Done ✅'))).toContain('check-glyph');
  });
  it('flags a stray ASCII ellipsis', () => {
    expect(rules(lintEn('k', 'Loading...'))).toContain('ascii-ellipsis');
  });
});

describe('lintHi', () => {
  it('accepts a clean danda sentence', () => {
    expect(lintHi('k', 'आपका संदेश मिल गया।')).toEqual([]);
  });
  it('flags a Latin full stop after Devanagari', () => {
    expect(rules(lintHi('k', 'आपका संदेश मिल गया.'))).toContain('hi-latin-fullstop');
    expect(rules(lintHi('k', 'पहला वाक्य. दूसरा वाक्य।'))).toContain('hi-latin-fullstop');
  });
  it('allows a full stop after digits and inside domains', () => {
    expect(lintHi('k', 'कुल 3.5 किमी')).toEqual([]);
    expect(lintHi('k', 'ID जाँचें: ngodarpan.gov.in')).toEqual([]);
  });
  it('flags a space before danda or punctuation', () => {
    expect(rules(lintHi('k', 'ठीक है ।'))).toContain('space-before-punct');
    expect(rules(lintHi('k', 'ठीक है , चलिए'))).toContain('space-before-punct');
  });
  it('flags Devanagari digits (the app uses Latin digits)', () => {
    expect(rules(lintHi('k', '१० कंबल'))).toContain('hi-devanagari-digit');
  });
  it('flags nukta-less forms of words that need ज़ or फ़', () => {
    expect(rules(lintHi('k', 'फोन करें'))).toContain('hi-nukta');
    expect(rules(lintHi('k', 'ज्यादा लोग'))).toContain('hi-nukta');
    expect(lintHi('k', 'फ़ोन करें')).toEqual([]);
  });
  it('flags gendered first-person verbs', () => {
    expect(rules(lintHi('k', 'मैं ले जाऊँगा'))).toContain('hi-gendered');
    expect(rules(lintHi('k', 'मैं नहीं जा पाऊँगी'))).toContain('hi-gendered');
  });
  it('flags term drift and Latin brand name', () => {
    expect(rules(lintHi('k', 'आपका शेल्टर जुड़ गया'))).toContain('hi-term-drift');
    expect(rules(lintHi('k', 'Blanket Run से बना'))).toContain('hi-term-drift');
  });
  it('flags banned spellings', () => {
    expect(rules(lintHi('k', 'कम्बल चाहिए'))).toContain('misspelling');
  });
  it('flags brand-case in Hindi strings too', () => {
    expect(rules(lintHi('k', 'telegram पर भेजें'))).toContain('brand-case');
  });
});

describe('placeholders', () => {
  it('extracts a sorted unique list', () => {
    expect(placeholders('{n} of {total} and {n}')).toEqual(['n', 'total']);
  });
});

describe('lintPair', () => {
  it('flags missing keys on either side', () => {
    const vs = lintPair('f', { a: 'अ।', b: 'ब।' }, { a: 'A.', c: 'C.' });
    expect(vs.filter((v) => v.rule === 'key-missing-en').map((v) => v.key)).toEqual(['b']);
    expect(vs.filter((v) => v.rule === 'key-missing-hi').map((v) => v.key)).toEqual(['c']);
  });
  it('flags placeholder mismatch', () => {
    const vs = lintPair('f', { a: '{n} लोग' }, { a: '{n} people {m}' });
    expect(rules(vs)).toContain('placeholder-mismatch');
  });
  it('passes a matching pair', () => {
    expect(lintPair('f', { a: '{n} लोग।' }, { a: '{n} people.' })).toEqual([]);
  });
  it('flags a key defined in two files', () => {
    const vs = lintPair('f', { a: 'अ।' }, { a: 'A.' }, new Set(['a']));
    expect(rules(vs)).toContain('duplicate-key');
  });
});

describe('placeholders in brand check', () => {
  it('does not treat {aqi} as a wrongly cased AQI', () => {
    expect(lintEn('k', 'Air is poor (AQI {aqi}).')).toEqual([]);
  });
});

describe('rules added in the copy pass', () => {
  it('flags the old ambulance number in either language', () => {
    expect(rules(lintEn('k', 'Ambulance: 108'))).toContain('ambulance-108');
    expect(rules(lintHi('k', 'एम्बुलेंस: 108'))).toContain('ambulance-108');
    expect(lintEn('k', 'Call 112 (emergency) or 102 (Delhi ambulance service).')).toEqual([]);
  });
  it('flags hour-only times, "h" for hours, e.g. and the old replay name', () => {
    expect(rules(lintEn('k', 'Covered before 11 PM'))).toContain('time-format');
    expect(lintEn('k', 'Covered before 11:00 PM')).toEqual([]);
    expect(rules(lintEn('k', 'Met within 24 h'))).toContain('unit-hours');
    expect(rules(lintEn('k', 'Ask nearby, e.g. the guard.'))).toContain('abbrev');
    expect(rules(lintEn('k', 'Replay of the night'))).toContain('en-term-drift');
    expect(rules(lintEn('k', 'Your rain basera (shelter)'))).toContain('en-term-drift');
  });
  it('flags a multi-sentence string with no final stop, but not a short label', () => {
    expect(rules(lintEn('k', 'We are here. Call us'))).toContain('missing-final-stop');
    expect(lintEn('k', 'Call us')).toEqual([]);
    expect(rules(lintHi('k', 'हम यहाँ हैं। फ़ोन करें'))).toContain('missing-final-stop');
    expect(lintHi('k', 'हम यहाँ हैं। फ़ोन करें।')).toEqual([]);
  });
  it('flags mixed Hindi-English times and Hindi term drift (गर्म, औरत, कॉल करें)', () => {
    expect(rules(lintHi('k', 'रात 9:00 PM बजे'))).toContain('hi-term-drift');
    expect(rules(lintHi('k', 'गर्म चाय'))).toContain('hi-term-drift');
    expect(lintHi('k', 'गरम चाय, गर्मी और गर्माहट')).toEqual([]);
    expect(rules(lintHi('k', 'औरत को खतरा'))).toContain('hi-term-drift');
    expect(rules(lintHi('k', '112 पर कॉल करें'))).toContain('hi-term-drift');
  });
});
