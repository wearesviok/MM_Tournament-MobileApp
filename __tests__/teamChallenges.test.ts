/// <reference types="jest" />
import { orderChallenges, rankTeams, DEFAULT_FILTERS, type TeamChallengeRow } from '@/services/teamChallenges';

const o = { id: 'x', name: 'X', short: 'X', initials: 'XX' };
const row = (id: string, status: TeamChallengeRow['status'], date: string, sentAt?: number): TeamChallengeRow => ({
  id,
  opponent: o,
  sport: 'cricket',
  status,
  date,
  time: '07:00',
  groundId: 'vyttila',
  sentAt,
});
const seed = (id: string, points: number, allPoints: number, w: number, lat = 10.0159, level: 'beginner' | 'advanced' = 'advanced') => ({
  id,
  name: id,
  short: id,
  initials: 'ZZ',
  level,
  points,
  allPoints,
  w,
  l: 1,
  lat,
  lng: 76.3419,
});
const KAKKANAD = { lat: 10.0159, lng: 76.3419 };

describe('team challenges', () => {
  it('lists just-sent first, then upcoming soonest, then past newest', () => {
    const r = orderChallenges([
      row('past-old', 'won', '2026-11-01'),
      row('up-late', 'upcoming', '2026-12-20'),
      row('past-new', 'lost', '2026-12-01'),
      row('up-soon', 'waiting', '2026-12-12'),
      row('sent', 'waiting', '2026-12-30', 5),
    ]);
    expect(r.map((x) => x.id)).toEqual(['sent', 'up-soon', 'up-late', 'past-new', 'past-old']);
  });

  it('ranks by season points (ties: more wins), marks my team, numbers ranks', () => {
    const r = rankTeams([seed('a', 900, 100, 5), seed('b', 1000, 50, 5), seed('mine', 900, 10, 7)], 'cricket', DEFAULT_FILTERS, KAKKANAD, 'mine');
    expect(r.map((x) => [x.id, x.rank])).toEqual([
      ['b', 1],
      ['mine', 2],
      ['a', 3],
    ]);
    expect(r.find((x) => x.mine)?.id).toBe('mine');
  });

  it('uses all-time points and applies distance / level filters (never hiding my team)', () => {
    const teams = [seed('near', 900, 100, 5), seed('far', 1000, 5000, 5, 10.5), seed('mine', 10, 10, 1, 10.5, 'beginner')];
    expect(rankTeams(teams, 'cricket', { ...DEFAULT_FILTERS, season: 'all', withinKm: null }, KAKKANAD, 'mine')[0]!.id).toBe('far');
    expect(rankTeams(teams, 'cricket', DEFAULT_FILTERS, KAKKANAD, 'mine').map((x) => x.id)).toEqual(['near', 'mine']);
    expect(rankTeams(teams, 'cricket', { ...DEFAULT_FILTERS, withinKm: null, level: 'advanced' }, KAKKANAD, 'mine').map((x) => x.id)).toEqual(['far', 'near', 'mine']);
  });
});
