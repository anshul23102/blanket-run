import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseOccupancy, fetchOccupancy, OCCUPANCY_URL, officialLine } from '../src/feeds/dusib-occupancy.js';
import type { TextFetch } from '../src/feeds/types.js';

const html = readFileSync(new URL('./fixtures/feeds/dusib-occupancy.html', import.meta.url), 'utf8');
const fetchedAt = '2026-12-19T05:00:00.000Z';

describe('DUSIB occupancy parser (real page structure)', () => {
  const snap = parseOccupancy(html, fetchedAt);
  const by = (c: string) => snap.shelters.find((s) => s.nsCode === c)!;

  it('reads the report time as IST and keeps source and fetch time', () => {
    expect(snap.asOf).toBe('2026-12-19T10:21:48+05:30');
    expect(snap.sourceUrl).toBe(OCCUPANCY_URL);
    expect(snap.fetchedAt).toBe(fetchedAt);
    expect(snap.shelters).toHaveLength(4);
  });

  it('maps NS code to our shelter id and takes type from the section header', () => {
    expect(by('003').shelterId).toBe('S003');
    expect(by('003').type).toBe('RCC BUILDING');
    expect(by('501').type).toBe('TENT');
  });

  it('parses capacity and day/night counts for each of the 7 dates', () => {
    const s = by('003');
    expect(s.capacity).toBe(60);
    expect(s.nights).toHaveLength(7);
    expect(s.nights[0]).toMatchObject({ date: '2026-12-12' });
    expect(s.nights.every((n) => n.day !== null && n.night !== null)).toBe(true);
    expect(s.nights[0]!.reportedAt).toMatch(/^2026-12-\d\dT\d\d:\d\d:\d\d\+05:30$/);
  });

  it('blank (NA) is null, never 0', () => {
    const none = by('058');
    expect(none.nights.every((n) => n.day === null && n.night === null && n.reportedAt === null)).toBe(true);
    expect(none.latest).toBeNull();
    const partial = by('001');
    expect(partial.nights.filter((n) => n.night === null).length).toBe(1);
    expect(partial.nights[6]).toMatchObject({ date: '2026-12-18', day: null, night: null, reportedAt: null });
    expect(JSON.stringify(none.nights)).not.toMatch(/:0[,}]/);
  });

  it('latest = most recent night with a reported count', () => {
    const s = by('001');
    expect(s.latest).not.toBeNull();
    expect(s.latest!.night).not.toBeNull();
    const reported = s.nights.filter((n) => n.night !== null);
    expect(s.latest!.date).toBe(reported[reported.length - 1]!.date);
  });

  it('keeps the shelter row note such as "(2 Tents)"', () => {
    expect(by('501').note).toMatch(/Tent/);
  });

  it('NEVER keeps caretaker names, phone numbers, emails or agency names', () => {
    const out = JSON.stringify(snap);
    expect(out).not.toMatch(/\d{10}/); // any 10-digit mobile
    expect(out).not.toMatch(/\b[6-9]\d{4}[ -]?\d{5}\b/);
    expect(out).not.toMatch(/@/);
    expect(out).not.toMatch(/Example Person|Example Agency|Sh\. /);
    expect(out).not.toMatch(/HRC|Contact|APX/);
    // and the fixture really did contain them, so the test is meaningful
    expect(html).toMatch(/9800000001/);
    expect(html).toMatch(/Example Person/);
  });

  it('scrubs a phone number or email that appears inside a shelter name', () => {
    const dirty = html.replace('>Katra', '>Katra 9876543210 a@b.in ').replace(/Delhi Gate/, 'Delhi Gate call 011-23378789');
    const out = JSON.stringify(parseOccupancy(dirty, fetchedAt));
    expect(out).not.toMatch(/9876543210|a@b\.in/);
  });

  it('throws when no shelter rows are found (page layout changed)', () => {
    expect(() => parseOccupancy('<html><body>Maintenance</body></html>', fetchedAt)).toThrow(/no shelter rows/);
  });

  it('officialLine shows capacity-aware "Official: n/cap" and is null when unknown', () => {
    const s = by('003');
    const line = officialLine(s)!;
    expect(line.text).toBe(`Official: ${s.latest!.night}/60 (DUSIB, night of ${s.latest!.date})`);
    expect(officialLine(by('058'))).toBeNull();
  });
});

describe('fetchOccupancy', () => {
  it('GETs once with an identifying user agent', async () => {
    const calls: Array<{ url: string; ua?: string; method?: string }> = [];
    const f: TextFetch = async (url, init) => {
      calls.push({ url, ua: init?.headers?.['user-agent'], method: init?.method });
      return { ok: true, status: 200, text: async () => html };
    };
    const snap = await fetchOccupancy(f, { now: new Date(fetchedAt) });
    expect(calls).toEqual([{ url: OCCUPANCY_URL, ua: expect.stringContaining('BlanketRun'), method: 'GET' }]);
    expect(snap.shelters.length).toBe(4);
  });
  it('throws on HTTP errors', async () => {
    const f: TextFetch = async () => ({ ok: false, status: 503, text: async () => '' });
    await expect(fetchOccupancy(f)).rejects.toThrow(/503/);
  });
});
