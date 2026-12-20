import { describe, it, expect } from 'vitest';
import { cleanRow, normaliseDistrict, kindOf, reportDate } from './clean-shelters.js';

const base = {
  ns_code: '002', name: 'Katra Maula Bux  Roshanara Road', type: 'Rcc Building', group: 'Cluster-4',
  revenue_district: 'Central', purpose: 'General', capacity: '310', lat: '28.67', lon: '77.20', coord_ok: 'yes',
};

describe('cleanRow', () => {
  it('maps a normal row', () => {
    expect(cleanRow(base)).toEqual({
      id: 'S002', name: 'Katra Maula Bux Roshanara Road', district: 'Central', purpose: 'general',
      capacity: 310, lat: 28.67, lon: 77.2, locationKnown: true, kind: 'permanent',
    });
  });

  it('swaps lat/lon back when reversed', () => {
    const s = cleanRow({ ...base, lat: '77.2', lon: '28.6' });
    expect(s.lat).toBe(28.6);
    expect(s.lon).toBe(77.2);
    expect(s.locationKnown).toBe(true);
  });

  it('marks coordinates outside Delhi as unknown', () => {
    const s = cleanRow({ ...base, lat: '19.07', lon: '72.87' });
    expect(s).toMatchObject({ lat: null, lon: null, locationKnown: false });
  });

  it('maps purposes', () => {
    expect(cleanRow({ ...base, purpose: 'Drug Addicts' }).purpose).toBe('deaddiction');
    expect(cleanRow({ ...base, purpose: 'Women' }).purpose).toBe('women');
  });

  it('never carries phone or caretaker fields', () => {
    const s = cleanRow({ ...base, caretaker_mobile: '9999999999' } as typeof base);
    expect(Object.keys(s).some((k) => /phone|mobile|caretaker/i.test(k))).toBe(false);
  });

  it('reads kind, division and agency from the live export, and normalises district', () => {
    const s = cleanRow({ ...base, type: 'TENT', division: 'C05', agency: 'SPYM', revenue_district: 'new  delhi' });
    expect(s).toMatchObject({ kind: 'tent', division: 'C05', agency: 'SPYM', district: 'New Delhi' });
    expect(normaliseDistrict('')).toBe('Unknown');
    expect(normaliseDistrict('Shahadra')).toBe('Shahdara');
    expect(kindOf('PORTA CABIN')).toBe('porta-cabin');
    expect(kindOf('SPECIAL DRIVE')).toBe('other');
  });

  it('keeps only the report date, never who reported', () => {
    expect(reportDate('Reported by APX On 18/12/2026  At 10:38:37 am')).toBe('2026-12-18');
    expect(reportDate('')).toBeUndefined();
  });

  it('the generated file has no phone, name or contact fields and all 11 districts', async () => {
    const { readFileSync } = await import('node:fs');
    const all = JSON.parse(readFileSync(new URL('../data/shelters.json', import.meta.url), 'utf8')) as Record<string, unknown>[];
    expect(all.length).toBeGreaterThan(300);
    for (const s of all) expect(Object.keys(s).some((k) => /phone|mobile|caretaker|contact|person/i.test(k))).toBe(false);
    const d = new Set(all.map((s) => s.district));
    for (const n of ['Central', 'East', 'New Delhi', 'North', 'North East', 'North West', 'Shahdara', 'South', 'South East', 'South West', 'West']) expect(d.has(n)).toBe(true);
    expect(JSON.stringify(all)).not.toMatch(/\b[6-9]\d{9}\b/);
  });
});
