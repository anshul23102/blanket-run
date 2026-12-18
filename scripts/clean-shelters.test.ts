import { describe, it, expect } from 'vitest';
import { cleanRow } from './clean-shelters.js';

const base = {
  ns_code: '002', name: 'Katra Maula Bux  Roshanara Road', type: 'Rcc Building', group: 'Cluster-4',
  revenue_district: 'Central', purpose: 'General', capacity: '310', lat: '28.67', lon: '77.20', coord_ok: 'yes',
};

describe('cleanRow', () => {
  it('maps a normal row', () => {
    expect(cleanRow(base)).toEqual({
      id: 'S002', name: 'Katra Maula Bux Roshanara Road', district: 'Central', purpose: 'general',
      capacity: 310, lat: 28.67, lon: 77.2, locationKnown: true,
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
});
