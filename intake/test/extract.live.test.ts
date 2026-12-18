// Live Bedrock check. Skipped unless BEDROCK_LIVE=1 (needs AWS credentials with bedrock:InvokeModel).
//   BEDROCK_LIVE=1 npx vitest run intake/test/extract.live.test.ts
import { describe, it, expect } from 'vitest';
import { extractNeed, bedrockConverse } from '../src/extract.js';
import { FIXTURES } from './helpers.js';

describe.skipIf(process.env.BEDROCK_LIVE !== '1')('extractNeed against real Bedrock', () => {
  it('scores the fixtures and never invents a count', async () => {
    const converse = bedrockConverse();
    let right = 0;
    let invented = 0;
    const misses: string[] = [];
    for (const f of FIXTURES) {
      const r = await extractNeed(f.text, { converse });
      if (f.expect.ok) {
        const good = r.ok && Object.entries(f.expect.counts).every(([k, v]) => r.counts[k as keyof typeof r.counts] === v)
          && Object.keys(r.counts).length === Object.keys(f.expect.counts).length;
        if (good) right++; else misses.push(f.id);
      } else {
        if (!r.ok) right++; else { invented++; misses.push(`${f.id}(invented)`); }
      }
    }
    const acc = right / FIXTURES.length;
    console.info(`live accuracy (${process.env.BEDROCK_MODEL_ID ?? 'amazon.nova-lite-v1:0'}): ${(acc * 100).toFixed(1)}% of ${FIXTURES.length}; invented=${invented}; misses=${misses.join(',')}`);
    expect(invented).toBe(0);
    expect(acc).toBeGreaterThanOrEqual(0.8);
  }, 300_000);
});
