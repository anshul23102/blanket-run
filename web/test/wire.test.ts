import { describe, expect, it } from 'vitest';
import { wireBody } from '../src/wire';

const need = { id: 'n1', shelterId: 'S1', requested: { blanket: 5 }, remaining: { blanket: 5 }, flags: { womenChildren: false, elderly: false, wetNight: true }, peopleTonight: 9, source: 'app' };

describe('wireBody (web write -> real API shape)', () => {
  it('maps a need to { counts, source app|token } with no unknown keys', () => {
    expect(wireBody({ kind: 'need', body: need }, false)).toEqual({ id: 'n1', shelterId: 'S1', counts: { blanket: 5 }, flags: need.flags, peopleTonight: 9, source: 'app' });
    expect((wireBody({ kind: 'need', body: { ...need, id: undefined, source: 'telegram' } }, false) as { source: string; id?: string })).toMatchObject({ source: 'app' });
    expect((wireBody({ kind: 'need', body: { ...need, source: 'token' } }, false) as { source: string }).source).toBe('token');
  });
  it('leaves demo mode, other writes and already-mapped bodies alone', () => {
    expect(wireBody({ kind: 'need', body: need }, true)).toBe(need);
    const claim = { claimId: 'c', pointId: 'P1' };
    expect(wireBody({ kind: 'claim', body: claim }, false)).toBe(claim);
    const mapped = { shelterId: 'S1', counts: { blanket: 1 } };
    expect(wireBody({ kind: 'need', body: mapped }, false)).toBe(mapped);
  });
});
