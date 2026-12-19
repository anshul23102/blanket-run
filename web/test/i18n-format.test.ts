import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatTime, itemQty, plural, translate } from '../src/i18n';

describe('plural, time and count helpers', () => {
  it('plural: English splits 1 and many, Hindi keeps one noun', () => {
    expect(plural(1, 'person', 'people')).toBe('person');
    expect(plural(3, 'person', 'people')).toBe('people');
    expect(plural(3, 'व्यक्ति', 'लोग', 'hi')).toBe('व्यक्ति');
  });
  it('one time format per language, never mixed', () => {
    const night = new Date(2026, 11, 18, 21, 0);
    expect(formatTime('en', night)).toBe('9:00 PM');
    expect(formatTime('hi', night)).toBe('रात 9:00 बजे');
    expect(formatTime('hi', new Date(2026, 11, 18, 9, 5))).toBe('सुबह 9:05 बजे');
    expect(formatTime('hi', new Date(2026, 11, 18, 0, 30))).toBe('रात 12:30 बजे');
    expect(formatTime('hi', new Date(2026, 11, 18, 17, 0))).toBe('शाम 5:00 बजे');
    expect(formatDate('en', night)).toBe('18 Dec');
    expect(formatDate('hi', night)).toBe('18 दिसंबर');
    expect(formatDateTime('en', night)).toBe('9:00 PM, 18 Dec');
    expect(formatTime('hi', night)).not.toMatch(/[AP]M/);
  });
  it('counted items agree in number', () => {
    expect(itemQty('blanket', 20, 'en')).toBe('20 blankets');
    expect(itemQty('blanket', 1, 'en')).toBe('1 blanket');
    expect(itemQty('socks', 1, 'en')).toBe('1 pair of socks');
    expect(itemQty('hot_tea', 20, 'hi')).toBe('20 कप गरम चाय');
    expect(translate('en', 'run.delivered_confirm', undefined)).toContain('{item}');
    expect(translate('en', 'itemq.blanket.20')).toBe('20 blankets');
  });
  it('"<key>.one" is used when n is exactly 1', () => {
    expect(translate('en', 'run.thanks', { n: 1 })).toBe('Thank you! 1 person is warmer tonight.');
    expect(translate('en', 'run.thanks', { n: 2 })).toBe('Thank you! 2 people are warmer tonight.');
    expect(translate('hi', 'run.quiet_count', { n: 1 })).toBe('1 व्यक्ति को ओढ़ाया');
    expect(translate('en', 'safety.signs_seen', { n: 1 })).toBe('1 sign seen');
  });
  it('no string mentions the retired ambulance number 108', () => {
    for (const lang of ['hi', 'en'] as const) for (const k of ['help.call_ambulance', 'safety.hypo_worse', 'onboard.hypo_body', 'help.num.102']) expect(translate(lang, k)).not.toMatch(/\b108\b/);
  });
});
