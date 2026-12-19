import { organiseApi, type ApiClient } from '@/api/client';
import { ApiError } from '@/api/errors';
import { tokenStore } from '@/api/tokens';
import { DEMO_TOKEN, DEMO_USER } from '@/mocks/demoUser';
import { OfflineError } from '@/data/DataService';
import { organiseServer, organiseServerReady, OrganiseError, type Ctx, type OrganiseServer } from '@/organise/server';
import { ORGANISE_ERRORS, type OrganiseErrorCode } from '@/organise/server/errors';
import type { FileRef } from '@/organise/types';
import { moveOnce } from './organiseMove';
import { uploadPart } from './uploadPart';

/**
 * Organise service used by the screens. Two transports with one contract:
 * - HTTP (default): the shared server (server/organise), with the signed-in player's access token. One organiser's
 *   tournament is then seen by everyone. EXPO_PUBLIC_ORGANISE_API_URL changes its address.
 * - in-app (EXPO_PUBLIC_ORGANISE_API_URL=device, and tests): the same rules (src/organise/server) in-process, saved on the device.
 * Every rule (roles, verification gating, status changes, validation) runs in the server, not in the UI.
 */
export type OrganiseIdentity = { id: string; name: string } | null;
let identity: OrganiseIdentity = null;
export const bindOrganiseSession = (who: OrganiseIdentity) => {
  identity = who;
};

type Fn = (ctx: Ctx, ...a: never[]) => Promise<unknown>;
type Strip<F> = F extends (ctx: Ctx, ...args: infer A) => infer R ? (...args: A) => R : never;
type Endpoints = Omit<OrganiseServer, 'store'>;
type AdminKeys = Extract<keyof Endpoints, `admin${string}`>;
export type OrganiseClient = { [K in Exclude<keyof Endpoints, AdminKeys>]: Strip<Endpoints[K]> };
export type OrganiseAdminClient = { [K in AdminKeys]: Strip<Endpoints[K]> };

const names = (admin: boolean) => Object.keys(organiseServer).filter((k) => k !== 'store' && k.startsWith('admin') === admin) as (keyof Endpoints)[];

function inApp<T>(admin: boolean): T {
  const call =
    (name: keyof Endpoints) =>
    async (...args: unknown[]) => {
      await organiseServerReady();
      // The in-app MM Admin is a development identity only; in production the role comes from the access token.
      const ctx: Ctx = admin ? { userId: 'MM_admin01', name: 'Mera Maidaan', admin: __DEV__ } : { userId: identity?.id ?? null, name: identity?.name };
      const fn = organiseServer[name] as unknown as Fn;
      return structuredClone(await fn(ctx, ...(args as never[])));
    };
  return Object.fromEntries(names(admin).map((n) => [n, call(n)])) as T;
}

// ---------- HTTP transport ----------
const isRef = (x: object): x is FileRef => 'uri' in x && 'mimeType' in x && 'sizeBytes' in x;
/** Photos and papers still on the phone go up first; the call then carries the server's link. `lose`: one that is gone becomes null. */
async function uploaded(api: ApiClient, x: unknown, lose = false): Promise<unknown> {
  if (Array.isArray(x)) return Promise.all(x.map((y) => uploaded(api, y, lose)));
  if (!x || typeof x !== 'object') return x;
  if (isRef(x)) {
    if (/^(https?|data):/.test(x.uri)) return x;
    try {
      const form = new FormData();
      form.append('file', await uploadPart(x.uri), x.name);
      return { ...x, ...(await api.post<Pick<FileRef, 'uri' | 'mimeType' | 'sizeBytes'>>('/organise/files', form)) };
    } catch (e) {
      if (lose && !(e instanceof OfflineError)) return null;
      throw e;
    }
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x)) out[k] = await uploaded(api, v, lose);
  return out;
}

const asOrganiseError = (e: unknown): unknown => {
  if (e instanceof OfflineError) return new OrganiseError('CONFLICT', 'Unable to reach the server. Check your connection.');
  if (e instanceof ApiError) return new OrganiseError(e.code in ORGANISE_ERRORS ? (e.code as OrganiseErrorCode) : 'CONFLICT', e.message, e.fields);
  return e;
};

// Each endpoint is `POST {BASE}/organise/{name}` with `{ args: [...] }` (docs/organise/API.md). The server takes who is
// calling from the access token; `api` renews an ended one.
function http<T>(api: ApiClient, admin: boolean): T {
  const call =
    (name: string) =>
    async (...args: unknown[]) => {
      try {
        if (identity) await moveOnce(api, identity.id, (x, lose) => uploaded(api, x, lose));
        return await api.post(`/organise/${admin ? 'admin/' : ''}${name}`, { args: await uploaded(api, args) });
      } catch (e) {
        throw asOrganiseError(e);
      }
    };
  return Object.fromEntries(names(admin).map((n) => [n, call(n)])) as T;
}

// ---------- sample data beside the server ----------
/** The sample player's login is known only to this phone, so everything they organise stays here. */
export const isSamplePlayer = () => tokenStore.peekAccess() === DEMO_TOKEN;
/** The sample organisers: Arun (the sample player) and Anand. */
const SAMPLE_PEOPLE: readonly string[] = [DEMO_USER.id, 'MM_551204'];
const sampleTournament = (id: unknown) => typeof id === 'string' && SAMPLE_PEOPLE.includes(organiseServer.store.data.tournaments[id]?.createdBy ?? '');
/** An entry this player made in a sample tournament. */
const sampleEntry = (id: unknown) => typeof id === 'string' && !!identity && organiseServer.store.data.entries[id]?.captainId === identity.id;

/**
 * The sample-data branch: real tournaments come from the server, and the sample ones on the phone are shown with them.
 * - A real login (or a guest) uses the server; only what is done in a sample tournament stays on the phone.
 * - The sample player uses the phone, and sees the server's published tournaments as a guest does.
 */
function withSamples(server: OrganiseClient, phone: OrganiseClient): OrganiseClient {
  type Calls = Record<string, (...a: unknown[]) => Promise<unknown>>;
  const on = { server: server as unknown as Calls, phone: phone as unknown as Calls };
  const pick =
    (name: string) =>
    async (...args: unknown[]) => {
      await organiseServerReady();
      const here = sampleTournament(args[0]) || sampleEntry(args[0]);
      const real = typeof args[0] === 'string' && args[0].startsWith('trn_') && !(args[0] in organiseServer.store.data.tournaments);
      return (here || (isSamplePlayer() && !real) ? on.phone : on.server)[name]!(...args);
    };
  const both = Object.fromEntries(names(false).map((n) => [n, pick(n)])) as unknown as OrganiseClient;
  return {
    ...both,
    publishedTournaments: async () => {
      const [real, sample] = await Promise.all([server.publishedTournaments().catch(() => []), phone.publishedTournaments()]);
      return [...real, ...sample.filter((t) => sampleTournament(t.id))];
    },
    myEntries: async () => {
      const sample = await phone.myEntries();
      return isSamplePlayer() ? sample : [...(await server.myEntries()), ...sample.filter((e) => sampleTournament(e.tournamentId))];
    },
    myTournaments: async () => {
      const sample = await phone.myTournaments();
      return isSamplePlayer() ? sample : [...(await server.myTournaments()), ...sample.filter((t) => sampleTournament(t.id))];
    },
  };
}
/** MM Admin: the sample player checks the sample organisations, an admin login the real ones. */
function adminWithSamples(server: OrganiseAdminClient, phone: OrganiseAdminClient): OrganiseAdminClient {
  const call = (n: keyof OrganiseAdminClient) => (...args: unknown[]) => ((isSamplePlayer() ? phone : server)[n] as (...a: unknown[]) => Promise<unknown>)(...args);
  return Object.fromEntries(names(true).map((n) => [n, call(n as keyof OrganiseAdminClient)])) as unknown as OrganiseAdminClient;
}

export const organise: OrganiseClient = organiseApi ? withSamples(http(organiseApi, false), inApp(false)) : inApp(false);
/** True when the Organise API is a real server (HTTP); false for the in-app backend. */
export const organiseIsRemote = !!organiseApi;
/** MM Admin console only. Never shown to ordinary users (the screen is gated, and the server checks the role). */
export const organiseAdmin: OrganiseAdminClient = organiseApi ? adminWithSamples(http(organiseApi, true), inApp(true)) : inApp(true);
export const organiseReady = () => (organiseApi ? Promise.resolve() : organiseServerReady());

/** The signed-in account's MM Admin role, read from its access token only to show the console. The server checks it on every call. */
const hasAdminRole = () => {
  try {
    const claims = tokenStore.peekAccess()!.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(claims)) as { roles?: string[] }).roles?.includes('admin') ?? false;
  } catch {
    return false;
  }
};
/** The MM Admin console: for MM Admin accounts. With Organise on the phone itself, development builds only. */
export const canSeeAdminConsole = () => (organiseApi && !isSamplePlayer() ? hasAdminRole() : __DEV__);

export { OrganiseError, isOrganiseError } from '@/organise/server';
export const errorText = (e: unknown) => (e instanceof OrganiseError ? e.message : 'Something went wrong. Try again.');
