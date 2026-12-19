import { createInAppMessages } from '@/messaging/inAppMessages';
import { isSquadError } from '@/squad/server/errors';
import { seedSquads } from './fixtures/seedSquads';
import { createSquadServer, type Ctx } from '@/squad/server/server';
import { createStore } from '@/squad/server/store';

const KOCHI = { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' };
const DAY = 86_400_000;

function setup() {
  let t = Date.parse('2026-12-12T10:00:00Z');
  const clock = { now: () => t };
  const server = createSquadServer({ store: createStore(clock), messaging: createInAppMessages() });
  const as = (userId: string): Ctx => ({ userId });
  const user = (id: string, sports: [string, string][] = [['football', 'Forward']]) =>
    server.syncUser({ id, name: `Player ${id}`, location: KOCHI, sports: sports.map(([sport, position]) => ({ sport, position, skill: 'intermediate' as const })) });
  let n = 0;
  const squad = (owner: string, sport = 'football') => server.createSquad(as(owner), { name: `Squad ${++n}`, sport, location: KOCHI });
  return { server, as, user, squad, advance: (ms: number) => (t += ms) };
}
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('My Squads → Players: listFriends', () => {
  test('incoming, sent and friends come back apart', async () => {
    const { server, as, user } = setup();
    for (const id of ['me', 'in', 'out', 'pal']) await user(id);
    await server.sendFriendRequest(as('in'), 'me');
    await server.sendFriendRequest(as('me'), 'out');
    await server.sendFriendRequest(as('pal'), 'me');
    await server.respondFriendRequest(as('me'), 'pal', true);
    const l = await server.listFriends(as('me'));
    expect(ids(l.incoming)).toEqual(['in']);
    expect(ids(l.sent)).toEqual(['out']);
    expect(ids(l.friends)).toEqual(['pal']);
    expect(l.incoming[0]!.friend).toBe('incoming');
    expect(l.sent[0]!.friend).toBe('requested');
    expect(l.friends[0]!.friend).toBe('friends');
  });

  test('accepting moves a player from incoming to friends', async () => {
    const { server, as, user } = setup();
    await user('me');
    await user('in');
    await server.sendFriendRequest(as('in'), 'me');
    expect(ids((await server.listFriends(as('me'))).incoming)).toEqual(['in']);
    await server.respondFriendRequest(as('me'), 'in', true);
    const l = await server.listFriends(as('me'));
    expect(l.incoming).toHaveLength(0);
    expect(ids(l.friends)).toEqual(['in']);
    // The other side sees it too.
    expect(ids((await server.listFriends(as('in'))).friends)).toEqual(['me']);
  });

  test('declining and cancelling remove the request on both sides', async () => {
    const { server, as, user } = setup();
    for (const id of ['me', 'in', 'out']) await user(id);
    await server.sendFriendRequest(as('in'), 'me');
    await server.sendFriendRequest(as('me'), 'out');
    await server.respondFriendRequest(as('me'), 'in', false);
    await server.cancelFriendRequest(as('me'), 'out');
    const l = await server.listFriends(as('me'));
    expect(l.incoming.length + l.sent.length + l.friends.length).toBe(0);
    expect((await server.listFriends(as('in'))).sent).toHaveLength(0);
    expect((await server.listFriends(as('out'))).incoming).toHaveLength(0);
  });

  test('disconnecting removes the connection on both sides', async () => {
    const { server, as, user } = setup();
    await user('me');
    await user('pal');
    await server.sendFriendRequest(as('pal'), 'me');
    await server.respondFriendRequest(as('me'), 'pal', true);
    await server.cancelFriendRequest(as('pal'), 'me');
    expect((await server.listFriends(as('me'))).friends).toHaveLength(0);
    expect((await server.listFriends(as('pal'))).friends).toHaveLength(0);
    expect((await server.getPlayer(as('me'), 'pal')).friend).toBe('none');
  });

  test('friends: most recently active first, with all sports and their squads', async () => {
    const { server, as, user, squad, advance } = setup();
    await user('me', [['cricket', 'Batter']]);
    await user('old', [['football', 'Forward'], ['cricket', 'Bowler'], ['badminton', 'Singles']]);
    await user('new');
    for (const id of ['old', 'new']) {
      await server.sendFriendRequest(as(id), 'me');
      await server.respondFriendRequest(as('me'), id, true);
    }
    const sq = await squad('old', 'cricket');
    advance(DAY);
    server.store.users.get('new')!.lastActiveAt = Date.parse('2026-12-13T10:00:00Z');
    const l = await server.listFriends(as('me'));
    expect(ids(l.friends)).toEqual(['new', 'old']);
    const old = l.friends.find((f) => f.id === 'old')!;
    // Row sport is the one we share (cricket); every sport is there for the badges.
    expect(old.sport.sport).toBe('cricket');
    expect(old.sports.map((s) => s.sport).sort()).toEqual(['badminton', 'cricket', 'football']);
    expect(old.squads.map((s) => s.id)).toEqual([sq.id]);
    expect(l.friends.find((f) => f.id === 'new')!.squads).toEqual([]);
  });

  test('counts: "Players {n}" is connections only; "Squads {n}" is squads the user is in', async () => {
    const { server, as } = setup();
    await seedSquads(server);
    const me = as('MM-482913');
    const [l, o] = await Promise.all([server.listFriends(me), server.mySquads(me)]);
    // DEV seed: 1 incoming, 1 sent, 4 connections (one with 3 sports, one with no squad), 1 invitation.
    expect(l.incoming).toHaveLength(1);
    expect(l.sent).toHaveLength(1);
    expect(l.friends).toHaveLength(4);
    expect(l.friends.some((f) => f.sports.length === 3)).toBe(true);
    expect(l.friends.some((f) => f.squads.length === 0)).toBe(true);
    expect(o.invitations).toHaveLength(1);
    expect(o.limits.squads).toBe(o.squads.length);
    expect(o.friendRequests.map((u) => u.id)).toEqual(l.incoming.map((u) => u.id));
  });

  test('accepting an invitation at 5 squads is refused', async () => {
    const { server, as, user, squad } = setup();
    await user('me');
    await user('owner');
    const target = await squad('owner');
    const inv = await server.invitePlayer(as('owner'), target.id, { userId: 'me' });
    for (let i = 0; i < 5; i++) await squad('me');
    const err = await server.respondInvitation(as('me'), inv.id, true).then(
      () => null,
      (e: unknown) => e,
    );
    expect(isSquadError(err, 'SQUAD_LIMIT')).toBe(true);
    expect((await server.mySquads(as('me'))).limits.squads).toBe(5);
  });
});
