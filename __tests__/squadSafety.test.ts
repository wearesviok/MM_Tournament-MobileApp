/// <reference types="jest" />
import { createInAppMessages } from '@/messaging/inAppMessages';
import { isSquadError, type SquadErrorCode } from '@/squad/server/errors';
import { createSquadServer, type Ctx } from '@/squad/server/server';
import { createStore } from '@/squad/server/store';

const KOCHI = { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' };
const DAY = 86_400_000;
const NOW = Date.parse('2026-12-18T10:00:00Z');

function setup() {
  let t = NOW;
  const server = createSquadServer({ store: createStore({ now: () => t }), messaging: createInAppMessages() });
  const as = (userId: string | null): Ctx => ({ userId });
  const user = (id: string, name = `Player ${id}`, minor = false) =>
    server.syncUser({ id, name, minor, location: KOCHI, sports: [{ sport: 'football', position: 'Forward', skill: 'intermediate' as const }] });
  let n = 0;
  const win = (id: string, daysAgo = 1, outcome: 'won' | 'lost' = 'won') =>
    server.recordMatchResult({ externalId: `x${++n}`, sport: 'football', squadId: null, opponent: 'X', outcome, score: '1–0', lineup: [id], playedAt: new Date(NOW - daysAgo * DAY).toISOString(), status: 'verified' });
  const connect = async (a: string, b: string) => {
    await server.sendFriendRequest(as(a), b);
    await server.respondFriendRequest(as(b), a, true);
  };
  return { server, as, user, win, connect, advance: (ms: number) => (t += ms) };
}
async function expectCode(p: Promise<unknown>, code: SquadErrorCode) {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  expect(isSquadError(e, code)).toBe(true);
}

describe('follow', () => {
  it('follow, follow back, unfollow; following twice changes nothing', async () => {
    const { server, as, user } = setup();
    await user('a');
    await user('b');
    await server.followPlayer(as('a'), 'b');
    await server.followPlayer(as('a'), 'b');
    expect((await server.listFollows(as('b'))).followers).toMatchObject([{ id: 'a', iFollow: false }]);
    await server.followPlayer(as('b'), 'a');
    expect((await server.listFollows(as('b'))).followers[0]?.iFollow).toBe(true);
    await server.unfollowPlayer(as('a'), 'b');
    expect((await server.listFollows(as('b'))).followers).toEqual([]);
    await expectCode(server.followPlayer(as('a'), 'a'), 'VALIDATION');
  });
});

describe('block and report', () => {
  it('blocking ends the connection and follows, and works both ways until undone', async () => {
    const { server, as, user, connect } = setup();
    await user('a');
    await user('b');
    await connect('a', 'b');
    await server.followPlayer(as('b'), 'a');
    await server.blockPlayer(as('a'), 'b');
    expect((await server.listFriends(as('a'))).friends).toEqual([]);
    expect((await server.listFollows(as('a'))).followers).toEqual([]);
    for (const [x, y] of [['a', 'b'], ['b', 'a']] as const) {
      await expectCode(server.getPlayer(as(x), y), 'NOT_FOUND');
      await expectCode(server.followPlayer(as(x), y), 'NOT_FOUND');
      await expectCode(server.sendFriendRequest(as(x), y), 'NOT_FOUND');
      expect(server.chatAllowed(x, y)).toBe(false);
    }
    expect(await server.listBlocked(as('a'))).toMatchObject([{ id: 'b' }]);
    expect(await server.listBlocked(as('b'))).toEqual([]); // the other side isn't told
    await server.unblockPlayer(as('a'), 'b');
    expect((await server.getPlayer(as('a'), 'b')).id).toBe('b');
  });
  it('a report needs a real reason and another player', async () => {
    const { server, as, user } = setup();
    await user('a');
    await user('b');
    await server.reportPlayer(as('a'), 'b', { reason: 'fake' });
    await expectCode(server.reportPlayer(as('a'), 'b', { reason: 'rude' as never }), 'VALIDATION');
    await expectCode(server.reportPlayer(as('a'), 'a', { reason: 'fake' }), 'VALIDATION');
  });
});

describe('under 18', () => {
  it('starts private; strangers get a first name only and adults can’t reach them', async () => {
    const { server, as, user } = setup();
    await user('kid', 'Anu Mary Joseph', true);
    await user('adult');
    const seen = await server.getPlayer(as('adult'), 'kid');
    expect(seen).toMatchObject({ name: 'Anu', detailsVisible: false, sports: [], history: [], canMessage: false, canFollow: false, location: { city: '', district: '' } });
    expect(JSON.stringify(seen)).not.toContain('Joseph');
    await expectCode(server.followPlayer(as('adult'), 'kid'), 'FORBIDDEN');
    await expectCode(server.sendFriendRequest(as('adult'), 'kid'), 'FORBIDDEN');
    expect(server.chatAllowed('adult', 'kid')).toBe(false);
  });
});

describe('what others see', () => {
  it('the preview is a stranger’s view, with nothing private in it', async () => {
    const { server, as, user, win } = setup();
    await user('a', 'Anu Joseph');
    await win('a');
    const p = await server.myPublicProfile(as('a'));
    expect(p).toMatchObject({ isSelf: false, detailsVisible: true });
    expect(p?.history).toHaveLength(1);
    expect(p?.privacy).toBeUndefined();
    await server.updateMyProfile(as('a'), { privacy: { profile: 'members' } });
    expect(await server.myPublicProfile(as('a'))).toMatchObject({ detailsVisible: false, sports: [], history: [], squads: [] });
    await server.updateMyProfile(as('a'), { privacy: { profile: 'private' } });
    expect(await server.myPublicProfile(as('a'))).toBeNull();
  });
});

describe('ranking', () => {
  it('needs three verified matches, then shows the change since last week', async () => {
    const { server, as, user, win } = setup();
    await user('a');
    await user('b');
    await win('a', 20);
    await win('a', 19);
    expect((await server.myRankings(as('a')))[0]).toMatchObject({ rank: null, matchesNeeded: 1 });
    await win('a', 18);
    for (const d of [20, 19, 18, 17]) await win('b', d);
    expect((await server.myRankings(as('a')))[0]).toMatchObject({ scope: 'city', rank: 2, change: 0, matchesNeeded: 0 });
    await win('a', 2);
    await win('a', 1);
    expect((await server.myRankings(as('a')))[0]).toMatchObject({ rank: 1, change: 1 });
  });
});
