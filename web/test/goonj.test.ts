import { describe, it, expect } from 'vitest';
import data from '../../data/goonj-centres.json';

describe('data/goonj-centres.json', () => {
  it('has the 21 Delhi-NCR centres, each labelled with source and not-a-partner', () => {
    expect(data.centres).toHaveLength(21);
    expect(data._meta.count).toBe(21);
    expect(data._meta.source).toBe('https://goonj.org/dropping-centres/');
    expect(data._meta.label).toMatch(/Not a partner unless confirmed/);
    expect(data._meta.partner).toBe(false);
    expect(new Set(data.centres.map((c) => c.id)).size).toBe(21);
    expect(new Set(data.centres.map((c) => c.area))).toEqual(new Set(['Delhi', 'Greater Noida', 'Gurugram', 'Noida']));
  });
  it('never stores individual volunteers\' mobile numbers or emails', () => {
    const j = JSON.stringify(data.centres);
    expect(j).not.toMatch(/\b[6-9]\d{9}\b/);
    expect(j).not.toMatch(/@/);
    for (const c of data.centres) for (const p of ('orgPhones' in c ? c.orgPhones : []) as string[]) expect(['1800 202 9012', '011-41401216']).toContain(p);
  });
  it('does not invent coordinates', () => {
    expect(data.centres.every((c) => c.lat === null && c.lon === null)).toBe(true);
  });
});
