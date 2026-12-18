import { createApiClient, createRefresher } from '@/api/client';
import { createTokenStore, type KeyValueBackend } from '@/api/tokens';
import { isApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';

const USERS = 'http://users.test/v1';
const API = 'http://api.test/v1';

type Call = { url: string; init: RequestInit };
type Reply = { status: number; body?: unknown; raw?: string } | Error;

function setup(initial?: { accessToken: string; refreshToken: string }) {
  const m = new Map<string, string>();
  const backend: KeyValueBackend = {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v) => void m.set(k, v),
    remove: async (k) => void m.delete(k),
  };
  const tokens = createTokenStore(backend);
  const calls: Call[] = [];
  const queue: Reply[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const c = { url, init };
    calls.push(c);
    const r = queue.shift();
    if (!r) throw new Error('queue empty for ' + url);
    if (r instanceof Error) throw r;
    const text = r.raw ?? (r.body === undefined ? '' : JSON.stringify(r.body));
    return {
      status: r.status,
      ok: r.status >= 200 && r.status < 300,
      text: async () => text,
    } as Response;
  }) as unknown as typeof fetch;
  const onAuthLost = jest.fn();
  const refresh = createRefresher({ usersBaseUrl: USERS, tokens, fetchImpl, onAuthLost });
  const api = createApiClient({ baseUrl: API, tokens, refresh, fetchImpl });
  const ready = initial ? tokens.save(initial) : Promise.resolve();
  return { api, tokens, calls, queue, onAuthLost, ready, refresh };
}

const refreshOk = {
  status: 200,
  body: { data: { tokens: { accessToken: 'new', refreshToken: 'r2', expiresInSec: 3600 } } },
};
const unauth = { status: 401, body: { error: { code: 'UNAUTHORIZED', message: 'no' } } };

describe('api client', () => {
  it('unwraps {data}', async () => {
    const s = setup();
    s.queue.push({ status: 200, body: { data: { x: 1 } } });
    await expect(s.api.get('/me')).resolves.toEqual({ x: 1 });
  });

  it('a 2xx without {data} is a BAD_RESPONSE ApiError, not undefined', async () => {
    const s = setup();
    s.queue.push({ status: 200, body: { items: [] } });
    await expect(s.api.get('/tournaments')).rejects.toMatchObject({ code: 'BAD_RESPONSE', status: 200 });
  });

  it('builds query, skips undefined, sends headers', async () => {
    const s = setup({ accessToken: 'tok', refreshToken: 'r' });
    await s.ready;
    s.queue.push({ status: 200, body: { data: 1 } });
    await s.api.post('/x', { a: 1 }, { query: { q: 'a b', n: 2, b: true, u: undefined } });
    const c = s.calls[0]!;
    expect(c.url).toBe(`${API}/x?q=a%20b&n=2&b=true`);
    const h = c.init.headers as Record<string, string>;
    expect(h.Accept).toBe('application/json');
    expect(h['Content-Type']).toBe('application/json');
    expect(h.Authorization).toBe('Bearer tok');
    expect(c.init.body).toBe('{"a":1}');
  });

  it('throws ApiError from {error}', async () => {
    const s = setup();
    s.queue.push({
      status: 422,
      body: { error: { code: 'VALIDATION_ERROR', message: 'Check', fields: { fullName: 'Required' } } },
    });
    await expect(s.api.put('/me/profile', {})).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
      fields: { fullName: 'Required' },
    });
  });

  it('204 resolves undefined', async () => {
    const s = setup();
    s.queue.push({ status: 204 });
    await expect(s.api.delete('/x')).resolves.toBeUndefined();
  });

  it('network failure -> OfflineError', async () => {
    const s = setup();
    s.queue.push(new TypeError('Network request failed'));
    await expect(s.api.get('/x')).rejects.toBeInstanceOf(OfflineError);
  });

  it('non-JSON 502 -> ApiError HTTP_502', async () => {
    const s = setup();
    s.queue.push({ status: 502, raw: '<html>bad gateway</html>' });
    const e = await s.api.get('/x').catch((x) => x);
    expect(isApiError(e)).toBe(true);
    expect(e).toMatchObject({ status: 502, code: 'HTTP_502', message: 'Something went wrong on our side.' });
  });

  it('three concurrent 401s trigger exactly one refresh, then all retry with the new token', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, unauth, unauth, refreshOk, { status: 200, body: { data: 1 } }, { status: 200, body: { data: 2 } }, { status: 200, body: { data: 3 } });
    const res = await Promise.all([s.api.get('/a'), s.api.get('/b'), s.api.get('/c')]);
    expect(res).toHaveLength(3);
    const refreshCalls = s.calls.filter((c) => c.url.includes('/auth/token/refresh'));
    expect(refreshCalls).toHaveLength(1);
    expect(JSON.parse(refreshCalls[0]!.init.body as string)).toEqual({ refreshToken: 'r1' });
    const retries = s.calls.slice(4);
    expect(retries).toHaveLength(3);
    for (const c of retries) expect((c.init.headers as Record<string, string>).Authorization).toBe('Bearer new');
    expect(await s.tokens.load()).toEqual({ accessToken: 'new', refreshToken: 'r2' });
  });

  it('401 without a token (OTP_INVALID) never refreshes', async () => {
    const s = setup();
    s.queue.push({ status: 401, body: { error: { code: 'OTP_INVALID', message: 'bad' } } });
    await expect(s.api.post('/auth/otp/verify', {}, { auth: 'none' })).rejects.toMatchObject({ code: 'OTP_INVALID' });
    expect(s.calls.filter((c) => c.url.includes('/token/refresh'))).toHaveLength(0);
    expect(s.calls).toHaveLength(1);
  });

  it('refresh 401 clears tokens, calls onAuthLost once, throws the original error', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, unauth, { status: 401, body: { error: { code: 'TOKEN_INVALID', message: 'x' } } });
    const rs = await Promise.allSettled([s.api.get('/a'), s.api.get('/b')]);
    for (const r of rs) expect(r).toMatchObject({ status: 'rejected', reason: { code: 'UNAUTHORIZED' } });
    expect(s.onAuthLost).toHaveBeenCalledTimes(1);
    expect(await s.tokens.load()).toBeNull();
  });

  it('refresh network error keeps tokens and throws OfflineError', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, new TypeError('Network request failed'));
    await expect(s.api.get('/a')).rejects.toBeInstanceOf(OfflineError);
    expect(s.onAuthLost).not.toHaveBeenCalled();
    expect(await s.tokens.load()).toEqual({ accessToken: 'old', refreshToken: 'r1' });
  });

  it('refresh token only ever goes to the users base URL', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, refreshOk, { status: 200, body: { data: 1 } });
    await s.api.get('/a');
    const rc = s.calls.find((c) => (c.init.body as string | undefined)?.includes('r1'));
    expect(rc?.url.startsWith(USERS)).toBe(true);
    expect(s.calls.filter((c) => c.url.startsWith(API) && String(c.init.body ?? '').includes('r1'))).toHaveLength(0);
  });

  it('second 401 after retry is thrown, no refresh loop', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, refreshOk, unauth);
    await expect(s.api.get('/a')).rejects.toMatchObject({ status: 401 });
    expect(s.calls).toHaveLength(3);
  });

  it('refresh 429 keeps tokens, does not sign out, rethrows', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    s.queue.push(unauth, { status: 429, body: { error: { code: 'RATE_LIMITED', message: 'slow' } } });
    await expect(s.api.get('/a')).rejects.toMatchObject({ status: 429 });
    expect(s.onAuthLost).not.toHaveBeenCalled();
    expect(await s.tokens.load()).toEqual({ accessToken: 'old', refreshToken: 'r1' });
  });

  it('if the token changed since the request was sent, retries with the current token without refreshing', async () => {
    const s = setup({ accessToken: 'old', refreshToken: 'r1' });
    await s.ready;
    // First reply is a 401, but meanwhile another flow saved a newer token.
    s.queue.push(unauth, { status: 200, body: { data: 'ok' } });
    const p = s.api.get('/a');
    await s.tokens.save({ accessToken: 'newer', refreshToken: 'r9' });
    await expect(p).resolves.toBe('ok');
    expect(s.calls.filter((c) => c.url.includes('/token/refresh'))).toHaveLength(0);
    expect((s.calls[1]!.init.headers as Record<string, string>).Authorization).toBe('Bearer newer');
  });
});
