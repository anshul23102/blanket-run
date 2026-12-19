import { describe, expect, it } from 'vitest';
import { normalizeFeeds } from '../src/lib/feeds';
import { sampleAlert } from '../src/lib/alerts';

const now = new Date('2026-12-19T12:00:00Z');
const live = { ...sampleAlert, id: 'live', expiresAt: '2026-12-19T23:00:00+05:30' };

describe('normalizeFeeds', () => {
  it('maps the contract {alerts, occupancy, air:{aqi, asOf}} into what the screens use', () => {
    const v = normalizeFeeds({ alerts: [live], occupancy: { asOf: '2026-12-18T10:01:00+05:30', reporting: 254, total: 383, byShelter: {} }, air: { aqi: 164, asOf: '2026-12-19T09:30' } }, { demo: false, now });
    expect(v.alerts).toEqual([live]);
    expect(v.air).toEqual({ usAqi: 164, pm25: null, time: '2026-12-19T09:30' });
    expect(v.occupancy).toEqual({ asOf: '2026-12-18T10:01:00+05:30', reporting: 254, total: 383 });
    expect(v.demo).toBe(false);
  });
  it('real mode hides alerts that have expired; demo mode keeps the labelled sample', () => {
    expect(normalizeFeeds({ alerts: [sampleAlert, live] }, { demo: false, now }).alerts).toEqual([live]);
    expect(normalizeFeeds({ alerts: [sampleAlert] }, { demo: true, now }).alerts).toEqual([sampleAlert]);
  });
  it('missing blocks stay null (unknown), never zero', () => {
    const v = normalizeFeeds({}, { demo: false, now });
    expect(v).toEqual({ alerts: [], air: null, occupancy: null, demo: false, available: true });
    expect(normalizeFeeds({ air: { aqi: null, asOf: 'x' } }, { demo: false, now }).air).toEqual({ usAqi: null, pm25: null, time: 'x' });
    expect(normalizeFeeds(null, { demo: false, now }).alerts).toEqual([]);
  });
});
