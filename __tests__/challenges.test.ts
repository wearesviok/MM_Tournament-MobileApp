jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
/// <reference types="jest" />
import { filterChallenges, isSearching, queryFromParams, rankTeams, rematchState } from '@/screens/challenges/logic';
import type { Challenge, OpponentState, RankedTeam, Side } from '@/services/challenges';

const NOW = new Date(2026, 11, 4); // Fri 4 Dec 2026
const side = (id: string, name: string, kind: Side['kind'] = 'team'): Side => ({ id, name, initials: name.slice(0, 2).toUpperCase(), color: '#1240D6', kind });
const venue = (name: string, area: string) => ({ name, area, lat: 10, lng: 76 });
const ch = (p: Partial<Challenge> & Pick<Challenge, 'id'>): Challenge => ({
  title: 'Friendly',
  sport: 'cricket',
  format: 'T10',
  level: 'intermediate',
  status: 'open',
  date: '2026-12-06',
  time: '07:00',
  venue: venue('Maidaan Turf', 'Kakkanad'),
  challenger: side('xt-eagles', 'Edappally Eagles'),
  mine: false,
  ...p,
});

const strikers = side('team-strikers', 'Kakkanad Strikers');
const knights = side('xt-knights', 'Kaloor Knights');
const LIST: Challenge[] = [
  ch({ id: 'a', title: 'Sunday T10 friendly' }),
  ch({
    id: 'b',
    title: 'Evening 5s',
    sport: 'football',
    level: 'beginner',
    challenger: side('xt-waves', 'Blue Waves'),
    venue: venue('InfoPark Arena', 'Kakkanad'),
    date: '2026-12-05',
  }),
  ch({ id: 'c', title: 'League decider', status: 'upcoming', challenger: strikers, opponent: knights, mine: true, venue: venue('Kaloor Ground', 'Kaloor'), date: '2026-12-08' }),
  ch({ id: 'd', title: 'Old match', status: 'completed', challenger: strikers, opponent: knights, mine: true, date: '2026-11-20' }),
];

describe('search', () => {
  it('matches title, sport, team, opponent and location (case-insensitive)', () => {
    expect(filterChallenges(LIST, { q: 'sunday' }, undefined, NOW).map((c) => c.id)).toEqual(['a']);
    expect(filterChallenges(LIST, { q: 'FOOTBALL' }, undefined, NOW).map((c) => c.id)).toEqual(['b']);
    expect(filterChallenges(LIST, { q: 'strikers' }, undefined, NOW).map((c) => c.id)).toEqual(['c', 'd']);
    expect(filterChallenges(LIST, { q: 'knights' }, undefined, NOW).map((c) => c.id)).toEqual(['c', 'd']);
    expect(filterChallenges(LIST, { q: 'kaloor ground' }, undefined, NOW).map((c) => c.id)).toEqual(['c']);
  });
  it('uses the display sport name too', () => {
    expect(filterChallenges(LIST, { q: 'soccer' }, (id) => (id === 'football' ? 'Soccer' : id), NOW).map((c) => c.id)).toEqual(['b']);
  });
  it('filters by several sports at once', () => {
    expect(filterChallenges(LIST, { sports: ['cricket', 'football'] }, undefined, NOW)).toHaveLength(4);
    expect(filterChallenges(LIST, { sports: ['football'] }, undefined, NOW).map((c) => c.id)).toEqual(['b']);
  });
  it('combines filters with AND', () => {
    expect(filterChallenges(LIST, { sports: ['cricket'], status: 'open' }, undefined, NOW).map((c) => c.id)).toEqual(['a']);
    expect(filterChallenges(LIST, { level: 'beginner' }, undefined, NOW).map((c) => c.id)).toEqual(['b']);
    expect(filterChallenges(LIST, { status: 'completed' }, undefined, NOW).map((c) => c.id)).toEqual(['d']);
    expect(filterChallenges(LIST, { date: 'next7' }, undefined, NOW).map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(filterChallenges(LIST, { date: 'past30', status: 'completed' }, undefined, NOW).map((c) => c.id)).toEqual(['d']);
  });
  it('returns nothing for a miss (empty state)', () => {
    expect(filterChallenges(LIST, { q: 'zzz' }, undefined, NOW)).toEqual([]);
  });
  it('reads the search from the URL and ignores bad values', () => {
    expect(queryFromParams({ q: 'eagles', sports: 'cricket,football', level: 'pro', status: 'open', date: 'next7' })).toEqual({
      q: 'eagles',
      sports: ['cricket', 'football'],
      level: undefined,
      status: 'open',
      date: 'next7',
    });
    expect(queryFromParams({}).sports).toBeUndefined();
    expect(isSearching({})).toBe(false);
    expect(isSearching({ q: '  ' })).toBe(false);
    expect(isSearching({ status: 'open' })).toBe(true);
    expect(isSearching({ sports: ['cricket'] })).toBe(false);
  });
});

describe('rematch', () => {
  const done = (id: string, opponent: Side): Challenge => ch({ id, status: 'completed', mine: true, challenger: strikers, opponent });
  const ok: Record<string, OpponentState> = {};
  it('is available against an existing opponent', () => {
    const c = done('d1', knights);
    expect(rematchState(c, [c], ok)).toBe('available');
  });
  it('is pending when a challenge against the same opponent is waiting', () => {
    const c = done('d1', knights);
    const pending = ch({ id: 'p1', status: 'pending', mine: true, challenger: strikers, opponent: knights });
    expect(rematchState(c, [c, pending], ok)).toBe('pending');
  });
  it('is hidden when the opponent is gone or has blocked the player', () => {
    const c = done('d1', knights);
    expect(rematchState(c, [c], { 'xt-knights': { exists: false, blockedMe: false } })).toBe('hidden');
    expect(rematchState(c, [c], { 'xt-knights': { exists: true, blockedMe: true } })).toBe('hidden');
  });
  it('treats the challenger as the opponent when they challenged me', () => {
    const c = ch({ id: 'd2', status: 'completed', mine: true, challenger: knights, opponent: strikers });
    const pending = ch({ id: 'p2', status: 'pending', mine: true, challenger: strikers, opponent: knights });
    expect(rematchState(c, [c, pending], ok)).toBe('pending');
  });
});

describe('team recommendations', () => {
  const team = (id: string, sport: string, level: RankedTeam['level'], distanceKm: number): RankedTeam => ({
    id,
    name: id,
    initials: 'XX',
    color: '#1240D6',
    sport,
    level,
    members: 10,
    area: 'Kakkanad',
    lat: 10,
    lng: 76,
    distanceKm,
  });
  const TEAMS = [
    team('mine', 'cricket', 'advanced', 0.1),
    team('far-same', 'cricket', 'advanced', 9),
    team('near-same', 'cricket', 'advanced', 2),
    team('near-beginner', 'cricket', 'beginner', 1),
    team('football-one', 'football', 'intermediate', 1),
    team('chess-club', 'chess', 'advanced', 1),
  ];
  const skills = [
    { sport: 'cricket', level: 'advanced' as const },
    { sport: 'football', level: 'beginner' as const },
  ];
  it('only includes my sports and leaves out my own teams', () => {
    const ids = rankTeams(TEAMS, skills, new Set(['mine'])).map((t) => t.id);
    expect(ids).not.toContain('mine');
    expect(ids).not.toContain('chess-club');
  });
  it('ranks the same skill level first, then distance', () => {
    expect(rankTeams(TEAMS, skills, new Set(['mine']), ['cricket']).map((t) => t.id)).toEqual(['near-same', 'far-same', 'near-beginner']);
  });
  it('defaults to my sports; an extra selected sport comes after them', () => {
    expect(rankTeams(TEAMS, skills, new Set(['mine'])).map((t) => t.sport)).not.toContain('chess');
    const ids = rankTeams(TEAMS, skills, new Set(['mine']), ['cricket', 'chess']).map((t) => t.id);
    expect(ids[ids.length - 1]).toBe('chess-club');
  });
  it('returns nothing when the profile has no sports (prompt instead)', () => {
    expect(rankTeams(TEAMS, [], new Set())).toEqual([]);
  });
});

describe('challenge sheet helpers', () => {
  const { suggestSlots, fmtTime, outcomeLabel } = jest.requireActual('@/screens/challenges/logic') as typeof import('@/screens/challenges/logic');
  const { draftKind, resultIsVerified } = jest.requireActual('@/services/challenges') as typeof import('@/services/challenges');

  it('puts the next weekend slot first, then the next days in order', () => {
    const s = suggestSlots(NOW); // Fri 4 Dec → Sat 5 is best
    expect(s).toHaveLength(4);
    expect(s[0]).toMatchObject({ date: '2026-12-05', time: '07:00', suggested: true, label: 'Sat 5 · 7:00 AM' });
    expect(s.slice(1).map((x) => x.date)).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
    expect(s[2]!.time).toBe('19:00'); // Monday evening
  });

  it("reuses the last match's time for a rematch", () => {
    expect(suggestSlots(NOW, '06:30').every((x) => x.time === '06:30')).toBe(true);
  });

  it('formats times and outcomes', () => {
    expect(fmtTime('00:15')).toBe('12:15 AM');
    expect(fmtTime('19:00')).toBe('7:00 PM');
    expect(outcomeLabel('win')).toBe('Won');
    expect(outcomeLabel('loss')).toBe('Lost');
  });

  it('stores Open as a visibility flag on a Team or Player challenge', () => {
    expect(draftKind({ type: 'open', openKind: 'player' })).toEqual({ kind: 'player', visibility: 'open' });
    expect(draftKind({ type: 'open' })).toEqual({ kind: 'team', visibility: 'open' });
    expect(draftKind({ type: 'fitness' })).toEqual({ kind: 'fitness', visibility: 'direct' });
  });

  it('needs both sides to sign off before a result is verified', () => {
    expect(resultIsVerified({ mine: true, theirs: false })).toBe(false);
    expect(resultIsVerified({ mine: true, theirs: true })).toBe(true);
  });
});
