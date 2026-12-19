import { describe, it, expect } from 'vitest';
import { buildSos, mapsLink, formatCoord } from '../src/lib/sos';

const base = { landmark: 'एम्स सबवे, गेट 2', lat: 28.567891, lng: 77.209876, people: 6, condition: 'cold' as const };

describe('SOS text builder', () => {
  it('Hindi message has landmark, coordinates, Google Maps link, head count and condition', () => {
    const t = buildSos(base, 'hi');
    expect(t).toContain('SOS: मदद चाहिए');
    expect(t).toContain('जगह: एम्स सबवे, गेट 2');
    expect(t).toContain('GPS: 28.56789, 77.20988');
    expect(t).toContain('https://www.google.com/maps/search/?api=1&query=28.56789,77.20988');
    expect(t).toContain('लोग: 6');
    expect(t).toContain('हालत: बहुत ठंड में हैं');
    expect(t).toContain('इससे किसी को फ़ोन नहीं गया');
  });
  it('English and both-language variants', () => {
    expect(buildSos(base, 'en')).toContain('People: 6');
    const both = buildSos(base, 'both');
    expect(both.indexOf('लोग: 6')).toBeGreaterThan(-1);
    expect(both.indexOf('People: 6')).toBeGreaterThan(both.indexOf('लोग: 6'));
    expect(both.match(/google\.com\/maps/g)).toHaveLength(1); // the link is not repeated
  });
  it('omits what is unknown instead of printing blanks or zeros', () => {
    const t = buildSos({ landmark: 'पुल के नीचे' }, 'hi');
    expect(t).not.toMatch(/GPS|नक्शा|लोग|हालत/);
    expect(t).toContain('जगह: पुल के नीचे');
    expect(buildSos({ lat: 28.6, lng: 77.2 }, 'hi')).not.toContain('जगह:');
  });
  it('rejects impossible coordinates and clamps people', () => {
    expect(buildSos({ lat: 91, lng: 77 }, 'hi')).not.toContain('GPS');
    expect(buildSos({ lat: NaN, lng: 77 }, 'hi')).not.toContain('GPS');
    expect(buildSos({ landmark: 'x', people: 0 }, 'hi')).not.toContain('लोग');
    expect(buildSos({ landmark: 'x', people: 99999 }, 'hi')).toContain('लोग: 999');
  });
  it('trims and caps the landmark; never carries newlines that break the layout', () => {
    const t = buildSos({ landmark: '  a\nb  ' + 'x'.repeat(500) }, 'en');
    const line = t.split('\n').find((l) => l.startsWith('Place:'))!;
    expect(line.length).toBeLessThanOrEqual('Place: '.length + 200);
    expect(line).toContain('a b');
  });
  it('mapsLink and formatCoord', () => {
    expect(mapsLink(28.6, 77.2)).toBe('https://www.google.com/maps/search/?api=1&query=28.60000,77.20000');
    expect(formatCoord(28.123456789)).toBe('28.12346');
  });
});
