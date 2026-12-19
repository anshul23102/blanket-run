// H2: nothing a person typed (message text, phone numbers, names, chat ids) reaches the API logs,
// even when a handler fails with an error whose message echoes it.
import { describe, it, expect } from 'vitest';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { createHandler, createMemoryClusterStore, type Deps } from '../src/http.js';
import { createMemoryTokenStore } from '../src/tokens.js';
import { createFakeRepo } from './fakes/fake-repo.js';

const SECRETS = ['9876543210', 'Ramesh Kumar', '30 kambal', '555123456'];

function ev(method: string, path: string, body?: unknown): APIGatewayProxyEventV2 {
  const [rawPath, rawQueryString = ''] = path.split('?');
  return {
    version: '2.0', routeKey: '$default', rawPath, rawQueryString, headers: { 'content-type': 'application/json' },
    queryStringParameters: rawQueryString ? Object.fromEntries(new URLSearchParams(rawQueryString)) : undefined,
    body: body === undefined ? undefined : JSON.stringify(body), isBase64Encoded: false,
    requestContext: { accountId: 'l', apiId: 'l', domainName: 'l', domainPrefix: 'l', http: { method, path: rawPath, protocol: 'HTTP/1.1', sourceIp: '1.1.1.1', userAgent: 't' }, requestId: 'r', routeKey: '$default', stage: '$default', time: '', timeEpoch: 0 },
  } as APIGatewayProxyEventV2;
}

describe('API logs carry no personal data', () => {
  it('a failing handler and odd requests log only route, status and error class', async () => {
    const lines: string[] = [];
    const rec = (m: string, x?: Record<string, unknown>) => { lines.push(JSON.stringify({ m, ...x })); };
    const now = new Date('2026-12-18T15:30:00Z');
    const deps: Deps = {
      repo: createFakeRepo(() => now), shelters: [], points: [], clusters: createMemoryClusterStore([]),
      getNight: async () => { throw new Error('failed for Ramesh Kumar 9876543210 said 30 kambal chat 555123456'); },
      now: () => now, logger: { info: rec, warn: rec, error: rec }, tokens: createMemoryTokenStore(),
    };
    const handle = createHandler(deps);
    const res = await handle(ev('GET', '/night?phone=9876543210&name=Ramesh%20Kumar'));
    expect(res.statusCode).toBe(500);
    await handle(ev('POST', '/needs', { note: '30 kambal', phone: '9876543210', name: 'Ramesh Kumar' }));
    await handle(ev('GET', '/shelters/555123456/view?name=Ramesh%20Kumar'));
    const all = lines.join('\n');
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const s of SECRETS) expect(all).not.toContain(s);
    expect(all).toContain('errorName');
  });
});
