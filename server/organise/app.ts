import { randomUUID } from 'node:crypto';
import { UPLOAD_LIMITS } from '@/organise/config';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { isOrganiseError, OrganiseError } from '@/organise/server/errors';
import { minePart, takeIn } from '@/organise/server/move';
import { createStore, STORE_VERSION, type StoreData } from '@/organise/server/store';
import type { Caller, Verify } from './auth';
import type { Db } from './db';
import type { PgDb } from './pgdb';

type AnyDb = Db | PgDb;
import { createFiles, sniff } from './files';

const HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  // The bearer token is the only credential (no cookies), so any web page may call.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '600',
};
const MAX_JSON = 2 * 1024 * 1024;
/** Calls a minute: per player, or per address when signed out. Uploads an hour. */
const PER_MINUTE = { player: 300, guest: 120 };
const UPLOADS_PER_HOUR = 80;

export type AppOptions = {
  db: AnyDb;
  verify: Verify;
  /** The address phones use, when a proxy changes it. Otherwise the one the request came to. */
  publicUrl?: string;
  /** Development: a phone may bring the tournaments it saved before this server existed, as they are. */
  allowMove?: boolean;
  now?: () => number;
};

/** The Organise rules (src/organise/server) for everyone, over HTTP. See docs/organise/API.md. */
export function createApp(o: AppOptions) {
  const now = o.now ?? Date.now;
  const store = createStore({ now });
  const saved = o.db.get('data');
  if (saved) {
    const data = JSON.parse(saved) as StoreData;
    if (data.version !== STORE_VERSION) throw new Error(`The saved data is version ${data.version}, this server needs ${STORE_VERSION}.`);
    store.data = data;
  }
  let last = JSON.stringify(store.data);
  const save = async () => {
    const next = JSON.stringify(store.data);
    if (next === last) return;
    await o.db.set('data', next);
    last = next;
  };
  let changed = false;
  const server = createOrganiseServer({ store, onChange: () => (changed = true), adminIds: () => store.data.admins ?? [] });
  const names = new Set(Object.keys(server).filter((k) => k !== 'store'));
  const files = createFiles(o.db, o.db.secret(), now);

  /** One call at a time: it is saved before it is answered, and a refused one leaves nothing half done. */
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(async () => {
      changed = false;
      try {
        const out = await fn();
        if (changed) await save();
        return structuredClone(out);
      } catch (e) {
        store.data = JSON.parse(last) as StoreData;
        throw e;
      }
    });
    queue = run.catch(() => {});
    return run;
  };

  const seen = new Map<string, { n: number; until: number }>();
  const limit = (key: string, max: number, ms: number) => {
    const t = now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
    const cur = seen.get(key);
    const row = cur && cur.until > t ? cur : { n: 0, until: t + ms };
    row.n += 1;
    seen.set(key, row);
    if (row.n > max) throw new OrganiseError('RATE_LIMITED', 'Too many requests. Wait a minute and try again.');
  };

  const ok = (data: unknown) => new Response(JSON.stringify({ data: data ?? null }), { headers: HEADERS });
  const fail = (status: number, code: string, message: string, fields?: Record<string, string>) =>
    new Response(JSON.stringify({ error: { code, message, ...(fields && { fields }) } }), { status, headers: HEADERS });

  const body = async (req: Request): Promise<Record<string, unknown>> => {
    const text = await req.text();
    if (text.length > MAX_JSON) throw new OrganiseError('VALIDATION', 'That is too much to send at once.');
    try {
      const j: unknown = JSON.parse(text);
      if (j && typeof j === 'object' && !Array.isArray(j)) return j as Record<string, unknown>;
    } catch {
      // Falls through.
    }
    throw new OrganiseError('VALIDATION', 'The request could not be read.');
  };

  const upload = async (req: Request, who: Caller, base: string) => {
    limit(`up:${who.userId}`, UPLOADS_PER_HOUR, 3_600_000);
    const part = ((await req.formData().catch(() => null)) as { get(k: string): File | string | null } | null)?.get('file');
    if (!part || typeof part === 'string') throw new OrganiseError('VALIDATION', 'Choose a file.', { file: 'required' });
    if (!part.size || part.size > UPLOAD_LIMITS.maxBytes) throw new OrganiseError('VALIDATION', 'Files must be under 10 MB.', { file: 'size' });
    const bytes = new Uint8Array(await part.arrayBuffer());
    const mimeType = sniff(bytes);
    if (!mimeType) throw new OrganiseError('VALIDATION', 'Upload a PDF, JPG, PNG or WebP file.', { file: 'type' });
    const id = `file_${randomUUID().replaceAll('-', '')}`;
    await o.db.addFile({ id, name: part.name.slice(0, 120) || 'file', mimeType, sizeBytes: bytes.length, body: bytes }, who.userId, now());
    return { uri: files.link(base, id), mimeType, sizeBytes: bytes.length };
  };

  const route = async (req: Request, ip: string): Promise<Response> => {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    if (url.pathname === '/health') return ok('ok');
    const path = url.pathname.replace(/^\/v1/, '');
    const base = `${(o.publicUrl ?? url.origin).replace(/\/+$/, '')}${url.pathname.startsWith('/v1/') ? '/v1' : ''}`;

    if (req.method === 'GET' && path.startsWith('/organise/files/')) {
      const id = files.opened(req.url);
      const f = id ? await o.db.file(id) : null;
      if (!f) return fail(404, 'NOT_FOUND', 'This file isn’t available.');
      return new Response(f.body as BodyInit, {
        headers: {
          'Content-Type': f.mimeType,
          'Cache-Control': 'private, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
    const m = /^\/organise\/(admin\/)?(\w+)$/.exec(path);
    if (req.method !== 'POST' || !m) return fail(404, 'NOT_FOUND', 'Not found.');

    // A token that is sent must be good: a wrong one is 401, so the app renews it, and never a guest.
    const sent = /^bearer (.+)$/i.exec(req.headers.get('authorization') ?? '');
    const who = sent ? await o.verify(sent[1]!) : null;
    if (sent && !who) return fail(401, 'UNAUTHORIZED', 'Log in to continue.');
    limit(who ? `p:${who.userId}` : `g:${ip}`, who ? PER_MINUTE.player : PER_MINUTE.guest, 60_000);

    const [, admin, name] = m as unknown as [string, string | undefined, string];
    if (!admin && name === 'files') {
      if (!who) return fail(401, 'UNAUTHORIZED', 'Log in to continue.');
      return ok(await upload(req, who, base));
    }
    if (!admin && name === 'move') {
      if (!who) return fail(401, 'UNAUTHORIZED', 'Log in to continue.');
      if (!o.allowMove) return fail(404, 'NOT_FOUND', 'Not found.');
      const given = files.incoming((await body(req)).data) as StoreData;
      return ok(
        await inTurn(async () => {
          const n = takeIn(store.data, minePart(given, who.userId), who.userId);
          changed = true;
          return n;
        }),
      );
    }

    if (!names.has(name) || name.startsWith('admin') !== !!admin) return fail(404, 'NOT_FOUND', 'Not found.');
    if (admin && !who) return fail(401, 'UNAUTHORIZED', 'Log in to continue.');
    if (admin && !who!.admin) return fail(403, 'FORBIDDEN', 'Only Mera Maidaan admins can do this.');
    const { args = [] } = await body(req);
    if (!Array.isArray(args) || args.length > 10) return fail(422, 'VALIDATION', 'The request could not be read.');
    // Ids are looked up in plain objects: "constructor" is not one.
    if (args.some((a) => typeof a === 'string' && a in {})) return fail(404, 'NOT_FOUND', 'Not found.');
    const clean = files.incoming(args) as unknown[];
    const ctx: Ctx = { userId: who?.userId ?? null, name: who?.name || undefined, admin: !!admin && !!who?.admin };
    const out = await inTurn(async () => {
      if (ctx.admin && !store.data.admins?.includes(ctx.userId!)) {
        (store.data.admins ??= []).push(ctx.userId!);
        changed = true;
      }
      const fn = (server as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[name]!;
      // These two take no caller: everyone sees the same.
      return fn.length === 0 ? fn() : fn(ctx, ...clean);
    });
    return ok(files.outgoing(out, base));
  };

  return {
    fetch: async (req: Request, ip = ''): Promise<Response> => {
      try {
        return await route(req, ip);
      } catch (e) {
        if (isOrganiseError(e)) return fail(e.status, e.code, e.message, e.fields);
        console.error(new URL(req.url).pathname, e);
        return fail(500, 'SERVER_ERROR', 'Something went wrong on our side.');
      }
    },
  };
}
