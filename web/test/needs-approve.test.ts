import { describe, expect, it } from 'vitest';
import { createMock } from '../src/mock';
import en from '../src/i18n/needs.en.json';
import hi from '../src/i18n/needs.hi.json';
import { APPROVE_MSG } from '../src/components/needs/ApproveNeed';
import type { BoardView } from '../src/types';

describe('coordinator approve', () => {
  it('demo backend: coordinator only, unknown need 404, flag cleared', async () => {
    const m = createMock();
    const board = async () => (await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' })).body as BoardView;
    const target = (await board()).needs[0]!;
    for (const role of ['volunteer', 'shelter', 'public'] as const) {
      expect((await m.handle({ method: 'POST', path: `/needs/${target.id}/approve`, role, userId: 'x', body: {} })).status).toBe(403);
    }
    expect((await m.handle({ method: 'POST', path: '/needs/nope/approve', role: 'coordinator', userId: 'c', body: {} })).status).toBe(404);
    expect((await m.handle({ method: 'POST', path: `/needs/${target.id}/approve`, role: 'coordinator', userId: 'c', body: {} })).status).toBe(200);
    expect((await board()).needs.find((n) => n.id === target.id)?.needsReview).toBeFalsy();
  });

  it('every outcome has a message in both languages, one language per string', () => {
    for (const k of [...Object.values(APPROVE_MSG), 'n.ap_done_demo', 'n.ap_h', 'n.ap_why', 'n.ap_btn', 'n.ap_q', 'n.ap_body', 'n.ap_body_demo', 'n.ap_confirm', 'n.ap_cancel']) {
      expect((en as Record<string, string>)[k], k).toBeTruthy();
      expect((hi as Record<string, string>)[k], k).toBeTruthy();
      expect(/[\u0900-\u097F]/.test((en as Record<string, string>)[k]!), k).toBe(false);
    }
  });
});

import runsEn from '../src/i18n/runs.en.json';
import runsHi from '../src/i18n/runs.hi.json';
import { claimReasonKey } from '../src/components/runs/mine';

describe('claim refusal messages', () => {
  it('each API reason has its own distinct message in both languages', () => {
    const reasons = ['stock', 'need_filled', 'need_closed', 'duplicate', 'too_many_active', 'weird'];
    const keys = reasons.map(claimReasonKey);
    expect(new Set(keys).size).toBe(reasons.length);
    for (const k of keys) {
      expect((runsEn as Record<string, string>)[k], k).toBeTruthy();
      expect((runsHi as Record<string, string>)[k], k).toBeTruthy();
    }
    expect((runsEn as Record<string, string>)['rn.claim_too_many_active']).toContain('3');
  });
  it('demo backend refuses a fourth active run with too_many_active', async () => {
    const m = createMock();
    const r = (await m.handle({ method: 'GET', path: '/runs', role: 'volunteer', userId: 'v' })).body as { runs: { pointId: string; needId: string; item: string; qty: number }[] };
    const picks = r.runs.filter((x, i, a) => a.findIndex((y) => y.needId === x.needId && y.item === x.item) === i).slice(0, 4);
    const out: number[] = []; let reason = '';
    for (const [i, p] of picks.entries()) {
      const res = await m.handle({ method: 'POST', path: '/claims', role: 'volunteer', userId: 'v', body: { claimId: `c${i}`, pointId: p.pointId, needId: p.needId, item: p.item, qty: 1 } });
      out.push(res.status); if (res.status === 409) reason = (res.body as { reason: string }).reason;
    }
    expect(picks).toHaveLength(4);
    expect(out.slice(0, 3).every((x) => x < 300)).toBe(true);
    expect(out[3]).toBe(409);
    expect(reason).toBe('too_many_active');
  });
});
