/// <reference types="jest" />
import { winnerOf } from '@/components/live/matchCentreModel';
import { data } from '@/data';
import type { Match } from '@/data/types';
import { matches } from './fixtures/mocks/matches';
import { tournaments } from './fixtures/mocks/tournaments';
import { buildHub, dayOf, shortStage, stageOf, tableColumns } from '@/screens/tournament/hubModel';

jest.mock('@/data', () => require('./fixtures/data'));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const hubOf = (id: string) => {
  const t = tournaments.find((x) => x.id === id)!;
  return buildHub(t, matches.filter((m) => m.tournamentId === id), data.getTeam);
};

it('reads the stage text', () => {
  expect(stageOf('Pool B')).toEqual({ kind: 'group', group: 'B' });
  expect(stageOf('Quarter-final 3')).toEqual({ kind: 'knockout', round: 'Quarter-final', code: 'QF 3' });
  expect(stageOf('Final (if Arjun M. wins)')).toEqual({ kind: 'knockout', round: 'Final', code: 'Final' });
  expect(stageOf('Round of 16')).toEqual({ kind: 'knockout', round: 'Round of 16', code: 'Round of 16' });
  expect(stageOf('Matchday 5')).toEqual({ kind: 'league' });
  expect(shortStage('Group A')).toBe('Group A');
});

it('groups and knockout: the top two of each group are the quarter-finalists', () => {
  const h = hubOf('tr-kochi-t20-premier');
  expect(h.standings.map((g) => g.title)).toEqual(['Group A', 'Group B', 'Group C', 'Group D']);
  for (const g of h.standings) {
    expect(g.rows.map((r) => r.played)).toEqual([3, 3, 3, 3]);
    expect(g.rows.map((r) => r.points)).toEqual([6, 4, 2, 0]);
  }
  expect(h.throughNote).toBe('Top 2 go to the quarter-finals');
  const through = h.standings.flatMap((g) => g.rows.filter((r) => r.through).map((r) => r.entryId)).sort();
  const qf = h.knockout[0]!;
  expect(qf.matches.map((m) => m.stage)).toEqual(['Quarter-final 1', 'Quarter-final 2', 'Quarter-final 3', 'Quarter-final 4']);
  // Every team plays exactly one quarter-final.
  expect(qf.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]).sort()).toEqual(through);
  expect(h.knockout.map((k) => k.round)).toEqual(['Quarter-final', 'Semi-final', 'Final']);
  expect(h.live).toHaveLength(1);
});

it('league: draws count, no knockout', () => {
  const h = hubOf('tr-u17-football-league');
  expect(h.knockout).toEqual([]);
  expect(h.throughNote).toBe('');
  expect(h.standings).toHaveLength(1);
  const rows = h.standings[0]!.rows;
  expect(rows).toHaveLength(6);
  expect(rows.every((r) => r.played === 5)).toBe(true);
  expect(rows[0]).toMatchObject({ name: 'Vyttila Youth FC', won: 3, drawn: 2, lost: 0, points: 11 });
  expect(rows.reduce((n, r) => n + r.tieBreak, 0)).toBe(0);
  expect(tableColumns('football', rows).draws).toBe(true);
});

it('knockout only: no table', () => {
  const h = hubOf('tr-u17-badminton');
  expect(h.standings).toEqual([]);
  expect(h.knockout.map((k) => k.round)).toEqual(['Quarter-final', 'Semi-final', 'Final']);
});

it('a side bowled out counts its full overs in the run rate', () => {
  const inn = (runs: number, wickets: number, overs: string) => ({ runs, wickets, overs });
  const m = { ...matches.find((x) => x.id === 'm-res-10')!, score: { kind: 'cricket', home: inn(200, 3, '20.0'), away: inn(100, 10, '10.0') } } as Match;
  const h = buildHub({ sport: 'cricket', teamIds: [] }, [m], data.getTeam);
  expect(h.standings[0]!.rows[0]!.tieBreak).toBe(5);
  expect(tableColumns('cricket', h.standings[0]!.rows).tie(h.standings[0]!.rows[1]!)).toBe('−5.00');
});

it('sample results: the written result names the winner', () => {
  for (const m of matches.filter((x) => x.status === 'completed')) {
    const w = winnerOf(m);
    if (w) expect(m.result!.startsWith(data.getTeam(w === 'home' ? m.homeTeamId : m.awayTeamId).name)).toBe(true);
    else expect(m.result).toMatch(/draw/i);
  }
});

it('days', () => {
  const now = new Date(2026, 11, 18, 12);
  const at = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString();
  expect([dayOf(at(18, 23), now), dayOf(at(19, 1), now), dayOf(at(17), now), dayOf(at(16), now)]).toEqual(['Today', 'Tomorrow', 'Yesterday', 'Wed 16 Dec']);
});
