import { organiseServer, organiseServerReady, OrganiseError, type Ctx, type OrganiseServer } from '@/organise/server';
import type { OrganiseErrorCode } from '@/organise/server/errors';

/**
 * Organise service used by the screens. Two transports with one contract:
 * - in-app (default): calls the Organise backend running in-process (src/organise/server), saved on the device.
 *   Every rule (roles, verification gating, status changes, validation) runs there, not in the UI.
 * - HTTP: set EXPO_PUBLIC_ORGANISE_API_URL to call the REST API in docs/organise/API.md with the bearer token.
 */
export type OrganiseIdentity = { id: string; name: string } | null;
let identity: OrganiseIdentity = null;
let authToken: string | null = null;
export const bindOrganiseSession = (who: OrganiseIdentity, token: string | null = null) => {
  identity = who;
  authToken = token;
};

type Fn = (ctx: Ctx, ...a: never[]) => Promise<unknown>;
type Strip<F> = F extends (ctx: Ctx, ...args: infer A) => infer R ? (...args: A) => R : never;
type Endpoints = Omit<OrganiseServer, 'store'>;
type AdminKeys = Extract<keyof Endpoints, `admin${string}`>;
export type OrganiseClient = { [K in Exclude<keyof Endpoints, AdminKeys>]: Strip<Endpoints[K]> };
export type OrganiseAdminClient = { [K in AdminKeys]: Strip<Endpoints[K]> };

const LATENCY = 220;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const names = (admin: boolean) => Object.keys(organiseServer).filter((k) => k !== 'store' && k.startsWith('admin') === admin) as (keyof Endpoints)[];

function inApp<T>(admin: boolean): T {
  const call =
    (name: keyof Endpoints) =>
    async (...args: unknown[]) => {
      await organiseServerReady();
      await wait(LATENCY);
      // The in-app MM Admin is a development identity only; in production the role comes from the access token.
      const ctx: Ctx = admin ? { userId: 'MM-ADMIN-01', name: 'Mera Maidaan', admin: __DEV__ } : { userId: identity?.id ?? null, name: identity?.name };
      const fn = organiseServer[name] as unknown as Fn;
      return structuredClone(await fn(ctx, ...(args as never[])));
    };
  return Object.fromEntries(names(admin).map((n) => [n, call(n)])) as T;
}

// ---------- HTTP transport ----------
// Each endpoint is `POST {BASE}/organise/{name}` with `{ args: [...] }` (see docs/organise/API.md for the REST mapping).
const BASE = process.env.EXPO_PUBLIC_ORGANISE_API_URL;
function http<T>(admin: boolean): T {
  const call =
    (name: string) =>
    async (...args: unknown[]) => {
      let res: Response;
      try {
        res = await fetch(`${BASE}/organise/${admin ? 'admin/' : ''}${name}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
          body: JSON.stringify({ args }),
        });
      } catch {
        throw new OrganiseError('CONFLICT', 'Unable to reach the server. Check your connection.');
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = json?.error ?? {};
        throw new OrganiseError((e.code as OrganiseErrorCode) ?? 'CONFLICT', e.message ?? 'Request failed', e.fields);
      }
      return json.data;
    };
  return Object.fromEntries(names(admin).map((n) => [n, call(n)])) as T;
}

export const organise: OrganiseClient = BASE ? http(false) : inApp(false);
/** True when the Organise API is a real server (HTTP); false for the in-app backend. */
export const organiseIsRemote = !!BASE;
/** MM Admin console only. Never shown to ordinary users (the screen is gated, and the server checks the role). */
export const organiseAdmin: OrganiseAdminClient = BASE ? http(true) : inApp(true);
export const organiseReady = () => (BASE ? Promise.resolve() : organiseServerReady());

/** The MM Admin console is reachable in development builds, or for accounts the server marks as MM Admin. */
export const canSeeAdminConsole = () => __DEV__;

export { OrganiseError, isOrganiseError } from '@/organise/server';
export const errorText = (e: unknown) => (e instanceof OrganiseError ? e.message : 'Something went wrong. Try again.');
