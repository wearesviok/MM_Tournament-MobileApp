import { router } from 'expo-router';
import { data } from '@/data';
import { highlights } from './fixtures/mocks/highlights';
import { matches } from './fixtures/mocks/matches';
import { players } from './fixtures/mocks/people';
import { teams } from './fixtures/mocks/teams';
import { tournaments } from './fixtures/mocks/tournaments';
import { closeMini, miniAllowed, isMiniTucked, openFromDock, showMini, tuckMini } from '@/state/miniPlayer';
import { categoriesIn, filterMatches, filterVideos, finishedMatches, loadCatalog, matchStats, nextMatches, ordinal, relatedTo, searchAll, startingAt, statsOf, type Catalog } from '@/screens/highlights/model';

jest.mock('@/data', () => require('./fixtures/data'));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

let c: Catalog;
beforeAll(async () => {
  c = await loadCatalog();
});
const ids = (l: { id: string }[]) => l.map((x) => x.id);

describe('sample data is linked by id', () => {
  it('every video points at things that exist and agree with each other', () => {
    const has = (l: { id: string }[], id: string) => l.some((x) => x.id === id);
    for (const v of highlights) {
      const m = v.matchId ? matches.find((x) => x.id === v.matchId) : undefined;
      const bad = [
        v.matchId && !m && 'match',
        m && m.sport !== v.sport && 'sport',
        m && m.tournamentId !== v.tournamentId && 'tournament of match',
        m && v.teamIds.some((t) => t !== m.homeTeamId && t !== m.awayTeamId) && 'team not in match',
        v.tournamentId && !has(tournaments, v.tournamentId) && 'tournament',
        v.teamIds.some((t) => !has(teams, t)) && 'team',
        v.playerIds.some((p) => !has(players, p)) && 'player',
      ].filter(Boolean);
      expect([v.id, ...bad]).toEqual([v.id]);
    }
  });
  it('players, line-ups and player of the match exist, and the winner of the award played', () => {
    for (const p of players) if (p.teamId) expect(teams.map((t) => t.id)).toContain(p.teamId);
    for (const m of matches) {
      for (const l of [...(m.lineups?.home ?? []), ...(m.lineups?.away ?? [])]) if (l.playerId) expect(players.map((p) => p.id)).toContain(l.playerId);
      if (!m.playerOfMatchId) continue;
      const p = players.find((x) => x.id === m.playerOfMatchId);
      expect([m.homeTeamId, m.awayTeamId]).toContain(p?.teamId);
    }
  });
});

describe('what visitors can see', () => {
  it('never shows pending, unpublished or private videos', async () => {
    for (const id of ['h-pending', 'h-private', 'h-unpublished']) {
      expect(ids(highlights)).toContain(id);
      expect(ids(c.videos)).not.toContain(id);
      expect(await data.getHighlight(id)).toBeNull();
    }
  });
  it('never lists a private player', () => {
    for (const p of players.filter((x) => x.visibility !== 'public')) expect(c.players.has(p.id)).toBe(false);
  });
  it('keeps single players out of the team list', () => {
    expect([...c.teams.keys()].some((id) => id.startsWith('p-'))).toBe(false);
  });
});

describe('search', () => {
  it('finds players, teams, tournaments and matches in any word order', () => {
    expect(ids(searchAll(c, 'jithin').videos)).toEqual(['h6']);
    expect(ids(searchAll(c, 'warriors knights').videos)).toEqual(expect.arrayContaining(['h14', 'h16']));
    expect(searchAll(c, 'ARUN kakkanad').players.length).toBe(1);
    expect(searchAll(c, 'kaloor').matches.length).toBeGreaterThan(0);
    expect(searchAll(c, 'zzz')).toEqual({ videos: [], matches: [], players: [], teams: [] });
  });
  it('a fixture whose teams are not known yet has no page to open, so it is not offered', () => {
    for (const m of searchAll(c, 'kochi').matches) expect(m.homeTeamId && m.awayTeamId).toBeTruthy();
  });
});

describe('lists', () => {
  it('videos are newest first', () => {
    const at = c.videos.map((v) => v.publishedAt);
    expect(at).toEqual([...at].sort().reverse());
  });
  it('results follow sport and search, newest first, and hold finished games only', () => {
    const all = finishedMatches(c);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((m) => m.status === 'completed')).toBe(true);
    expect(all.map((m) => m.startTime)).toEqual(all.map((m) => m.startTime).sort().reverse());
    expect(finishedMatches(c, 'cricket').every((m) => m.sport === 'cricket')).toBe(true);
    expect(finishedMatches(c, undefined, 'zzz')).toEqual([]);
  });
  it('related videos start with the same match and never include the video itself', () => {
    const v = c.videos.find((x) => x.id === 'h1')!;
    const r = relatedTo(v, c);
    expect(r[0]!.matchId).toBe(v.matchId);
    expect(ids(r)).not.toContain('h1');
  });
  it('team record adds up and the final winner is a champion', () => {
    for (const x of c.teams.values()) expect(x.won + x.lost + x.drawn).toBe(x.played);
    expect(c.teams.get('t-alv-royals')!.titles.map((t) => t.id)).toEqual(['tr-veterans-cricket']);
  });
  it('shows a bowler’s wickets first, and spells places', () => {
    expect(statsOf(c.players.get('MM_482914')!)[0]).toEqual({ label: 'Wickets', value: '9' });
    expect([1, 2, 3, 4, 11, 12, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '21st']);
  });
});

it('every live match has a live video, and no other match does', () => {
  expect(matches.some((m) => m.status === 'live')).toBe(true);
  for (const m of matches) expect([m.id, !!m.liveStreamUrl]).toEqual([m.id, m.status === 'live']);
});

it('full screen starts with the tapped match and still reaches every other one', () => {
  const l = ['a', 'b', 'c'].map((id) => ({ id }));
  expect(ids(startingAt(l, 'b'))).toEqual(['b', 'c', 'a']);
  expect(ids(startingAt(l, 'zzz'))).toEqual(['a', 'b', 'c']);
});

it('the small video stays off forms, payment, chat and full-screen pages', () => {
  for (const p of ['/', '/tournaments', '/challenges', '/highlights', '/profile', '/match/m-1', '/tournament/tr-1', '/highlights/player/x']) expect([p, miniAllowed(p)]).toEqual([p, true]);
  for (const p of ['/tournament/tr-1/register', '/tournament/map', '/highlights/watch', '/highlights/h1', '/highlights/live/m-1', '/squad/chat/1', '/organise/new', '/profile/payments', '/onboarding', '/auth/sign-in', '/registered/1', '/challenge/new']) expect([p, miniAllowed(p)]).toEqual([p, false]);
});

describe('filters', () => {
  it('matches and videos by sport, tournament and team; videos also by category and date', () => {
    expect(filterMatches(c, { sport: 'football' }).every((m) => m.sport === 'football')).toBe(true);
    expect(filterMatches(c, { teamId: 't-kak-strikers' }).every((m) => [m.homeTeamId, m.awayTeamId].includes('t-kak-strikers'))).toBe(true);
    expect(filterMatches(c, { category: 'goals', date: 'today' })).toHaveLength(c.matches.size);
    expect(filterVideos(c, { tournamentId: 'tr-u17-badminton' })).toHaveLength(2);
    expect(ids(filterVideos(c, { teamId: 't-marine-utd', category: 'goals' }))).toEqual(['h10']);
    expect(ids(filterVideos(c, { date: 'week' }))).not.toContain('h17');
    expect(ids(filterVideos(c, { date: 'month' }))).toContain('h17');
    expect(categoriesIn(filterVideos(c, { sport: 'pickleball' }))).toEqual(['rallies']);
  });
  it('search keeps to the chosen filters', () => {
    const r = searchAll(c, 'kaloor', { sport: 'football' });
    expect(r.teams.length).toBeGreaterThan(0);
    expect([...r.teams, ...r.matches, ...r.videos].every((x) => x.sport === 'football')).toBe(true);
  });
});

it('upcoming stops at the day after tomorrow, soonest first', () => {
  const next = nextMatches([...c.matches.values()]);
  expect(ids(next)).toContain('m-sch-3');
  expect(ids(next)).toContain('m-sch-5');
  expect(ids(next)).not.toContain('m-sch-6');
  expect(next.map((m) => m.startTime)).toEqual(next.map((m) => m.startTime).sort());
});

it('every live match has three statistics taken from its own score', () => {
  const of = (id: string) => matchStats(c.matches.get(id)!).map((s) => [s.key, s.home, s.away]);
  expect(of('m-live-t20-qf')).toEqual([['winChance', 58, 42], ['runRate', 8.4, 8.1], ['wicketsLost', 6, 4]]);
  expect(of('m-live-u17-league')).toEqual([['possession', 54, 46], ['goals', 2, 1], ['cards', 0, 1]]);
  // The game being played is not won yet.
  expect(of('m-live-u17-badminton-sf')).toEqual([['thisGame', 14, 11], ['gamesWon', 1, 0], ['totalPoints', 35, 29]]);
  expect(of('m-live-pickle-pool')).toEqual([['thisGame', 6, 7], ['gamesWon', 1, 0], ['totalPoints', 17, 15]]);
});

it('the small video stays at the side until it is brought back, and a new one starts opened out', () => {
  const v = (id: string) => ({ id, title: id, source: 1, cover: 1, at: 0 });
  tuckMini(true);
  expect(isMiniTucked()).toBe(false); // nothing is playing
  showMini(v('a'));
  tuckMini(true);
  expect(isMiniTucked()).toBe(true);
  tuckMini(false);
  expect(isMiniTucked()).toBe(false);
  tuckMini(true);
  showMini(v('b'));
  expect(isMiniTucked()).toBe(false);
  closeMini();
});

test('the Highlights button opens the videos the first time, then brings the page back as it was left', () => {
  const go = jest.spyOn(router, 'navigate').mockImplementation(() => {});
  openFromDock(false);
  expect(go).toHaveBeenCalledTimes(1);
  openFromDock(false); // back from another page
  expect(go).toHaveBeenCalledTimes(1);
  openFromDock(true); // pressed while on the page
  expect(go).toHaveBeenCalledTimes(2);
  go.mockRestore();
});
