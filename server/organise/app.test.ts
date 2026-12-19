import { createSign, generateKeyPairSync } from 'node:crypto';
import { createOrganiseServer } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import { seedOrganise } from '../../src/organise/server/seed';
import { createApp } from './app';
import { tokenVerifier } from './auth';
import { openDb } from './db';
import { mockDb } from './mock';

let clock = new Date(2026, 11, 13, 10).getTime();
const now = () => clock;
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const verify = tokenVerifier({
  jwksUrl: 'http://keys',
  now,
  fetchImpl: (async () => Response.json({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k1' }] })) as unknown as typeof fetch,
});
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
const token = (sub: string, over: Record<string, unknown> = {}, key = rsa.privateKey, head: Record<string, unknown> = {}) => {
  const t = Math.floor(clock / 1000);
  const text = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({ iss: 'mm-users', aud: 'mm-apps', token_type: 'access', sub, name: sub, roles: [], iat: t, exp: t + 900, ...over })}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(key).toString('base64url')}`;
};
const ARUN = token('MM_482913', { name: 'Arun Thomas' });
const PLAYER = token('MM_player1', { name: 'Player' });
const ADMIN = token('MM_boss', { roles: ['admin'] });
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const B = 'http://10.0.0.5:8002/v1/organise';

function start(db = openDb(':memory:'), allowMove = true) {
  const app = createApp({ db, verify, now, allowMove });
  const call = async (name: string, tk: string | null, ...args: unknown[]) => {
    const r = await app.fetch(new Request(`${B}/${name}`, { method: 'POST', headers: tk ? { Authorization: `Bearer ${tk}` } : {}, body: JSON.stringify(name === 'move' ? { data: args[0] } : { args }) }));
    const j = (await r.json()) as { data?: any; error?: { code: string } };
    return { status: r.status, data: j.data, code: j.error?.code };
  };
  const upload = async (tk: string | null, bytes: Uint8Array) => {
    const form = new FormData();
    form.append('file', new Blob([bytes as BlobPart], { type: 'image/jpeg' }), 'a.jpg');
    const r = await app.fetch(new Request(`${B}/files`, { method: 'POST', headers: tk ? { Authorization: `Bearer ${tk}` } : {}, body: form }));
    return { status: r.status, data: ((await r.json()) as { data?: any }).data };
  };
  return { app, call, upload, db };
}
/** What Arun's phone saved before the server. */
async function phone() {
  const store = createStore({ now });
  await seedOrganise(createOrganiseServer({ store }));
  // Its pictures are sent first; here there are none.
  return JSON.parse(JSON.stringify(store.data, (_, v) => (v && typeof v === 'object' && 'uri' in v && !String(v.uri).startsWith('data:') ? null : v)));
}

describe('who is calling', () => {
  it('comes only from a good mm-users token', async () => {
    const { call } = start();
    expect((await call('listOrgTournaments', ARUN)).status).toBe(200);
    const t = Math.floor(clock / 1000);
    const bad = [
      token('MM_x', {}, other.privateKey),
      token('MM_x', { exp: t - 60 }),
      token('MM_x', { iss: 'else' }),
      token('MM_x', { aud: 'else' }),
      token('MM_x', { token_type: 'refresh' }),
      token('admin'),
      token('MM_x', {}, rsa.privateKey, { alg: 'none' }),
      token('MM_x', {}, rsa.privateKey, { kid: 'k2' }),
      'nonsense',
    ];
    for (const b of bad) expect(await call('listOrgTournaments', b)).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect((await call('listOrgTournaments', null)).status).toBe(401);
  });
  it('guests see published tournaments; only the admin role opens admin calls', async () => {
    const { call } = start();
    expect(await call('publishedTournaments', null)).toMatchObject({ status: 200, data: [] });
    expect((await call('admin/adminQueue', null)).status).toBe(401);
    expect((await call('admin/adminQueue', ARUN)).status).toBe(403);
    expect((await call('adminQueue', ADMIN)).status).toBe(404);
    expect((await call('admin/adminQueue', ADMIN)).status).toBe(200);
  });
  it('refuses names and ids that are not ours', async () => {
    const { call, app } = start();
    for (const n of ['store', 'constructor', 'toString', 'nope']) expect((await call(n, ARUN)).status).toBe(404);
    expect((await call('publicTournament', ARUN, 'constructor')).status).toBe(404);
    expect((await app.fetch(new Request(`${B}/publishedTournaments`, { method: 'POST', body: 'x' }))).status).toBe(422);
  });
  it('slows down a caller that asks too often', async () => {
    const { call } = start();
    for (let i = 0; i < 120; i++) await call('publishedTournaments', null);
    expect((await call('publishedTournaments', null)).status).toBe(429);
    expect((await call('publishedTournaments', PLAYER)).status).toBe(200);
  });
});

describe('moving what a phone saved', () => {
  it('brings only the player’s own, and everyone then sees what was published', async () => {
    const { call } = start();
    const data = await phone();
    expect((await call('move', PLAYER, data)).data).toBe(0);
    const n = (await call('move', ARUN, data)).data as number;
    expect(n).toBeGreaterThan(1);
    const mine = (await call('listOrgTournaments', ARUN)).data as { id: string; name: string; status: string }[];
    expect(mine).toHaveLength(n);
    const pub = mine.find((t) => t.status === 'published')!;
    expect((await call('publishedTournaments', null)).data.map((t: { id: string }) => t.id)).toContain(pub.id);
    expect((await call('publicTournament', PLAYER, pub.id)).data.basics.name).toBe(pub.name);
  });
  it('keeps two phones with the same row numbers apart', async () => {
    const { call } = start();
    const data = await phone();
    await call('move', ARUN, data);
    const text = JSON.stringify(data).replaceAll('MM_482913', 'MM_second');
    await call('move', token('MM_second'), JSON.parse(text));
    const a = (await call('listOrgTournaments', ARUN)).data as { id: string }[];
    const b = (await call('listOrgTournaments', token('MM_second'))).data as { id: string }[];
    expect(a.length).toBe(b.length);
    expect(a.some((t) => b.some((u) => u.id === t.id))).toBe(false);
  });
  it('is off unless the server allows it', async () => {
    const { call } = start(undefined, false);
    expect((await call('move', ARUN, await phone())).status).toBe(404);
  });
});

describe('the shared tournament', () => {
  it('a withdraw request reaches the admin; accepted, players lose it', async () => {
    const { call } = start();
    await call('move', ARUN, await phone());
    await call('admin/adminQueue', ADMIN);
    const id = (await call('publishedTournaments', null)).data[0].id as string;
    expect((await call('requestWithdrawal', PLAYER, id, 'not mine')).status).toBe(403);
    expect((await call('requestWithdrawal', ARUN, id, 'Ground flooded')).status).toBe(200);
    expect((await call('admin/adminQueue', ADMIN)).data.withdrawals[0].id).toBe(id);
    expect((await call('myNotifications', ADMIN)).data[0].link).toBe('/mm-admin');
    expect((await call('admin/adminReviewWithdrawal', ADMIN, id, 'accept')).status).toBe(200);
    expect((await call('publishedTournaments', null)).data.some((t: { id: string }) => t.id === id)).toBe(false);
  });
  it('is still there after the server starts again, and a refused call changes nothing', async () => {
    const a = start();
    await a.call('move', ARUN, await phone());
    const before = a.db.get('data');
    expect((await a.call('requestWithdrawal', ARUN, 'trn_none', 'why why')).status).toBe(404);
    expect(a.db.get('data')).toBe(before);
    const b = start(a.db);
    expect((await b.call('listOrgTournaments', ARUN)).data).toEqual((await a.call('listOrgTournaments', ARUN)).data);
  });
});

describe('mock data', () => {
  it('is whole, belongs to the demo organiser and is not in a new real database', async () => {
    const { call } = start(await mockDb(), false);
    expect((await call('publishedTournaments', null)).data.length).toBeGreaterThan(0);
    expect((await call('listOrgTournaments', token('MM_demoorganiser001'))).data.length).toBeGreaterThan(4);
    expect((await call('admin/adminQueue', ADMIN)).status).toBe(200);
    expect((await call('move', ARUN, {})).status).toBe(404);
    expect((await start().call('publishedTournaments', null)).data).toEqual([]);
  });
});

describe('photos and papers', () => {
  const ref = (uri: string) => ({ uri, name: 'a.jpg', mimeType: 'application/pdf', sizeBytes: 1 });
  it('need a sign-in and a real picture or PDF', async () => {
    const { upload } = start();
    expect((await upload(null, JPG)).status).toBe(401);
    expect((await upload(ARUN, new TextEncoder().encode('<svg onload=x>'))).status).toBe(422);
    expect((await upload(ARUN, JPG)).data).toMatchObject({ mimeType: 'image/jpeg', sizeBytes: 7 });
  });
  it('open by the link in an answer, not by a changed or an old one', async () => {
    const { upload, app } = start();
    const { uri } = (await upload(ARUN, JPG)).data as { uri: string };
    const open = (u: string) => app.fetch(new Request(u));
    const r = await open(uri);
    expect([r.status, r.headers.get('content-type'), new Uint8Array(await r.arrayBuffer())]).toEqual([200, 'image/jpeg', JPG]);
    expect((await open(uri.replace(/sig=../, 'sig=xx'))).status).toBe(404);
    expect((await open(uri.replace(/until=\d/, 'until=9'))).status).toBe(404);
    clock += 3 * 86_400_000;
    expect((await open(uri)).status).toBe(404);
    clock -= 3 * 86_400_000;
  });
  it('are saved with the size and type we measured, and phone paths are refused', async () => {
    const { call, upload, db } = start();
    const ask = (uri: string) => call('createSupportRequest', PLAYER, { topic: 'problem', body: 'Look at this', attachments: [ref(uri)] });
    expect((await ask('file:///private/x.jpg')).status).toBe(422);
    const { uri } = (await upload(PLAYER, JPG)).data as { uri: string };
    const got = await ask(uri);
    expect(got.status).toBe(200);
    expect(got.data.messages[0].attachments[0]).toMatchObject({ uri, mimeType: 'image/jpeg', sizeBytes: 7 });
    expect(db.get('data')).toContain('mmfile:file_');
    expect(db.get('data')).not.toContain('10.0.0.5');
  });
});
