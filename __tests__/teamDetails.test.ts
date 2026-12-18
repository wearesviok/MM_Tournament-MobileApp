jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { getTeamDetails, lastMatches, meetingLine, meetingsWith } from '@/services/teamDetails';
import { allMyTeamChallenges, rankedTeam, teamIdFor } from '@/services/teamChallenges';
import type { MatchHistoryItem } from '@/squad/types';

const h = (id: string, day: string, squadName = 'Eagles', sport = 'cricket'): MatchHistoryItem => ({ id, sport, playedAt: day, squadName, opponent: 'X', outcome: 'won', score: '1', points: 1 });

test('a team match played by two players counts once, newest first, only for that team and sport', () => {
  const a = [h('1', '2026-01-01'), h('2', '2026-01-03'), h('9', '2026-01-09', 'Others')];
  const b = [h('2', '2026-01-03'), h('3', '2026-01-02'), h('8', '2026-01-08', 'Eagles', 'football')];
  expect(lastMatches([a, b], 'Eagles', 'cricket').map((x) => x.id)).toEqual(['2', '3', '1']);
  expect(lastMatches([a, b], 'Eagles', 'cricket', 1)).toHaveLength(1);
});
test('meeting line names draws only when there are some', () => {
  expect(meetingLine([{ outcome: 'won' }, { outcome: 'won' }, { outcome: 'lost' }])).toBe('You won 2 · They won 1');
  expect(meetingLine([{ outcome: 'draw' }])).toBe('You won 0 · They won 0 · Drawn 1');
});
test('meetings are finished team matches against that team', async () => {
  const rows = meetingsWith(await allMyTeamChallenges(), 'xt-edp-eagles');
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => r.status === 'completed' && r.opponent.id === 'xt-edp-eagles')).toBe(true);
});
test('a ranked team is found by id, and a squad by its name and sport', async () => {
  expect(await rankedTeam('xt-edp-eagles')).toMatchObject({ name: 'Edappally Eagles', rank: 1 });
  expect(await rankedTeam('nope')).toBeUndefined();
  expect(teamIdFor('Edappally Eagles', 'cricket')).toBe('xt-edp-eagles');
  expect(teamIdFor('Edappally Eagles', 'football')).toBeUndefined();
});
test('team page: full details for a team with a squad, still opens for one without', async () => {
  const d = (await getTeamDetails('xt-edp-eagles'))!;
  expect(d.players.map((p) => p.name)).toContain('Rahul Menon');
  expect(d.last.map((x) => x.outcome)).toEqual(['draw', 'won', 'won']);
  const bare = (await getTeamDetails('xt-infopark-xi'))!;
  expect(bare.players).toEqual([]);
  expect(await getTeamDetails('nope')).toBeNull();
});
