// Who is calling. In AWS the HTTP API's Cognito JWT authorizer has already verified the
// token; we only read its claims. Locally (DEV_AUTH=1 and nothing else) the x-dev-* headers
// stand in for a signed-in user. They are ignored everywhere else, so a forged header in
// production does nothing.
//
// Claims used (all opaque ids, no personal data):
//   cognito:groups      coordinator | volunteer | shelter | point (array, or "[a b]" string)
//   sub                 Cognito user id, used as volunteerId
//   custom:shelterId    the shelter a caretaker account belongs to
//   custom:pointId      the collection point a point account belongs to
import type { APIGatewayProxyEventV2, APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';

export const ROLES = ['coordinator', 'volunteer', 'shelter', 'point'] as const;
export type Role = (typeof ROLES)[number];

export interface Principal {
  sub: string;
  roles: Role[];
  shelterId?: string;
  pointId?: string;
}

const isRole = (s: string): s is Role => (ROLES as readonly string[]).includes(s);
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const cleanId = (v: unknown): string | undefined => (typeof v === 'string' && ID_RE.test(v) ? v : undefined);

/** API Gateway passes array claims as a string like "[coordinator volunteer]". */
export function parseGroups(raw: unknown): Role[] {
  let parts: string[] = [];
  if (Array.isArray(raw)) parts = raw.map(String);
  else if (typeof raw === 'string') parts = raw.replace(/^\[|\]$/g, '').split(/[\s,]+/);
  return [...new Set(parts.map((p) => p.trim().replace(/^"|"$/g, '')).filter(isRole))];
}

/**
 * Dev headers only on a developer machine: DEV_AUTH=1 and never inside Lambda
 * (AWS_LAMBDA_FUNCTION_NAME is always set there), so one wrong env var cannot turn
 * `x-dev-role: coordinator` into real access.
 */
export const devAuthEnabled = () => process.env.DEV_AUTH === '1' && !process.env.AWS_LAMBDA_FUNCTION_NAME;

/** Returns null for an anonymous caller (no token, or a token with no known group). */
export function principalFrom(event: APIGatewayProxyEventV2): Principal | null {
  const claims = (event as APIGatewayProxyEventV2WithJWTAuthorizer).requestContext?.authorizer?.jwt?.claims;
  if (claims && typeof claims.sub === 'string') {
    const roles = parseGroups(claims['cognito:groups']);
    if (!roles.length) return null;
    return {
      sub: claims.sub,
      roles,
      shelterId: cleanId(claims['custom:shelterId']),
      pointId: cleanId(claims['custom:pointId']),
    };
  }
  if (devAuthEnabled()) {
    const h = lowerHeaders(event.headers);
    const roles = parseGroups(h['x-dev-role'] ?? '');
    if (!roles.length) return null;
    return {
      // x-dev-user: the web app's per-device id (web/src/api.ts), an alias of x-dev-sub.
      sub: cleanId(h['x-dev-sub']) ?? cleanId(h['x-dev-user']) ?? `dev-${roles[0]}`,
      roles,
      shelterId: cleanId(h['x-dev-shelter']),
      pointId: cleanId(h['x-dev-point']),
    };
  }
  return null;
}

export function hasAnyRole(p: Principal | null, allowed: readonly Role[]): boolean {
  return !!p && p.roles.some((r) => allowed.includes(r));
}

function lowerHeaders(h: APIGatewayProxyEventV2['headers'] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h ?? {})) if (typeof v === 'string') out[k.toLowerCase()] = v;
  return out;
}
