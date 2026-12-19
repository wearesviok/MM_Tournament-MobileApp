/// <reference types="jest" />
import type { Match } from '@/data/types';
import { matches } from './fixtures/mocks/matches';
import { tournaments } from './fixtures/mocks/tournaments';
import { filterLive, liveTournaments } from '@/screens/tournament/liveNow';

jest.mock('@/data', () => require('./fixtures/data'));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const live = liveTournaments(tournaments, matches);
const ids = (l: typeof live) => l.map((x) => x.t.id);

it('lists each tournament with a live game once, and no other', () => {
  const want = new Set(matches.filter((m) => m.status === 'live' && m.tournamentId).map((m) => m.tournamentId));
  expect(new Set(ids(live))).toEqual(want);
  expect(live).toHaveLength(want.size);
  expect(ids(live)).toContain('tr-kochi-t20-premier');
  expect(ids(live)).not.toContain('tr-veterans-cricket');
});

it('picks the game closest to its end when a tournament has two', () => {
  const m = matches.find((x) => x.status === 'live' && x.score.kind === 'goals')!;
  const early: Match = { ...m, id: 'early', live: { ...m.live, clock: "5'" } };
  const out = liveTournaments(tournaments, [early, m]);
  expect(out.map((x) => x.match.id)).toEqual([m.id]);
});

it('skips live games without a known tournament', () => {
  const m = matches.find((x) => x.status === 'live')!;
  expect(liveTournaments(tournaments, [{ ...m, tournamentId: undefined }, { ...m, tournamentId: 'gone' }])).toEqual([]);
  expect(liveTournaments(tournaments, [])).toEqual([]);
});

it('follows the sport and the search text', () => {
  expect(ids(filterLive(live, 'football'))).toEqual(['tr-u17-football-league']);
  expect(ids(filterLive(live, undefined, ' kochi t20 '))).toEqual(['tr-kochi-t20-premier']);
  expect(filterLive(live, 'football', 'kochi t20')).toEqual([]);
  expect(filterLive(live)).toEqual(live);
});
