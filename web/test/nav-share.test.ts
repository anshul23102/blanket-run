import { describe, it, expect } from 'vitest';
import { googleNavUrl, appleMapsUrl, geoUrl, navLinks } from '../src/lib/nav';
import { waShareUrl, tgShareUrl, smsUrl, routeShareText } from '../src/lib/share';

const p = { lat: 28.6139, lng: 77.209 };

describe('navigation deep links', () => {
  it('Google Maps two-wheeler, navigation mode', () => {
    expect(googleNavUrl(p)).toBe('https://www.google.com/maps/dir/?api=1&destination=28.6139,77.209&travelmode=two-wheeler&dir_action=navigate');
  });
  it('Apple Maps and geo:', () => {
    expect(appleMapsUrl(p)).toBe('https://maps.apple.com/?daddr=28.6139,77.209&dirflg=d');
    expect(geoUrl(p, 'Gurudwara (Bangla Sahib)')).toBe('geo:28.6139,77.209?q=28.6139,77.209(Gurudwara%20Bangla%20Sahib)');
    expect(geoUrl(p)).toBe('geo:28.6139,77.209?q=28.6139,77.209');
  });
  it('navLinks returns all three; invalid coordinates throw', () => {
    expect(Object.keys(navLinks(p, 'X'))).toEqual(['google', 'apple', 'geo']);
    expect(() => googleNavUrl({ lat: 100, lng: 0 })).toThrow();
    expect(() => appleMapsUrl({ lat: NaN, lng: 0 })).toThrow();
  });
});

describe('share links', () => {
  it('wa.me and t.me/share encode the text', () => {
    expect(waShareUrl('मदद & चाहिए\nline2')).toBe(`https://wa.me/?text=${encodeURIComponent('मदद & चाहिए\nline2')}`);
    const u = new URL(tgShareUrl('hello world', 'https://example.org/a?b=1'));
    expect(u.origin + u.pathname).toBe('https://t.me/share/url');
    expect(u.searchParams.get('url')).toBe('https://example.org/a?b=1');
    expect(u.searchParams.get('text')).toBe('hello world');
  });
  it('t.me needs a non-empty url param even if none is given', () => {
    expect(new URL(tgShareUrl('hi')).searchParams.get('url')).toBeTruthy();
  });
  it('sms link', () => {
    expect(smsUrl('a b')).toBe('sms:?&body=a%20b');
  });
  it('routeShareText names the stop and carries the Google link', () => {
    const t = routeShareText({ label: 'रैन बसेरा S003', ...p }, 'hi');
    expect(t).toContain('रैन बसेरा S003');
    expect(t).toContain(googleNavUrl(p));
  });
});
