import { apiConfig } from './config';
import { ApiError } from './errors';
import { tokenStore, type TokenStore } from './tokens';
import type { RefreshResponse } from './types';
import { OfflineError } from '@/data/DataService';

export type RequestOptions = {
  query?: Record<string, string | number | boolean | undefined>;
  auth?: 'optional' | 'none';
};

export type ApiClient = {
  get<T>(path: string, o?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, o?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, o?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, o?: RequestOptions): Promise<T>;
  delete<T>(path: string, o?: RequestOptions): Promise<T>;
};

const GENERIC = 'Something went wrong on our side.';

function buildUrl(base: string, path: string, query?: RequestOptions['query']): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined) continue;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  }
  return `${base}${path}${parts.length ? `?${parts.join('&')}` : ''}`;
}

/** One raw HTTP round trip: network/timeout -> OfflineError, envelope -> data or ApiError. */
async function send<T>(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  url: string,
  method: string,
  body: unknown,
  token: string | null,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  // A photo upload: fetch writes the multipart header itself, and it gets longer than a JSON call.
  const form = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), form ? timeoutMs * 4 : timeoutMs);
  let res: Response;
  let text: string;
  try {
    res = await fetchImpl(url, {
      method,
      headers,
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
    text = res.status === 204 ? '' : await res.text();
  } catch {
    throw new OfflineError();
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;
  let json: any;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (res.status >= 200 && res.status < 300) {
    // Every backend success is {"data": …}; anything else would hand typed callers `undefined`.
    if (json && typeof json === 'object' && 'data' in json) return json.data as T;
    throw new ApiError(res.status, 'BAD_RESPONSE', GENERIC);
  }
  const err = json?.error;
  if (err && typeof err.code === 'string') {
    const e = new ApiError(res.status, err.code, String(err.message ?? GENERIC), err.fields);
    const wait = Number(res.headers?.get?.('Retry-After'));
    if (wait > 0) e.retryAfterSec = wait;
    throw e;
  }
  throw new ApiError(res.status, `HTTP_${res.status}`, GENERIC);
}

export function createRefresher(d: {
  usersBaseUrl: string;
  tokens: TokenStore;
  fetchImpl: typeof fetch;
  onAuthLost: () => void;
}): () => Promise<string | null> {
  let inflight: Promise<string | null> | null = null;

  async function run(): Promise<string | null> {
    const current = await d.tokens.load();
    if (!current) return null;
    try {
      const data = await send<RefreshResponse>(
        d.fetchImpl,
        15000,
        `${d.usersBaseUrl}/auth/token/refresh`,
        'POST',
        { refreshToken: current.refreshToken },
        null,
      );
      await d.tokens.save({ accessToken: data.tokens.accessToken, refreshToken: data.tokens.refreshToken });
      return data.tokens.accessToken;
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) {
        await d.tokens.clear();
        d.onAuthLost();
        return null;
      }
      throw e; // OfflineError, 5xx or 429: keep the session
    }
  }

  return () => {
    if (!inflight) {
      inflight = run().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}

export function createApiClient(d: {
  baseUrl: string;
  tokens: TokenStore;
  refresh: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): ApiClient {
  const fetchImpl = d.fetchImpl ?? globalFetch;
  const timeoutMs = d.timeoutMs ?? 15000;

  async function request<T>(method: string, path: string, body: unknown, o?: RequestOptions): Promise<T> {
    const url = buildUrl(d.baseUrl, path, o?.query);
    const useAuth = (o?.auth ?? 'optional') !== 'none';
    const token = useAuth ? d.tokens.peekAccess() : null;
    try {
      return await send<T>(fetchImpl, timeoutMs, url, method, body, token);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401 || !token) throw e;
      const current = d.tokens.peekAccess();
      const fresh = current && current !== token ? current : await d.refresh();
      if (!fresh) throw e;
      return send<T>(fetchImpl, timeoutMs, url, method, body, fresh);
    }
  }

  return {
    get: (p, o) => request('GET', p, undefined, o),
    post: (p, b, o) => request('POST', p, b, o),
    put: (p, b, o) => request('PUT', p, b, o),
    patch: (p, b, o) => request('PATCH', p, b, o),
    delete: (p, o) => request('DELETE', p, undefined, o),
  };
}

let authLostHandler: () => void = () => {};
export function setAuthLostHandler(fn: () => void): void {
  authLostHandler = fn;
}

const globalFetch = ((input: any, init?: any) => fetch(input, init)) as typeof fetch;
const refresh = createRefresher({
  usersBaseUrl: apiConfig.usersBaseUrl,
  tokens: tokenStore,
  fetchImpl: globalFetch,
  onAuthLost: () => authLostHandler(),
});

/** A server that trusts the same login as the others, with its own address. `token` replaces the stored one. */
export const createSessionClient = (baseUrl: string, token: () => string | null): ApiClient =>
  createApiClient({ baseUrl, refresh, tokens: { ...tokenStore, peekAccess: () => token() ?? tokenStore.peekAccess() } });

export const usersApi: ApiClient = createApiClient({ baseUrl: apiConfig.usersBaseUrl, tokens: tokenStore, refresh });
export const tournamentApi: ApiClient = createApiClient({ baseUrl: apiConfig.apiBaseUrl, tokens: tokenStore, refresh });
/** Null when Organise runs on the phone itself. */
export const organiseApi: ApiClient | null = apiConfig.organiseBaseUrl ? createApiClient({ baseUrl: apiConfig.organiseBaseUrl, tokens: tokenStore, refresh }) : null;

/** The users API as another login than the one signed in, for ending a saved login. */
export function usersApiAs(tokens: TokenStore): ApiClient {
  const refreshIt = createRefresher({ usersBaseUrl: apiConfig.usersBaseUrl, tokens, fetchImpl: globalFetch, onAuthLost: () => {} });
  return createApiClient({ baseUrl: apiConfig.usersBaseUrl, tokens, refresh: refreshIt });
}
