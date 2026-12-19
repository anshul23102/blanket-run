// Token cards: a 6-character code printed on a shelter's card and posters (e.g. BR-7K3M9Q).
// Shared by the HTTP API (GET /tokens/{code}) and the Telegram bot (/start <code>).
//
// The code is HMAC-SHA256(secret, shelterId): shelter ids are public, so an unkeyed hash could be
// computed by anyone. The secret lives in SSM (/blanket-run/token-key, SecureString); Lambdas read
// it once per container (loadTokenKey). TOKEN_KEY (env) is for tests and local dev only, and a
// Lambda with no key refuses to mint or check codes. Cards are revocable: a `TOKEN#<code>` item
// with revoked=true makes the code resolve to nothing (rotate the key to invalidate all of them).
import { createHmac } from 'node:crypto';
import type { Shelter } from '../../core/src/types.js';

// No 0/O/1/I: the code is read aloud and copied by hand. 32 symbols, so a byte maps without bias.
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TOKEN_LENGTH = 6;
export const TOKEN_RE = /^BR-[A-HJ-NP-Z2-9]{6}$/;
export const TOKEN_KEY_PARAM = '/blanket-run/token-key';

const DEV_KEY = 'blanket-run-dev-token-key-not-a-secret';
let loadedKey: string | undefined;

/** The HMAC key: loaded from SSM, else TOKEN_KEY, else a fixed dev key outside Lambda. */
export function tokenKey(): string {
  const k = process.env.TOKEN_KEY || loadedKey;
  if (k) return k;
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) throw new Error('token key not configured');
  return DEV_KEY;
}

/** Reads the key from SSM once per container (no-op when TOKEN_KEY is set or already loaded). */
export async function loadTokenKey(param = process.env.TOKEN_KEY_PARAM ?? TOKEN_KEY_PARAM): Promise<void> {
  if (process.env.TOKEN_KEY || loadedKey) return;
  const { SSMClient, GetParameterCommand } = await import('@aws-sdk/client-ssm');
  const r = await new SSMClient({}).send(new GetParameterCommand({ Name: param, WithDecryption: true }));
  loadedKey = r.Parameter?.Value || undefined;
  if (!loadedKey && process.env.AWS_LAMBDA_FUNCTION_NAME) throw new Error('token key parameter is empty');
}

/** Short code printed on a shelter's token card, e.g. BR-7K3M9Q. */
export function tokenForShelter(shelterId: string, key: string = tokenKey()): string {
  const h = createHmac('sha256', key).update(`shelter:${shelterId}`).digest();
  let code = '';
  for (let i = 0; i < TOKEN_LENGTH; i++) code += TOKEN_ALPHABET[h[i]! % TOKEN_ALPHABET.length];
  return `BR-${code}`;
}

/** Normalises user input ("br-7k3m9q ", "BR7K3M9Q") to the printed form, or null. */
export function normaliseToken(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/^BR-?/, 'BR-');
  return TOKEN_RE.test(s) ? s : null;
}

/** Revocation list: a code is valid unless someone revoked it. */
export interface TokenStore {
  isRevoked(code: string): Promise<boolean>;
  revoke(code: string): Promise<void>;
  unrevoke(code: string): Promise<void>;
}

export function createMemoryTokenStore(): TokenStore {
  const revoked = new Set<string>();
  return {
    isRevoked: async (c) => revoked.has(c),
    revoke: async (c) => { revoked.add(c); },
    unrevoke: async (c) => { revoked.delete(c); },
  };
}

/** TOKEN#<code> / META {revoked: true}. */
export function createDynamoTokenStore(
  client: import('@aws-sdk/lib-dynamodb').DynamoDBDocumentClient,
  table: string,
): TokenStore {
  const key = (code: string) => ({ PK: `TOKEN#${code}`, SK: 'META' });
  return {
    async isRevoked(code) {
      const { GetCommand } = await import('@aws-sdk/lib-dynamodb');
      const r = await client.send(new GetCommand({ TableName: table, Key: key(code) }));
      return r.Item?.revoked === true;
    },
    async revoke(code) {
      const { PutCommand } = await import('@aws-sdk/lib-dynamodb');
      await client.send(new PutCommand({ TableName: table, Item: { ...key(code), entity: 'token', revoked: true } }));
    },
    async unrevoke(code) {
      const { DeleteCommand } = await import('@aws-sdk/lib-dynamodb');
      await client.send(new DeleteCommand({ TableName: table, Key: key(code) }));
    },
  };
}

/** code -> shelter id over the bundled shelter list (built once per key), skipping revoked codes. */
export function createTokenResolver(
  shelters: Pick<Shelter, 'id'>[],
  store?: TokenStore,
): (raw: string) => string | null | Promise<string | null> {
  let builtFor = '';
  let byCode = new Map<string, string>();
  return (raw) => {
    const code = normaliseToken(raw);
    if (!code) return null;
    const key = tokenKey();
    if (builtFor !== key) {
      byCode = new Map(shelters.map((s) => [tokenForShelter(s.id, key), s.id]));
      builtFor = key;
    }
    const id = byCode.get(code) ?? null;
    if (!id || !store) return id;
    return store.isRevoked(code).then((r) => (r ? null : id));
  };
}
