import { createPublicKey, verify, type KeyObject } from 'node:crypto';

/** Who sent the request, from a verified mm-users access token. */
export type Caller = { userId: string; name: string; admin: boolean };
export type Verify = (token: string) => Promise<Caller | null>;

const LEEWAY = 30;
const CACHE_MS = 5 * 60_000;
/** An unknown key id refetches the keys at most this often, so random ids can't flood mm-users. */
const COOLDOWN_MS = 30_000;

const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>;

/** Trusts RS256 access tokens issued by mm-users, the same way mm-tournaments-backend does. Anything else is null. */
export function tokenVerifier(o: { jwksUrl: string; issuer?: string; audience?: string; fetchImpl?: typeof fetch; now?: () => number }): Verify {
  const now = o.now ?? Date.now;
  let keys = new Map<string, KeyObject>();
  let fetchedAt = 0;
  let loading: Promise<void> | null = null;

  const load = () =>
    (loading ??= (async () => {
      fetchedAt = now();
      const res = await (o.fetchImpl ?? fetch)(o.jwksUrl, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`JWKS answered ${res.status}`);
      const { keys: list } = (await res.json()) as { keys: { kty: string; kid: string; n: string; e: string }[] };
      keys = new Map(list.filter((k) => k.kty === 'RSA').map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]));
    })().finally(() => {
      loading = null;
    }));

  const keyFor = async (kid: string) => {
    const age = now() - fetchedAt;
    if (loading || age > CACHE_MS || (!keys.has(kid) && age > COOLDOWN_MS)) await load().catch((e) => console.error('mm-users keys could not be read:', e));
    return keys.get(kid);
  };

  return async (token) => {
    try {
      const [h, p, sig, extra] = token.split('.');
      if (!h || !p || !sig || extra !== undefined) return null;
      const head = part(h);
      if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
      const key = await keyFor(head.kid);
      if (!key || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(sig, 'base64url'))) return null;
      const c = part(p);
      const t = now() / 1000;
      const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
      if (c.iss !== (o.issuer ?? 'mm-users') || !aud.includes(o.audience ?? 'mm-apps') || c.token_type !== 'access') return null;
      if (typeof c.exp !== 'number' || c.exp + LEEWAY < t || (typeof c.nbf === 'number' && c.nbf - LEEWAY > t)) return null;
      if (typeof c.sub !== 'string' || !/^MM_[a-z0-9]{1,40}$/.test(c.sub)) return null;
      return { userId: c.sub, name: typeof c.name === 'string' ? c.name.slice(0, 80) : '', admin: Array.isArray(c.roles) && c.roles.includes('admin') };
    } catch {
      return null;
    }
  };
}
