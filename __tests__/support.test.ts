import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { OrganiseError } from '@/organise/server/errors';
import { createStore } from '@/organise/server/store';
import type { FileRef, NewSupportRequest } from '@/organise/types';
import { firstLine } from '@/support/config';

const ARUN: Ctx = { userId: 'MM-482913', name: 'Arun Thomas' };
const MEERA: Ctx = { userId: 'MM-204876', name: 'Meera Nair' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', admin: true };
const shot = (n: number, sizeBytes = 900_000): FileRef => ({ uri: `test://shot${n}.png`, name: `shot${n}.png`, mimeType: 'image/png', sizeBytes });
const DIAG = { appVersion: '1.0.0', os: 'ios 18.2', device: 'iPhone 15', lastScreen: '/tournament/trn_1' };
const req = (over: Partial<NewSupportRequest> = {}): NewSupportRequest => ({
  topic: 'general',
  about: null,
  body: 'How do I add a co-organiser?',
  attachments: [],
  diagnostics: null,
  ...over,
});
const code = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );

async function setup() {
  let t = new Date(2026, 11, 17, 10).getTime();
  const clock = { now: () => t };
  const server = createOrganiseServer({ store: createStore(clock) });
  await seedOrganise(server);
  const tick = (min = 1) => (t += min * 60_000);
  return { server, tick };
}

describe('Help & support', () => {
  it('a new request is "Sent", listed newest activity first, titled by its first line', async () => {
    const { server, tick } = await setup();
    expect(await server.supportRequests(ARUN)).toEqual([]);
    const a = await server.createSupportRequest(ARUN, req({ body: '\n  Refund for KCC Monsoon Cup\nWe withdrew on Monday.', topic: 'payment' }));
    tick();
    const b = await server.createSupportRequest(ARUN, req());
    expect(a.request.status).toBe('sent');
    expect(a.request.number).toMatch(/^S-\d{4}$/);
    expect(b.request.number).not.toBe(a.request.number);
    const list = await server.supportRequests(ARUN);
    expect(list.map((r) => r.id)).toEqual([b.request.id, a.request.id]);
    expect(list[1]!.title).toBe('Refund for KCC Monsoon Cup');
    // Activity on the older one moves it to the top.
    tick();
    await server.replySupportRequest(ARUN, a.request.id, 'Any update?');
    expect((await server.supportRequests(ARUN))[0]!.id).toBe(a.request.id);
  });

  it('people read and write only their own requests', async () => {
    const { server } = await setup();
    const a = await server.createSupportRequest(ARUN, req());
    expect(await server.supportRequests(MEERA)).toEqual([]);
    expect(await code(server.supportThread(MEERA, a.request.id))).toBe('NOT_FOUND');
    expect(await code(server.replySupportRequest(MEERA, a.request.id, 'hi'))).toBe('NOT_FOUND');
    expect(await code(server.closeSupportRequest(MEERA, a.request.id))).toBe('NOT_FOUND');
    expect(await code(server.supportRequests({ userId: null }))).toBe('UNAUTHORIZED');
    expect(await code(server.adminSupportRequests(ARUN))).toBe('FORBIDDEN');
    expect(await code(server.adminSupportReply(ARUN, a.request.id, 'x'))).toBe('FORBIDDEN');
  });

  it('checks the message and photos', async () => {
    const { server } = await setup();
    expect(await code(server.createSupportRequest(ARUN, req({ body: '   ' })))).toBe('VALIDATION');
    expect(await code(server.createSupportRequest(ARUN, req({ body: 'x'.repeat(1001) })))).toBe('VALIDATION');
    expect(await code(server.createSupportRequest(ARUN, req({ attachments: [shot(1), shot(2), shot(3), shot(4)] })))).toBe('VALIDATION');
    expect(await code(server.createSupportRequest(ARUN, req({ attachments: [shot(1, 6 * 1024 * 1024)] })))).toBe('VALIDATION');
    expect(await code(server.createSupportRequest(ARUN, req({ topic: 'other' as never })))).toBe('VALIDATION');
    const ok = await server.createSupportRequest(ARUN, req({ body: 'x'.repeat(1000), attachments: [shot(1), shot(2), shot(3)] }));
    expect(ok.messages[0]!.attachments).toHaveLength(3);
  });

  it('only "Report a problem" keeps the diagnostics', async () => {
    const { server } = await setup();
    const p = await server.createSupportRequest(ARUN, req({ topic: 'problem', body: 'Fixtures page is blank', diagnostics: DIAG }));
    expect(p.request.diagnostics).toEqual(DIAG);
    const g = await server.createSupportRequest(ARUN, req({ diagnostics: DIAG }));
    expect(g.request.diagnostics).toBeNull();
  });

  it('limits new requests to 5 an hour', async () => {
    const { server, tick } = await setup();
    for (let i = 0; i < 5; i++) await server.createSupportRequest(ARUN, req());
    expect(await code(server.createSupportRequest(ARUN, req()))).toBe('RATE_LIMITED');
    // Replies aren't limited, and other people aren't affected.
    expect(await code(server.createSupportRequest(MEERA, req()))).toBeNull();
    tick(61);
    expect(await code(server.createSupportRequest(ARUN, req()))).toBeNull();
  });

  it('a support reply notifies (even with Verification updates off), counts as unread until opened', async () => {
    const { server, tick } = await setup();
    await server.setNotificationPrefs(ARUN, { verificationUpdates: false });
    const a = await server.createSupportRequest(ARUN, req());
    expect(await server.supportUnread(ARUN)).toBe(0);
    tick();
    const t = await server.adminSupportReply(ADMIN, a.request.id, 'Open Members and tap Invite.\nThey get a link.');
    expect(t.request.status).toBe('replied');
    expect(await server.supportUnread(ARUN)).toBe(1);
    expect((await server.supportRequests(ARUN))[0]!.unread).toBe(1);
    const n = (await server.myNotifications(ARUN)).find((x) => x.event === 'support_reply')!;
    expect(n).toMatchObject({ title: 'Support replied', body: 'Open Members and tap Invite.', link: `/support/${a.request.id}` });
    tick();
    await server.markSupportRead(ARUN, a.request.id);
    expect(await server.supportUnread(ARUN)).toBe(0);
  });

  it('closing, and replying to a closed request reopens it', async () => {
    const { server, tick } = await setup();
    const a = await server.createSupportRequest(ARUN, req());
    await server.adminSupportReply(ADMIN, a.request.id, 'Done.');
    tick();
    const closed = await server.closeSupportRequest(ARUN, a.request.id);
    expect(closed.request).toMatchObject({ status: 'closed', closedBy: 'user' });
    tick();
    const reopened = await server.replySupportRequest(ARUN, a.request.id, 'It happened again');
    expect(reopened.request).toMatchObject({ status: 'sent', closedBy: null });
    expect(reopened.messages.map((m) => m.sender)).toEqual(['user', 'support', 'user']);

    tick();
    await server.adminSupportClose(ADMIN, a.request.id);
    const n = (await server.myNotifications(ARUN)).find((x) => x.event === 'support_closed')!;
    expect(n).toMatchObject({ title: 'Request closed', body: 'Reply if you still need help.' });
    expect((await server.adminSupportRequests(ADMIN))[0]).toMatchObject({ userName: 'Arun Thomas', status: 'closed' });
  });

  it('"About" offers the user’s tournaments and teams', async () => {
    const { server } = await setup();
    const opts = await server.supportAboutOptions(ARUN);
    expect(opts.some((o) => o.type === 'tournament')).toBe(true);
    const t = await server.createSupportRequest(ARUN, req({ topic: 'tournament', about: { type: 'tournament', id: opts[0]!.id, label: opts[0]!.label } }));
    expect(t.request.about?.label).toBe(opts[0]!.label);
    expect(await code(server.createSupportRequest(ARUN, req({ about: { type: 'venue' as never, id: 'x', label: 'x' } })))).toBe('VALIDATION');
  });

  it('firstLine skips blank lines and shortens long ones', () => {
    expect(firstLine('\n\n  Hello there  \nmore')).toBe('Hello there');
    expect(firstLine('a'.repeat(200), 10)).toBe('aaaaaaaaa…');
  });
});
