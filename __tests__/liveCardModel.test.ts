/// <reference types="jest" />
import { byClosestFinish, finishProgress, toLiveCardModel } from '@/components/live/liveCardModel';
import type { Match } from '@/data/types';

jest.mock('@/data', () => {
  const teams: Record<string, object> = {
    't-kak-strikers': { id: 't-kak-strikers', name: 'Kakkanad Strikers', shortName: 'KKS', color: '#123456' },
    't-edp-eagles': { id: 't-edp-eagles', name: 'Edappally Eagles', shortName: 'EDE', color: '#654321' },
  };
  return {
    data: { getTeam: (id: string) => teams[id] },
    groundById: () => ({ name: 'Vyttila Cricket Ground' }),
    tournamentById: () => ({ name: 'Kochi T20 Premier Cup' }),
  };
});

const base: Omit<Match, 'sport' | 'score'> = {
  id: 'm1',
  tournamentId: 'tr-kochi-t20-premier',
  status: 'live',
  homeTeamId: 't-kak-strikers',
  awayTeamId: 't-edp-eagles',
  statusText: '',
  groundId: 'g-vyttila-cricket',
  startTime: '2026-12-08T10:00:00Z',
  stage: 'Quarter-final 2',
  events: [],
  lastUpdated: '2026-12-08T10:00:00Z',
};
const chase: Match = {
  ...base,
  sport: 'cricket',
  score: { kind: 'cricket', home: { runs: 168, wickets: 6, overs: '20.0' }, away: { runs: 142, wickets: 4, overs: '17.3' }, target: 169, maxOvers: 20 },
  live: { activeSide: 'away', thisOver: ['1', '4', 'W', '0', '6', '1'] },
};

describe('toLiveCardModel', () => {
  it('cricket chase: batting side on top, need X off Y, chase bar, rates, a11y sentence', () => {
    const m = toLiveCardModel(chase);
    expect(m.clock).toBe('17.3 OV');
    expect(m.teams[0]).toMatchObject({ name: 'Edappally Eagles', score: '142/4', active: true, status: 'batting', sub: '17.3 ov' });
    expect(m.teams[1]).toMatchObject({ name: 'Kakkanad Strikers', score: '168/6', active: false, sub: '(20)' });
    expect(m.chase).toEqual({ runs: 142, target: 169 });
    expect(m.situation).toBe('Need 27 off 15 balls');
    expect(m.rates).toBe('CRR 8.11 · RRR 10.8');
    expect(m.recentEvents).toHaveLength(6);
    expect(m.a11y).toBe('Live, Kochi T20 Premier Cup, Edappally Eagles 142 for 4 chasing 169, need 27 off 15 balls.');
  });

  it('cricket 1st innings: batting row only + projected score, toss in the strip', () => {
    const m = toLiveCardModel({
      ...chase,
      score: { kind: 'cricket', home: { runs: 86, wickets: 2, overs: '10.0' }, maxOvers: 20 },
      live: { activeSide: 'home', keyStatus: 'Toss: EDE chose to bowl' },
    });
    expect(m.singleRow).toBe(true);
    expect(m.chase).toBeUndefined();
    expect(m.projected).toBe('Projected 172');
    expect(m.situation).toBe('Toss: EDE chose to bowl');
  });

  it('football: leader is active, goals and cards as recent events, minute on the badge', () => {
    const m = toLiveCardModel({
      ...base,
      sport: 'football',
      score: { kind: 'goals', home: 1, away: 2 },
      live: { clock: "67'", keyStatus: '2nd half' },
      events: [
        { id: 'a', minute: "12'", type: 'goal', side: 'away', text: 'GOAL' },
        { id: 'b', minute: "51'", type: 'card', side: 'home', text: 'Red card: X' },
        { id: 'c', minute: "64'", type: 'goal', side: 'away', text: 'GOAL' },
      ],
    });
    expect(m.clock).toBe("67'");
    expect(m.teams.map((t) => t.active)).toEqual([false, true]);
    expect(m.recentEvents).toEqual([
      { kind: 'goal', side: 'away' },
      { kind: 'card', red: true },
      { kind: 'goal', side: 'away' },
    ]);
    expect(m.situation).toBe('2nd half');
  });

  it('badminton: games won before the points, server marked, game / match point', () => {
    const live = (home: number[], away: number[]) =>
      toLiveCardModel({ ...base, sport: 'badminton', score: { kind: 'sets', home, away }, live: { activeSide: 'home', secondaryStatus: 'Arjun M. leads' } });
    const g2 = live([21, 14], [18, 11]);
    expect(g2.clock).toBe('G2');
    expect(g2.teams[0]).toMatchObject({ score: '14', games: 1, status: 'serving', active: true });
    expect(g2.teams[1]).toMatchObject({ score: '11', games: 0, active: false });
    expect(g2.rates).toBe('G1 21–18');
    expect(g2.situation).toBe('Arjun M. leads');
    expect(live([21, 20], [18, 12]).situation).toBe('Match point');
    expect(live([20], [15]).situation).toBe('Game point');
  });

  it('upcoming and finished states', () => {
    const up = toLiveCardModel({ ...chase, status: 'scheduled', statusText: 'Starts 6:30 PM', score: { kind: 'cricket' } });
    expect(up.status).toBe('upcoming');
    expect(up.clock).toBe('Starts 6:30 PM');
    const done = toLiveCardModel({ ...chase, status: 'completed', result: 'Kakkanad Strikers won by 26 runs' });
    expect(done.status).toBe('finished');
    expect(done.clock).toBe('Result');
    expect(done.situation).toBe('Kakkanad Strikers won by 26 runs');
  });
});

describe('closest finish first', () => {
  it('orders a late chase before a 67th-minute football match before an early badminton game', () => {
    const football: Match = { ...base, id: 'f', sport: 'football', score: { kind: 'goals', home: 0, away: 0 }, live: { clock: "67'" } };
    const badminton: Match = { ...base, id: 'b', sport: 'badminton', score: { kind: 'sets', home: [3], away: [2] } };
    expect(finishProgress(chase)).toBeGreaterThan(finishProgress(football));
    expect([badminton, football, chase].sort(byClosestFinish).map((m) => m.id)).toEqual(['m1', 'f', 'b']);
  });
});
