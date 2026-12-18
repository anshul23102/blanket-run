import { it, expect } from 'vitest';
import { repo, id, baseNeed } from './helpers.js';

it('50 parallel claims for 10 blankets: exactly 10 win, stock 0, need 90', async () => {
  const pointId = id('P');
  await repo.putStock(pointId, { blanket: 10 });
  const need = await repo.upsertNeed(baseNeed(id('S'), 100));
  const now = new Date();

  const results = await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      repo.claim({ claimId: id(`C${i}`), volunteerId: `v${i}`, pointId, needId: need.id, item: 'blanket', qty: 1, now })),
  );

  const won = results.filter((r) => r.ok).length;
  const stock = (await repo.getStock(pointId))!.available.blanket;
  const remaining = (await repo.getNeed(need.id))!.remaining.blanket;
  console.log(`race: ${results.length} attempts, ${won} won, stock ${stock}`);

  expect(won).toBe(10);
  expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.reason === 'stock')).toBe(true);
  expect(stock).toBe(0);
  expect(remaining).toBe(90);
});
