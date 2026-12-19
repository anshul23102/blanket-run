import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import emergency from '../../data/emergency.json';
import { slipRows, slipText, slipTotal, slipWhen, SLIP_DICT } from '../src/lib/slip';
import { escalationWaUrl } from '../src/components/EmergencySheet';

const slipSrc = readFileSync(new URL('../src/print/DeliverySlip.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/slip.css', import.meta.url), 'utf8');

describe('delivery slip helpers', () => {
  it('keeps only whole positive counts and totals them', () => {
    const rows = slipRows({ blanket: 20, socks: 0, cap: -3, jacket_adult: 2.9, ground_sheet: NaN });
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(expect.arrayContaining([{ item: 'blanket', count: 20 }, { item: 'jacket_adult', count: 2 }]));
    expect(slipTotal(rows)).toBe(22);
    expect(slipRows({})).toEqual([]);
  });
  it('formats date and time in India time, blank when missing or invalid', () => {
    expect(slipWhen('2026-12-19T16:10:00Z')).toEqual({ date: '19/12/2026', time: '21:40' });
    expect(slipWhen('2026-12-19T18:40:00Z')).toEqual({ date: '20/12/2026', time: '00:10' });
    expect(slipWhen()).toEqual({ date: '', time: '' });
    expect(slipWhen('nope')).toEqual({ date: '', time: '' });
  });
  it('has the same keys in Hindi and English', () => {
    expect(Object.keys(SLIP_DICT.hi).sort()).toEqual(Object.keys(SLIP_DICT.en).sort());
    for (const k of Object.keys(SLIP_DICT.en)) expect(SLIP_DICT.hi[k]!.length).toBeGreaterThan(0);
  });
  it('says it is not an 80G certificate and not an official DUSIB form, in both languages', () => {
    expect(slipText('en', 'slip.no80g')).toMatch(/NOT an 80G/);
    expect(slipText('hi', 'slip.no80g')).toMatch(/80G/);
    expect(slipText('en', 'slip.footer')).toMatch(/Not an official DUSIB form/);
    expect(slipText('hi', 'slip.footer')).toMatch(/आधिकारिक फ़ॉर्म नहीं/);
  });
});

describe('delivery slip component and print css', () => {
  it('has date, time, from, to, two signature lines and no personal fields', () => {
    for (const k of ['slip.date', 'slip.time', 'slip.from', 'slip.to', 'slip.vol_sign', 'slip.care_sign', 'slip.no80g', 'slip.counts_only']) expect(slipSrc).toContain(k);
    expect(slipSrc).not.toMatch(/aadhaar|<input|<textarea/i);
    expect(slipSrc).not.toMatch(/localStorage|fetch\(/);
  });
  it('prints one black and white A4 page and does not imitate a letterhead', () => {
    expect(css).toMatch(/size:\s*A4/);
    expect(css).toMatch(/break-inside:\s*avoid/);
    expect(css).not.toMatch(/background-image|logo/i);
    const printBlock = css.slice(css.indexOf('@media print'), css.indexOf('/* Emergency sheet'));
    expect(printBlock).not.toMatch(/#[0-9a-f]{3,6}\b(?<!#000|#fff)/i);
  });
});

describe('escalation paths', () => {
  const esc = emergency.escalation as unknown as Record<string, { numbers: string[]; whatsapp: string }>;
  const nums = emergency.numbers as Record<string, { status: string; whatsapp?: string }>;
  it('uses only numbers that exist in data/emergency.json', () => {
    for (const id of ['idRefused', 'rescueTonight']) for (const n of esc[id]!.numbers) expect(nums[n]).toBeDefined();
  });
  it('lists only official numbers on these paths', () => {
    for (const id of ['idRefused', 'rescueTonight']) for (const n of esc[id]!.numbers) expect(nums[n]!.status).toBe('official');
  });
  it('does not claim ID is not required (no DUSIB source), and says so as unverified', () => {
    expect((emergency.escalation as { noIdRequiredClaim: { status: string } }).noIdRequiredClaim.status).toBe('unverified');
    expect(SLIP_DICT.en['help.esc.unverified_id']).toMatch(/Unverified/);
    for (const l of ['en', 'hi'] as const) for (const k of Object.keys(SLIP_DICT[l]).filter((x) => x.startsWith('help.esc.') && x !== 'help.esc.unverified_id')) expect(SLIP_DICT[l][k]).not.toMatch(/no ID is required|ID is not required|ज़रूरी नहीं है।$/);
  });
  it('phone scripts are in Hindi, carry the place, and hold no personal data', () => {
    const say = slipText('hi', 'help.esc.id.say', { where: 'कश्मीरी गेट' });
    expect(say).toContain('कश्मीरी गेट');
    expect(say).toMatch(/[\u0900-\u097F]/);
    expect(slipText('hi', 'help.esc.rescue.say', { where: 'x' })).not.toMatch(/\d{5}/);
  });
  it('WhatsApp link points at the verified DUSIB WhatsApp number with an encoded prefill', () => {
    const url = escalationWaUrl('नमस्ते', '14461');
    expect(url).toBe(`https://wa.me/91${nums['14461']!.whatsapp}?text=${encodeURIComponent('नमस्ते')}`);
  });
  it('keeps the original eight situations and status/source fields', () => {
    expect(emergency.situations).toHaveLength(8);
    for (const v of Object.values(nums)) expect(v).toHaveProperty('status');
  });
});
