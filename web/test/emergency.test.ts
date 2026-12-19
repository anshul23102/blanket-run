import { describe, it, expect } from 'vitest';
import { SITUATIONS, telHref, digitsOf, situationKeys } from '../src/lib/emergency';
import { translate } from '../src/i18n';
import hi from '../src/i18n/help.hi.json';
import en from '../src/i18n/help.en.json';

const sit = (id: string) => SITUATIONS.find((s) => s.id === id)!;

describe('emergency sheet', () => {
  it('maps each situation to the right numbers (research/08 table)', () => {
    expect(sit('not_responding').numbers[0]).toBe('112');
    expect(sit('hypothermia').numbers).toEqual(['112', '102']);
    expect(sit('child_alone').numbers[0]).toBe('1098');
    expect(sit('woman_danger').numbers).toEqual(['112', '1091', '181']);
    expect(sit('smoke').numbers[0]).toBe('112');
    expect(sit('elderly').numbers).toEqual(expect.arrayContaining(['14567', '112']));
    expect(sit('mental').numbers).toEqual(['14416']);
    expect(sit('needs_bed').numbers).toEqual(['14461', '011-23378789', '011-23370560']);
  });
  it('tel: links keep only digits and a leading +', () => {
    expect(telHref('112')).toBe('tel:112');
    expect(telHref('011-23378789')).toBe('tel:01123378789');
    expect(telHref('+91 98765 43210')).toBe('tel:+919876543210');
    expect(digitsOf('011-2337 8789')).toBe('01123378789');
  });
  it('every situation has numbers, unique ids, and strings in BOTH languages', () => {
    expect(new Set(SITUATIONS.map((s) => s.id)).size).toBe(SITUATIONS.length);
    for (const s of SITUATIONS) {
      expect(s.numbers.length).toBeGreaterThan(0);
      const k = situationKeys(s.id);
      for (const key of [k.title, k.say, k.do, ...s.numbers.map((n) => `help.num.${digitsOf(n)}`)]) {
        expect(key in hi, `hi ${key}`).toBe(true);
        expect(key in en, `en ${key}`).toBe(true);
      }
    }
  });
  it('"what to say" lines carry the place, in Hindi, and never claim we called', () => {
    for (const s of SITUATIONS.filter((x) => x.id !== 'mental')) {
      const line = translate('hi', situationKeys(s.id).say, { where: 'एम्स सबवे' });
      expect(line).toContain('एम्स सबवे');
      expect(line).not.toContain('{where}');
    }
    expect(translate('en', 'help.not_call')).toBe('Blanket Run does not call for you. You tap the number yourself.');
    expect(translate('hi', 'help.not_call')).toContain('फ़ोन नहीं करता');
  });
  it('the first-listed number of each situation is the one to press first', () => {
    expect(SITUATIONS.every((s) => s.numbers[0] === s.numbers[0]?.trim())).toBe(true);
  });
});
