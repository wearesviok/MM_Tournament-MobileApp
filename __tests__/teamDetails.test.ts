jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { getTeamDetails, lastMatches, meetingLine, meetingsWith } from '@/services/teamDetails';
import type { TeamChallengeRow } from '@/services/teamChallenges';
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
test('meetings are finished team matches against that team', () => {
  const row = (id: string, over: Partial<TeamChallengeRow> = {}) => ({ id, category: 'team', status: 'completed', outcome: 'won', date: '2026-01-01', opponent: { id: 't1' }, ...over }) as TeamChallengeRow;
  const rows = [row('old'), row('new', { date: '2026-02-01' }), row('other', { opponent: { id: 't2' } as never }), row('open', { status: 'accepted', outcome: undefined }), row('solo', { category: 'player' })];
  expect(meetingsWith(rows, 't1').map((r) => r.id)).toEqual(['new', 'old']);
});
test('an unknown team has no page', async () => {
  expect(await getTeamDetails('nope')).toBeNull();
});
