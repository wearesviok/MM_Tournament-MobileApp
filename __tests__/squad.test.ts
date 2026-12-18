/// <reference types="jest" />
import { SQUAD_LIMITS } from '@/config/squad';
import { createInAppMessages } from '@/messaging/inAppMessages';
import { createSquadServer, type Ctx } from '@/squad/server/server';
import { isSquadError, type SquadErrorCode } from '@/squad/server/errors';
import { createStore } from '@/squad/server/store';
import { seedSquads } from './fixtures/seedSquads';
import type { CreateSquadInput } from '@/squad/types';

const KOCHI = { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' };
const DAY = 86_400_000;

function setup() {
  let t = Date.parse('2026-12-12T10:00:00Z');
  const clock = { now: () => t };
  const messaging = createInAppMessages();
  const server = createSquadServer({ store: createStore(clock), messaging });
  const as = (userId: string): Ctx => ({ userId });
  const user = (id: string, sports: [string, string][] = [['football', 'Forward']]) =>
    server.syncUser({ id, name: `Player ${id}`, location: KOCHI, sports: sports.map(([sport, position]) => ({ sport, position, skill: 'intermediate' as const })) });
  let n = 0;
  const squad = (owner: string, extra: Partial<CreateSquadInput> = {}) =>
    server.createSquad(as(owner), { name: `Squad ${++n}`, sport: 'football', location: KOCHI, ...extra });
  /** Invite + accept (consent). */
  const add = async (squadId: string, admin: string, userId: string) => {
    const inv = await server.invitePlayer(as(admin), squadId, { userId });
    return server.respondInvitation(as(userId), inv.id, true);
  };
  return { server, messaging, as, user, squad, add, advance: (ms: number) => (t += ms), store: server.store };
}

async function expectCode(p: Promise<unknown>, code: SquadErrorCode) {
  try {
    await p;
  } catch (e) {
    if (isSquadError(e, code)) return e;
    throw new Error(`Expected ${code}, got ${(e as { code?: string }).code ?? e}`);
  }
  throw new Error(`Expected ${code}, but the call succeeded`);
}

describe('Squad: create', () => {
  test('creator becomes admin, squad gets a group conversation with them in it', async () => {
    const { server, messaging, user, squad } = setup();
    await user('a');
    const sq = await squad('a', { position: 'Goalkeeper' });
    expect(sq.my.role).toBe('admin');
    expect(sq.members).toBe(1);
    expect(sq.memberList?.[0]).toMatchObject({ id: 'a', role: 'admin', position: 'Goalkeeper' });
    expect(sq.conversationId).toBeTruthy();
    expect(messaging.isMember(sq.conversationId!, 'a')).toBe(true);
  });

  test('validation: name, sport, location, capacity range and positions from the sport mapping', async () => {
    const { server, as, user } = setup();
    await user('a');
    await expectCode(server.createSquad(as('a'), { name: 'ab', sport: 'football', location: KOCHI }), 'VALIDATION');
    await expectCode(server.createSquad(as('a'), { name: 'Valid', sport: 'chess', location: KOCHI }), 'VALIDATION');
    await expectCode(server.createSquad(as('a'), { name: 'Valid', sport: 'football', location: { state: 'Kerala', district: 'Ernakulam', city: 'Mumbai' } }), 'VALIDATION');
    await expectCode(server.createSquad(as('a'), { name: 'Valid', sport: 'football', location: KOCHI, maxMembers: 40 }), 'VALIDATION');
    await expectCode(server.createSquad(as('a'), { name: 'Valid', sport: 'football', location: KOCHI, position: 'Wicket-keeper' }), 'VALIDATION');
    await expectCode(server.createSquad(as('a'), { name: 'Valid', sport: 'football', location: KOCHI, requiredPositions: [{ position: 'Bowler', count: 1 }] }), 'VALIDATION');
  });

  test('guests cannot create; duplicate name per sport + city is blocked', async () => {
    const { server, user, squad } = setup();
    await user('a');
    await user('b');
    await expectCode(server.createSquad({ userId: null }, { name: 'Guests FC', sport: 'football', location: KOCHI }), 'UNAUTHORIZED');
    await squad('a', { name: 'Marine FC' });
    await expectCode(squad('b', { name: 'marine fc' }), 'NAME_TAKEN');
  });
});

describe('Squad: 5-squad limit (across all roles)', () => {
  test('a 6th squad: create is blocked', async () => {
    const { user, squad } = setup();
    await user('a');
    for (let i = 0; i < SQUAD_LIMITS.maxSquadsPerUser; i++) await squad('a');
    await expectCode(squad('a'), 'SQUAD_LIMIT');
  });

  test('a 6th squad: join (request, link, invitation) is blocked', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('owner');
    for (let i = 0; i < 5; i++) await squad('a');
    const pub = await squad('owner', { requiresApproval: false });
    await expectCode(server.requestToJoin(as('a'), pub.id), 'SQUAD_LIMIT');
    const link = await server.createInviteLink(as('owner'), pub.id);
    await expectCode(server.redeemInviteLink(as('a'), link.token), 'SQUAD_LIMIT');
    expect((await server.getSquad(as('owner'), pub.id)).members).toBe(1);
  });

  test('a pending invite when the user is already at 5: accept is blocked and the invite stays pending', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('owner');
    const target = await squad('owner');
    const inv = await server.invitePlayer(as('owner'), target.id, { userId: 'a' });
    for (let i = 0; i < 5; i++) await squad('a');
    await expectCode(server.respondInvitation(as('a'), inv.id, true), 'SQUAD_LIMIT');
    const overview = await server.mySquads(as('a'));
    expect(overview.invitations.map((i) => i.id)).toContain(inv.id);
    expect(overview.limits.squads).toBe(5);
    expect((await server.getSquad(as('owner'), target.id)).members).toBe(1);
  });

  test('approving a request for a user who reached 5 meanwhile is blocked; request stays pending', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('owner');
    const target = await squad('owner');
    const { request } = await server.requestToJoin(as('a'), target.id);
    for (let i = 0; i < 5; i++) await squad('a');
    await expectCode(server.decideJoinRequest(as('owner'), request!.id, true), 'SQUAD_LIMIT');
    expect((await server.listJoinRequests(as('owner'), target.id)).items).toHaveLength(1);
  });

  test('two concurrent joins by the same user at 4 squads: only one succeeds', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('o1');
    await user('o2');
    for (let i = 0; i < 4; i++) await squad('a');
    const x = await squad('o1', { requiresApproval: false });
    const y = await squad('o2', { requiresApproval: false });
    const results = await Promise.allSettled([server.requestToJoin(as('a'), x.id), server.requestToJoin(as('a'), y.id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await server.mySquads(as('a'))).limits.squads).toBe(5);
  });
});

describe('Squad: 3-sport limit', () => {
  test('a 4th sport is blocked on the profile, on create and on join', async () => {
    const { server, as, user, squad } = setup();
    await user('a', [['football', 'Forward'], ['cricket', 'Batter'], ['badminton', 'Singles']]);
    await user('owner', [['volleyball', 'Setter']]);
    await expectCode(server.addSport(as('a'), { sport: 'volleyball', position: 'Setter', skill: 'beginner' }), 'SPORT_LIMIT');
    await expectCode(squad('a', { sport: 'volleyball' }), 'SPORT_LIMIT');
    const vb = await squad('owner', { sport: 'volleyball', requiresApproval: false });
    await expectCode(server.requestToJoin(as('a'), vb.id), 'SPORT_LIMIT');
    await expectCode(server.invitePlayer(as('owner'), vb.id, { userId: 'a' }), 'SPORT_LIMIT');
    expect((await server.mySquads(as('a'))).mySports).toHaveLength(3);
  });

  test('each sport keeps its own position, skill and stats', async () => {
    const { server, as, user, squad } = setup();
    await user('a', [['football', 'Goalkeeper'], ['cricket', 'Bowler']]);
    const sq = await squad('a');
    await server.recordMatchResult({ externalId: 'm1', sport: 'football', squadId: sq.id, opponent: 'X', outcome: 'won', score: '2–0', lineup: ['a'], playedAt: new Date().toISOString(), status: 'verified' });
    const p = await server.getPlayer(as('a'), 'a');
    const fb = p.sports.find((x) => x.sport === 'football')!;
    const cr = p.sports.find((x) => x.sport === 'cricket')!;
    expect(fb).toMatchObject({ position: 'Goalkeeper', wins: 1, matches: 1, rank: 1 });
    expect(cr).toMatchObject({ position: 'Bowler', wins: 0, matches: 0, rank: null });
  });
});

describe('Squad: consent, capacity, duplicates', () => {
  test('players are never added directly: an invitation is pending until accepted, and pending invites do not take slots', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('b');
    await user('c');
    const sq = await squad('a', { maxMembers: 5 });
    const inv = await server.invitePlayer(as('a'), sq.id, { userId: 'b' });
    expect(inv.status).toBe('pending');
    let d = await server.getSquad(as('a'), sq.id);
    expect(d.members).toBe(1);
    expect(d.slots).toBe(4);
    await server.respondInvitation(as('b'), inv.id, false);
    d = await server.getSquad(as('a'), sq.id);
    expect(d.members).toBe(1);
    const inv2 = await server.invitePlayer(as('a'), sq.id, { userId: 'c' });
    expect((await server.respondInvitation(as('c'), inv2.id, true)).status).toBe('accepted');
    expect((await server.getSquad(as('a'), sq.id)).members).toBe(2);
  });

  test('only the invitee can answer; no duplicate pending invitations; members cannot be invited again', async () => {
    const { server, as, user, squad, add } = setup();
    await user('a');
    await user('b');
    await user('c');
    const sq = await squad('a');
    const inv = await server.invitePlayer(as('a'), sq.id, { userId: 'b' });
    await expectCode(server.respondInvitation(as('c'), inv.id, true), 'NOT_FOUND');
    await expectCode(server.invitePlayer(as('a'), sq.id, { userId: 'b' }), 'ALREADY_INVITED');
    await server.respondInvitation(as('b'), inv.id, true);
    await expectCode(server.invitePlayer(as('a'), sq.id, { userId: 'b' }), 'DUPLICATE_MEMBER');
    await expectCode(server.respondInvitation(as('b'), inv.id, true), 'INVITE_NOT_PENDING');
    await add(sq.id, 'a', 'c');
    expect(server.store.members.filter((m) => m.squadId === sq.id && m.userId === 'b')).toHaveLength(1);
  });

  test('players (not admins) cannot invite; vice captains can; Not Available players cannot be invited', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c', 'd']) await user(id);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    await expectCode(server.invitePlayer(as('b'), sq.id, { userId: 'c' }), 'FORBIDDEN');
    await server.setMemberRole(as('a'), sq.id, 'b', 'vice_captain');
    await expect(server.invitePlayer(as('b'), sq.id, { userId: 'c' })).resolves.toMatchObject({ status: 'pending' });
    await server.updateMyProfile(as('d'), { availability: 'not_available' });
    await expectCode(server.invitePlayer(as('a'), sq.id, { userId: 'd' }), 'PLAYER_UNAVAILABLE');
  });

  test('invitations expire', async () => {
    const { server, as, user, squad, advance } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a');
    const inv = await server.invitePlayer(as('a'), sq.id, { userId: 'b' });
    advance((SQUAD_LIMITS.inviteTtlDays + 1) * DAY);
    await expectCode(server.respondInvitation(as('b'), inv.id, true), 'INVITE_EXPIRED');
    expect((await server.listSquadInvitations(as('a'), sq.id)).items[0]!.status).toBe('expired');
  });

  test('simultaneous last slot: exactly one of two accepts wins, capacity never exceeded', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'm2', 'm3', 'm4', 'x', 'y']) await user(id);
    const sq = await squad('a', { maxMembers: 5 });
    for (const id of ['m2', 'm3', 'm4']) await add(sq.id, 'a', id);
    const ix = await server.invitePlayer(as('a'), sq.id, { userId: 'x' });
    const iy = await server.invitePlayer(as('a'), sq.id, { userId: 'y' });
    const results = await Promise.allSettled([server.respondInvitation(as('x'), ix.id, true), server.respondInvitation(as('y'), iy.id, true)]);
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0]!.reason.code).toBe('SQUAD_FULL');
    const d = await server.getSquad(as('a'), sq.id);
    expect(d.members).toBe(5);
    expect(d.slots).toBe(0);
  });

  test('simultaneous last slot via direct join requests and link redemptions', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'm2', 'm3', 'm4', 'x', 'y', 'z']) await user(id);
    const sq = await squad('a', { maxMembers: 5, requiresApproval: false });
    for (const id of ['m2', 'm3', 'm4']) await add(sq.id, 'a', id);
    const link = await server.createInviteLink(as('a'), sq.id);
    const results = await Promise.allSettled([server.requestToJoin(as('x'), sq.id), server.redeemInviteLink(as('y'), link.token), server.redeemInviteLink(as('z'), link.token)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await server.getSquad(as('a'), sq.id)).members).toBe(5);
  });

  test('at capacity recruitment turns off and slots show 0; it recalculates when someone leaves', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) await user(id);
    const sq = await squad('a', { maxMembers: 5 });
    for (const id of ['b', 'c', 'd', 'e']) await add(sq.id, 'a', id);
    let d = await server.getSquad(as('f'), sq.id);
    expect(d).toMatchObject({ slots: 0, recruitment: 'closed', lookingForPlayers: false });
    expect(d.can.requestToJoin).toBe(false);
    await expectCode(server.requestToJoin(as('f'), sq.id), 'SQUAD_FULL');
    await expectCode(server.invitePlayer(as('a'), sq.id, { userId: 'f' }), 'SQUAD_FULL');
    await server.leaveSquad(as('e'), sq.id);
    d = await server.getSquad(as('f'), sq.id);
    expect(d).toMatchObject({ slots: 1, recruitment: 'open', lookingForPlayers: true });
    await expect(server.requestToJoin(as('f'), sq.id)).resolves.toMatchObject({ outcome: 'requested' });
  });

  test('max members cannot go below current members', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) await user(id);
    const sq = await squad('a', { maxMembers: 8 });
    for (const id of ['b', 'c', 'd', 'e', 'f']) await add(sq.id, 'a', id);
    await expectCode(server.updateSquad(as('a'), sq.id, { maxMembers: 5 }), 'VALIDATION');
    await expect(server.updateSquad(as('a'), sq.id, { maxMembers: 6 })).resolves.toMatchObject({ slots: 0 });
  });

  test('join request double tap creates one request; approval adds the member', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a');
    const [r1, r2] = await Promise.all([server.requestToJoin(as('b'), sq.id), server.requestToJoin(as('b'), sq.id)]);
    expect(r1.request!.id).toBe(r2.request!.id);
    await server.decideJoinRequest(as('a'), r1.request!.id, true);
    expect((await server.getSquad(as('b'), sq.id)).my.role).toBe('player');
  });

  test('private squads: no join requests, invitation only', async () => {
    const { server, as, user, squad, add } = setup();
    await user('a');
    await user('b');
    await user('c');
    const sq = await squad('a', { visibility: 'private' });
    await expectCode(server.requestToJoin(as('b'), sq.id), 'PRIVATE_SQUAD');
    const d = await server.getSquad(as('b'), sq.id);
    expect(d.memberList).toBeNull();
    expect(d.can.requestToJoin).toBe(false);
    await add(sq.id, 'a', 'c');
    expect((await server.getSquad(as('c'), sq.id)).memberList).toHaveLength(2);
  });
});

describe('Squad: invite links', () => {
  test('expired link: preview says expired and redeem is refused', async () => {
    const { server, as, user, squad, advance } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a', { requiresApproval: false });
    const link = await server.createInviteLink(as('a'), sq.id, { expiresInDays: 1 });
    advance(2 * DAY);
    expect(await server.previewInviteLink({ userId: null }, link.token)).toMatchObject({ valid: false, reason: 'expired' });
    await expectCode(server.redeemInviteLink(as('b'), link.token), 'LINK_INVALID');
    expect((await server.getSquad(as('a'), sq.id)).members).toBe(1);
  });

  test('revoked and rotated links stop working; unknown tokens are invalid', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a', { requiresApproval: false });
    const old = await server.createInviteLink(as('a'), sq.id);
    const fresh = await server.createInviteLink(as('a'), sq.id); // one active link per squad
    await expectCode(server.redeemInviteLink(as('b'), old.token), 'LINK_INVALID');
    await server.revokeInviteLink(as('a'), fresh.id);
    await expectCode(server.redeemInviteLink(as('b'), fresh.token), 'LINK_INVALID');
    expect(await server.previewInviteLink({ userId: null }, 'not-a-real-token-at-all')).toMatchObject({ valid: false, reason: 'not_found' });
  });

  test('a private link shared publicly never adds strangers: redeeming only creates a request for the admin', async () => {
    const { server, as, user, squad } = setup();
    for (const id of ['a', 's1', 's2']) await user(id);
    const sq = await squad('a', { visibility: 'private' });
    const link = await server.createInviteLink(as('a'), sq.id, { requiresApproval: false });
    expect(link.requiresApproval).toBe(true);
    const preview = await server.previewInviteLink({ userId: null }, link.token);
    expect(preview.valid && preview.requiresApproval).toBe(true);
    expect(JSON.stringify(preview)).not.toContain('memberList');
    expect(await server.redeemInviteLink(as('s1'), link.token)).toMatchObject({ outcome: 'requested' });
    expect(await server.redeemInviteLink(as('s1'), link.token)).toMatchObject({ outcome: 'already_requested' });
    expect(await server.redeemInviteLink(as('s2'), link.token)).toMatchObject({ outcome: 'requested' });
    const d = await server.getSquad(as('a'), sq.id);
    expect(d.members).toBe(1);
    expect((await server.listJoinRequests(as('a'), sq.id)).items).toHaveLength(2);
    expect((await server.getActiveInviteLink(as('a'), sq.id))!.usage).toMatchObject({ requests: 2 });
  });

  test('a link respects capacity, duplicates and max uses, and tracks usage', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) await user(id);
    const sq = await squad('a', { maxMembers: 5, requiresApproval: false });
    const link = await server.createInviteLink(as('a'), sq.id, { maxUses: 10 });
    await server.previewInviteLink({ userId: null }, link.token);
    expect(await server.redeemInviteLink(as('b'), link.token)).toMatchObject({ outcome: 'joined' });
    expect(await server.redeemInviteLink(as('b'), link.token)).toMatchObject({ outcome: 'already_member' });
    for (const id of ['c', 'd']) await add(sq.id, 'a', id);
    await server.redeemInviteLink(as('e'), link.token);
    await expectCode(server.redeemInviteLink(as('f'), link.token), 'SQUAD_FULL');
    const usage = (await server.getActiveInviteLink(as('a'), sq.id))!.usage;
    expect(usage).toEqual({ opens: 1, joins: 2, requests: 0, rejected: 1 });
    const capped = await server.createInviteLink(as('a'), sq.id, { maxUses: 1 });
    await server.leaveSquad(as('e'), sq.id);
    await server.redeemInviteLink(as('e'), capped.token);
    await server.leaveSquad(as('e'), sq.id);
    await expectCode(server.redeemInviteLink(as('g'), capped.token), 'LINK_INVALID');
  });

  test('removed members cannot rejoin through an old link without approval', async () => {
    const { server, as, user, squad } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a', { requiresApproval: false });
    const link = await server.createInviteLink(as('a'), sq.id);
    await server.redeemInviteLink(as('b'), link.token);
    await server.removeMember(as('a'), sq.id, 'b');
    expect(await server.redeemInviteLink(as('b'), link.token)).toMatchObject({ outcome: 'requested' });
  });

  test('only managers create links; guests can preview but must sign in to redeem', async () => {
    const { server, as, user, squad, add } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    await expectCode(server.createInviteLink(as('b'), sq.id), 'FORBIDDEN');
    const link = await server.createInviteLink(as('a'), sq.id);
    await expect(server.previewInviteLink({ userId: null }, link.token)).resolves.toMatchObject({ valid: true });
    await expectCode(server.redeemInviteLink({ userId: null }, link.token), 'UNAUTHORIZED');
  });
});

describe('Squad: leaving, roles, empty squads', () => {
  test('the captain/admin leaving: blocked while others remain; allowed after handing over', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c']) await user(id);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    await add(sq.id, 'a', 'c');
    await expectCode(server.leaveSquad(as('a'), sq.id), 'ADMIN_MUST_TRANSFER');
    await server.transferAdmin(as('a'), sq.id, 'b');
    await expect(server.leaveSquad(as('a'), sq.id)).resolves.toEqual({ archived: false });
    const d = await server.getSquad(as('b'), sq.id);
    expect(d.my.role).toBe('admin');
    expect(d.members).toBe(2);
  });

  test('a named captain (not admin) can leave; the captain slot falls back to the admin', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b']) await user(id);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    await server.setMemberRole(as('a'), sq.id, 'b', 'captain');
    expect((await server.getSquad(as('a'), sq.id)).captain?.id).toBe('b');
    await server.leaveSquad(as('b'), sq.id);
    expect((await server.getSquad(as('a'), sq.id)).captain?.id).toBe('a');
  });

  test('empty squad: the last member leaving archives it; it disappears from Explore and cannot be joined', async () => {
    const { server, as, messaging, user, squad } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a', { requiresApproval: false });
    const link = await server.createInviteLink(as('a'), sq.id);
    const inv = await server.invitePlayer(as('a'), sq.id, { userId: 'b' });
    await expect(server.leaveSquad(as('a'), sq.id)).resolves.toEqual({ archived: true });
    expect((await server.listSquads(as('b'))).items.map((x) => x.id)).not.toContain(sq.id);
    await expectCode(server.requestToJoin(as('b'), sq.id), 'SQUAD_ARCHIVED');
    await expectCode(server.redeemInviteLink(as('b'), link.token), 'LINK_INVALID');
    await expectCode(server.respondInvitation(as('b'), inv.id, true), 'INVITE_NOT_PENDING');
    expect((await server.mySquads(as('a'))).limits.squads).toBe(0);
    expect(messaging.isMember(sq.conversationId!, 'a')).toBe(false);
  });

  test('removal revokes chat access; roles are separate from positions', async () => {
    const { server, as, messaging, user, squad, add } = setup();
    for (const id of ['a', 'b']) await user(id, [['football', 'Goalkeeper']]);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    expect(messaging.isMember(sq.conversationId!, 'b')).toBe(true);
    await server.setMemberRole(as('a'), sq.id, 'b', 'vice_captain');
    const d = await server.getSquad(as('a'), sq.id);
    expect(d.memberList!.find((m) => m.id === 'b')).toMatchObject({ role: 'vice_captain', position: 'Goalkeeper' });
    await expectCode(server.removeMember(as('b'), sq.id, 'a'), 'FORBIDDEN');
    await server.removeMember(as('a'), sq.id, 'b');
    expect(messaging.isMember(sq.conversationId!, 'b')).toBe(false);
  });
});

describe('Squad: messaging', () => {
  test('a non-member cannot message a private squad (API and Messages port)', async () => {
    const { server, as, messaging, user, squad } = setup();
    await user('a');
    await user('b');
    const sq = await squad('a', { visibility: 'private' });
    await expectCode(server.messageSquad(as('b'), sq.id), 'MESSAGING_FORBIDDEN');
    expect(() => messaging.send(sq.conversationId!, { id: 'b', name: 'B' }, 'hello')).toThrow(/Only members/);
    expect(() => messaging.listMessages(sq.conversationId!, 'b')).toThrow(/Only members/);
  });

  test('members get the group chat; non-members of a public squad get a direct chat with the captain', async () => {
    const { server, as, messaging, user, squad, add } = setup();
    for (const id of ['a', 'b', 'c']) await user(id);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    const group = await server.messageSquad(as('b'), sq.id);
    expect(group).toMatchObject({ kind: 'group', conversationId: sq.conversationId });
    messaging.send(group.conversationId, { id: 'b', name: 'B' }, 'Match on Sunday?');
    expect(messaging.listMessages(group.conversationId, 'a').messages).toHaveLength(1);
    const dm = await server.messageSquad(as('c'), sq.id);
    expect(dm.kind).toBe('direct');
    expect(messaging.isMember(dm.conversationId, 'a')).toBe(true);
  });

  test('direct messages respect the player privacy setting', async () => {
    const { server, as, user } = setup();
    for (const id of ['a', 'b']) await user(id);
    await server.updateMyProfile(as('b'), { privacy: { messages: 'friends' } });
    await expectCode(server.openDirectMessage(as('a'), 'b'), 'MESSAGING_FORBIDDEN');
    await server.sendFriendRequest(as('a'), 'b');
    await server.respondFriendRequest(as('b'), 'a', true);
    await expect(server.openDirectMessage(as('a'), 'b')).resolves.toHaveProperty('conversationId');
  });
});

describe('Squad: discovery, ranking, statistics, privacy', () => {
  test('only verified results count; team points and player points stay separate', async () => {
    const { server, as, user, squad, add } = setup();
    for (const id of ['a', 'b']) await user(id);
    const sq = await squad('a');
    await add(sq.id, 'a', 'b');
    const base = { sport: 'football', squadId: sq.id, opponent: 'X', score: '1–0', playedAt: new Date().toISOString() };
    await server.recordMatchResult({ ...base, externalId: 'v1', outcome: 'won', lineup: ['a'], status: 'verified' });
    await server.recordMatchResult({ ...base, externalId: 'p1', outcome: 'won', lineup: ['a', 'b'], status: 'pending' });
    await server.recordMatchResult({ ...base, externalId: 'd1', outcome: 'won', lineup: ['a', 'b'], status: 'disputed' });
    let d = await server.getSquad(as('a'), sq.id);
    expect(d).toMatchObject({ matches: 1, wins: 1, points: 3 });
    const pb = await server.getPlayer(as('a'), 'b');
    expect(pb.sports[0]).toMatchObject({ matches: 0, wins: 0, points: 0 }); // b wasn't in the verified line-up
    await server.recordMatchResult({ ...base, externalId: 'p1', outcome: 'won', lineup: ['a', 'b'], status: 'verified' });
    d = await server.getSquad(as('a'), sq.id);
    expect(d).toMatchObject({ matches: 2, wins: 2, points: 6 });
    expect((await server.getPlayer(as('a'), 'b')).sports[0]).toMatchObject({ wins: 1, points: 3 });
  });

  test('Find Players: filters combine; default sort is wins → points → recently active; ranks per sport', async () => {
    const { server, as, user, store, squad } = setup();
    await user('p1', [['football', 'Goalkeeper']]);
    await user('p2', [['football', 'Goalkeeper']]);
    await user('p3', [['football', 'Defender']]);
    await user('c1', [['cricket', 'Batter']]);
    const sq = await squad('p1');
    const res = (id: string, lineup: string[], outcome: 'won' | 'draw') =>
      server.recordMatchResult({ externalId: id, sport: 'football', squadId: sq.id, opponent: 'X', outcome, score: '1–0', lineup, playedAt: new Date().toISOString(), status: 'verified' });
    await res('r1', ['p1', 'p2'], 'won');
    await res('r2', ['p2'], 'draw');
    store.users.get('p3')!.lastActiveAt = 1;
    const page = await server.listPlayers(as('c1'), { sport: 'football' });
    expect(page.items.map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);
    expect(page.items.map((p) => p.sport.rank)).toEqual([1, 2, null]);
    const gk = await server.listPlayers(as('c1'), { sport: 'football', position: 'Goalkeeper', availability: 'open_to_invitations', city: 'Kochi' });
    expect(gk.items.map((p) => p.id)).toEqual(['p2', 'p1']);
    expect((await server.listPlayers(as('c1'), { sport: 'cricket' })).items.map((p) => p.id)).toEqual(['c1']);
    await expectCode(server.listPlayers(as('c1'), { sport: 'football', position: 'Bowler' }), 'VALIDATION');
  });

  test('pagination', async () => {
    const { server, as, user } = setup();
    for (let i = 0; i < 7; i++) await user(`u${i}`);
    const p1 = await server.listPlayers(as('u0'), { sport: 'football', pageSize: 3 });
    expect(p1).toMatchObject({ total: 7, page: 1, nextPage: 2 });
    const p3 = await server.listPlayers(as('u0'), { sport: 'football', pageSize: 3, page: 3 });
    expect(p3.items).toHaveLength(1);
    expect(p3.nextPage).toBeNull();
  });

  test('private profiles are hidden from search and from other viewers', async () => {
    const { server, as, user } = setup();
    await user('a');
    await user('b');
    await server.updateMyProfile(as('b'), { privacy: { profile: 'private' } });
    expect((await server.listPlayers(as('a'), { sport: 'football' })).items.map((p) => p.id)).toEqual(['a']);
    await expectCode(server.getPlayer(as('a'), 'b'), 'NOT_FOUND');
    await expect(server.getPlayer(as('b'), 'b')).resolves.toMatchObject({ isSelf: true });
  });

  test('friend requests are requests, not instant; mutual requests connect', async () => {
    const { server, as, user } = setup();
    await user('a');
    await user('b');
    expect(await server.sendFriendRequest(as('a'), 'b')).toBe('requested');
    expect(await server.sendFriendRequest(as('a'), 'b')).toBe('requested');
    expect((await server.getPlayer(as('b'), 'a')).friend).toBe('incoming');
    expect(await server.sendFriendRequest(as('b'), 'a')).toBe('friends');
  });

  test('Explore Teams filters and per-sport ranks; empty squads are never listed', async () => {
    const { server, as, user, squad } = setup();
    await user('a', [['football', 'Forward'], ['cricket', 'Batter']]);
    await user('b', [['football', 'Forward']]);
    const f = await squad('a', { visibility: 'private' });
    const c = await squad('a', { sport: 'cricket', category: 'Men' });
    const g = await squad('b', { lookingForPlayers: false });
    await server.recordMatchResult({ externalId: 'x', sport: 'cricket', squadId: c.id, opponent: 'Y', outcome: 'won', score: '100–90', lineup: ['a'], playedAt: new Date().toISOString(), status: 'verified' });
    expect((await server.listSquads(as('b'), { sport: 'football' })).items.map((x) => x.id).sort()).toEqual([f.id, g.id].sort());
    expect((await server.listSquads(as('b'), { visibility: 'private' })).items.map((x) => x.id)).toEqual([f.id]);
    expect((await server.listSquads(as('b'), { lookingForPlayers: true, sport: 'football' })).items.map((x) => x.id)).toEqual([f.id]);
    expect((await server.listSquads(as('b'), { category: 'Men' })).items.map((x) => x.id)).toEqual([c.id]);
    const cr = await server.listSquads(as('b'), { sport: 'cricket' });
    expect(cr.items[0]!.rank).toBe(1);
  });

  test('the seed obeys every rule', async () => {
    const { server, as } = setup();
    await seedSquads(server);
    const me = await server.mySquads(as('MM-482913'));
    expect(me.limits.squads).toBe(2);
    expect(me.invitations).toHaveLength(1);
    expect(me.requests).toHaveLength(1);
    const full = (await server.listSquads(as('MM-482913'), { sport: 'football', q: 'Aluva' })).items[0]!;
    expect(full).toMatchObject({ members: 5, maxMembers: 5, slots: 0, recruitment: 'closed' });
  });
});
