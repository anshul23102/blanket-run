import { describe, it, expect } from 'vitest';
import { normalisePhone } from './fetch-osm.js';

describe('normalisePhone (a wrong number behind a call button is dangerous)', () => {
  it('formats Delhi landlines the same way whatever the input style', () => {
    expect(normalisePhone('+91 011 2616 5060')).toBe('+91 11 2616 5060');
    expect(normalisePhone('+91-11-2213 5700')).toBe('+91 11 2213 5700');
    expect(normalisePhone('1125508550')).toBe('+91 11 2550 8550');
    expect(normalisePhone('011-2374-7100')).toBe('+91 11 2374 7100');
  });

  it('accepts Gurugram and Noida landlines', () => {
    expect(normalisePhone('+91 124 457 0112')).toBe('+91 124 457 0112');
    expect(normalisePhone('0120 4567890')).toBe('+91 120 456 7890');
  });

  it('rejects numbers without an area code, because the right city cannot be guessed', () => {
    expect(normalisePhone('27903333')).toBeNull();
    expect(normalisePhone('27861033')).toBeNull();
  });

  it('rejects incomplete numbers', () => {
    expect(normalisePhone('+91 42000102')).toBeNull();
    expect(normalisePhone('+91 11 2616')).toBeNull();
  });

  it('rejects mobile numbers: on a hospital or police listing they may be a person, not an office', () => {
    expect(normalisePhone('+91-9050577548')).toBeNull();
    expect(normalisePhone('98100 12345')).toBeNull();
  });

  it('takes the first number of a list and ignores junk and empty values', () => {
    expect(normalisePhone('+91 11 2616 5060; +91 11 2616 5061')).toBe('+91 11 2616 5060');
    expect(normalisePhone('')).toBeNull();
    expect(normalisePhone(undefined)).toBeNull();
    expect(normalisePhone('see website')).toBeNull();
  });
});
