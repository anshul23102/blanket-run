import { describe, expect, it } from 'vitest';
import { createMock } from '../src/mock';
import { CLUSTERS } from '../src/data';
import type { BoardView, RunsView } from '../src/types';
import { dusibStrip } from '../src/components/dashboard/model';

const as = (role: 'coordinator' | 'volunteer' | 'shelter' | 'public', userId = 'u') => ({ role, userId });
const get = async (m: ReturnType<typeof createMock>, path: string, role: 'coordinator' | 'volunteer' | 'public' = 'coordinator') =>
  (await m.handle({ method: 'GET', path, ...as(role) })).body;

describe('demo backend, Wave 2 contract', () => {
  it('/board carries outcomes (new names), dataQuality and snapshots', async () => {
    const b = (await get(createMock(), '/board')) as BoardView & { metrics?: unknown };
    expect(b.outcomes).toMatchObject({ clustersTotal: CLUSTERS.length, coldWaveNight: true });
    expect(b.outcomes!.needsMetWithin24h.total).toBeGreaterThan(0);
    expect(b.dataQuality).toEqual({ officialAsOf: expect.any(String), shelterReporting: { reporting: 245, total: 383 } });
    expect(b.snapshots!.nine).toBeGreaterThan(b.snapshots!.eleven!);
    expect(b.metrics).toBeUndefined();
  });

  it('clusters carry kind and sensitive: hospitals are marked, and Jama Masjid is sensitive', () => {
    expect(CLUSTERS.filter((c) => c.kind === 'hospital').map((c) => c.id)).toEqual(['K01', 'K02']);
    expect(CLUSTERS.find((c) => c.id === 'K03')!.sensitive).toBe(true);
    expect(CLUSTERS.find((c) => c.id === 'K05')!.kind).toBe('street');
  });

  it('a sighting is saved, repeat taps within 5 minutes collapse, a bad kind is refused', async () => {
    const m = createMock();
    const post = (kind: string, id = 'K05') => m.handle({ method: 'POST', path: `/clusters/${id}/sighting`, body: { kind }, ...as('volunteer', 'v1') });
    expect((await post('moved')).status).toBe(200);
    expect((await post('moved')).status).toBe(200);
    expect((await post('nonsense')).status).toBe(400);
    expect((await post('moved', 'NOPE')).status).toBe(404);
    expect(m.peek().sightings!.filter((s) => s.clusterId === 'K05')).toHaveLength(1);
  });

  it('volunteers see only moved/cleared with a time; coordinators see the real kind', async () => {
    const m = createMock();
    await m.handle({ method: 'POST', path: '/clusters/K05/sighting', body: { kind: 'eviction' }, ...as('volunteer') });
    const vol = (await get(m, '/runs', 'volunteer')) as RunsView;
    const k5 = vol.sightings!.find((s) => s.clusterId === 'K05')!;
    expect(k5.kind).toBe('moved'); // eviction is flattened
    expect(Object.keys(k5).sort()).toEqual(['at', 'clusterId', 'kind']);
    const co = (await get(m, '/board')) as BoardView;
    expect(co.sightings!.find((s) => s.clusterId === 'K05')!.kind).toBe('eviction');
  });

  it('need flags survive a post and reach the run for volunteers', async () => {
    const m = createMock();
    const open = m.peek().needs.find((n) => n.status === 'open' && n.shelterId.startsWith('S'))!;
    await m.handle({ method: 'POST', path: '/needs', ...as('shelter'), body: { id: open.id, shelterId: open.shelterId, requested: open.requested, flags: { ...open.flags, womanVolunteer: true, washShelterBlankets: true }, peopleTonight: open.peopleTonight, source: 'app' } });
    expect(m.peek().needs.find((n) => n.id === open.id)!.flags).toMatchObject({ womanVolunteer: true, washShelterBlankets: true });
    const vol = (await get(m, '/runs', 'volunteer')) as RunsView;
    const run = vol.runs.find((r) => r.needId === open.id);
    // Like the server, every run carries all five flags.
    expect(run?.flags).toMatchObject({ womanVolunteer: true, washShelterBlankets: true });
    expect(Object.keys(run!.flags!).sort()).toEqual(['elderly', 'wetNight', 'womanVolunteer', 'washShelterBlankets', 'womenChildren'].sort());
  });

  it('/feeds/current has alerts, occupancy and air', async () => {
    const f = (await get(createMock(), '/feeds/current', 'public')) as { alerts: unknown[]; occupancy: { reporting: number; total: number }; air: { aqi: number; asOf: string } };
    expect(f.alerts.length).toBeGreaterThan(0);
    expect(f.occupancy).toMatchObject({ reporting: 245, total: 383 });
    // one dated figure everywhere: the demo board must equal the official panel's last full night (16 Dec), never an invented number
    expect((f.occupancy as { reporting: number }).reporting).toBe(dusibStrip().latest?.reporting);
    expect(f.air.aqi).toBe(164);
  });

  it('/rescue-vans lists 13 unverified vans with no invented phone numbers', async () => {
    const r = (await get(createMock(), '/rescue-vans', 'public')) as { vans: { phone: string | null; verified: boolean }[] };
    expect(r.vans).toHaveLength(13);
    expect(r.vans.every((v) => v.phone === null && v.verified === false)).toBe(true);
  });

  it('DELETE /me forgets this volunteer and needs a session', async () => {
    const m = createMock();
    const need = m.peek().needs.find((n) => n.status === 'open' && (n.remaining.blanket ?? 0) >= 10)!;
    await m.handle({ method: 'POST', path: '/claims', ...as('volunteer', 'gone'), body: { claimId: 'c-gone', pointId: 'P1', needId: need.id, item: 'blanket', qty: 2 } });
    expect((await m.handle({ method: 'DELETE', path: '/me', ...as('public') })).status).toBe(401);
    expect((await m.handle({ method: 'DELETE', path: '/me', ...as('volunteer', 'gone') })).status).toBe(200);
    expect(m.peek().claims.find((c) => c.id === 'c-gone')!.volunteerId).toBe('deleted');
  });

  it('an ID refusal is a count with a time, no more', async () => {
    const m = createMock();
    await m.handle({ method: 'POST', path: '/refusals', body: { shelterId: 'S002' }, ...as('volunteer') });
    const b = (await get(m, '/board')) as BoardView;
    expect(b.idRefusals).toBe(1);
    expect(Object.keys(m.peek().refusals![0]!).sort()).toEqual(['at', 'shelterId']);
  });
});
