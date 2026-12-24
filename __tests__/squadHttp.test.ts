/// <reference types="jest" />
import { createSquadApp } from '../server/squad/app';

const people: Record<string, { userId: string; name: string }> = { 't-asha': { userId: 'MM_asha', name: 'Asha' }, 't-ben': { userId: 'MM_ben', name: 'Ben' } };
let saved: string | null = null;
const start = () => createSquadApp({ verify: async (t) => (people[t] ? { ...people[t]!, admin: false } : null), load: async () => saved, save: async (s) => void (saved = s) });
type App = Awaited<ReturnType<typeof start>>;
const call = (app: App, token: string, method: string, path: string, body?: unknown, query: Record<string, string> = {}) => app.handle({ method, path, query, body, token });
const data = async (p: ReturnType<typeof call>) => {
  const r = await p;
  expect([r.status, r.body]).toEqual([200, expect.objectContaining({ data: expect.anything() })]);
  return (r.body as { data: any }).data;
};
const sync = (app: App, token: string) => call(app, token, 'PUT', '/squad/me/sync', { sports: [{ sport: 'cricket' }] });
const squad = { name: 'Strikers', color: '#2350B8', sport: 'cricket', location: { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' }, category: 'Open', maxMembers: 12, position: 'Bowler' };

beforeEach(() => {
  saved = null;
});

describe('squad server over HTTP', () => {
  it('refuses a signed-out write and an unknown path', async () => {
    const app = await start();
    expect((await call(app, '', 'POST', '/squads', squad)).status).toBe(401);
    expect((await call(app, 't-asha', 'GET', '/nothing')).status).toBe(404);
  });

  it('creates a squad that others find, ask to join and are approved into, and it survives a restart', async () => {
    let app = await start();
    await sync(app, 't-asha');
    await sync(app, 't-ben');
    const made = await data(call(app, 't-asha', 'POST', '/squads', squad));
    const id = made.id ?? made.squad?.id;
    expect((await data(call(app, 't-ben', 'GET', '/squads'))).items.map((s: { id: string }) => s.id)).toContain(id);
    await data(call(app, 't-ben', 'POST', `/squads/${id}/join-requests`, { position: 'Bowler' }));
    app = await start();
    const asked = await data(call(app, 't-asha', 'GET', `/squads/${id}/join-requests`));
    await data(call(app, 't-asha', 'POST', `/squad-join-requests/${(asked.items ?? asked)[0].id}/approve`));
    expect((await data(call(app, 't-ben', 'GET', '/squad/me/overview'))).squads).toHaveLength(1);
  });

  it('friend requests, follows and blocks', async () => {
    const app = await start();
    await sync(app, 't-asha');
    await sync(app, 't-ben');
    await call(app, 't-asha', 'POST', '/friends/MM_ben/request');
    await call(app, 't-ben', 'POST', '/friends/MM_asha/accept');
    expect((await data(call(app, 't-asha', 'GET', '/friends'))).friends.map((f: { id: string }) => f.id)).toEqual(['MM_ben']);
    await call(app, 't-asha', 'PUT', '/follows/MM_ben');
    expect(JSON.stringify(await data(call(app, 't-asha', 'GET', '/follows')))).toContain('MM_ben');
    await call(app, 't-asha', 'PUT', '/blocks/MM_ben');
    expect((await data(call(app, 't-asha', 'GET', '/friends'))).friends).toEqual([]);
  });

  it('carries a chat between two players', async () => {
    let app = await start();
    await sync(app, 't-asha');
    await sync(app, 't-ben');
    const { conversationId } = await data(call(app, 't-asha', 'POST', '/squad/players/MM_ben/message'));
    await data(call(app, 't-asha', 'POST', `/squad/conversations/${conversationId}/messages`, { text: 'Game on Sunday?', clientMessageId: 'c1' }));
    app = await start();
    const page = await data(call(app, 't-ben', 'GET', `/squad/conversations/${conversationId}/messages`));
    expect(page.messages.map((m: { text: string }) => m.text)).toEqual(['Game on Sunday?']);
    await call(app, 't-ben', 'POST', `/squad/conversations/${conversationId}/read`);
    expect((await data(call(app, 't-ben', 'GET', `/squad/conversations/${conversationId}`))).unread).toBe(0);
  });

  it('forgets a player who deletes their account: connections, messages, name and admin role', async () => {
    const app = await start();
    await sync(app, 't-asha');
    await sync(app, 't-ben');
    const made = await data(call(app, 't-asha', 'POST', '/squads', squad));
    const id = made.id ?? made.squad?.id;
    await data(call(app, 't-ben', 'POST', `/squads/${id}/join-requests`, { position: 'Bowler' }));
    const asked = await data(call(app, 't-asha', 'GET', `/squads/${id}/join-requests`));
    await data(call(app, 't-asha', 'POST', `/squad-join-requests/${(asked.items ?? asked)[0].id}/approve`));
    await call(app, 't-asha', 'PUT', '/follows/MM_ben');
    const { conversationId } = await data(call(app, 't-asha', 'POST', '/squad/players/MM_ben/message'));
    await data(call(app, 't-asha', 'POST', `/squad/conversations/${conversationId}/messages`, { text: 'Hi' }));

    await data(call(app, 't-asha', 'DELETE', '/squad/me'));

    expect((await data(call(app, 't-ben', 'GET', `/squad/conversations/${conversationId}/messages`))).messages).toEqual([]);
    const left = await data(call(app, 't-ben', 'GET', '/squad/me/overview'));
    expect(left.squads[0].my.role).toBe('admin');
    expect(saved).not.toContain('"Asha"');
    expect((await call(app, '', 'DELETE', '/squad/me')).status).toBe(401);
  });
});
