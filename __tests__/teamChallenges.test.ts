/// <reference types="jest" />
import {
  autoGround,
  DEFAULT_FILTERS,
  groundsAt,
  orderChallenges,
  rankTeams,
  suggestTeamSlots,
  canRemove,
  myTeamChallenges,
  sendTeamChallenge,
  oftenWithdraws,
  removeTeamChallenge,
  usualFor,
  withdrawNotice,
  WITHDRAW_LIMIT,
  type TeamChallengeRow,
  RANKED_SPORTS,
  topTeams,
} from '@/services/teamChallenges';
import { interestSport, sportFilterOrder } from '@/config/challengeSports';
import { bucketOf } from '@/services/teamChallenges';
import { byMonth, challengeHistory } from '@/services/challengeHistory';

const o = { id: 'x', name: 'X', short: 'X', initials: 'XX' };
const row = (id: string, status: TeamChallengeRow['status'], date: string, createdAt: number): TeamChallengeRow => ({
  id,
  opponent: o,
  sport: 'cricket',
  status,
  date,
  time: '07:00',
  groundId: 'vyttila',
  direction: 'sent',
  fromTeamId: 'team-strikers',
  createdAt,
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
  it('lists newest sent first, whatever the status', () => {
    const r = orderChallenges([row('old', 'accepted', '2026-11-01', 1), row('new', 'pending', '2026-12-30', 3), row('mid', 'withdrawn', '2026-12-12', 2)]);
    expect(r.map((x) => x.id)).toEqual(['new', 'mid', 'old']);
  });

  it('suggests BEST = soonest slot both teams usually play, then alternatives', () => {
    const fri = new Date(2026, 11, 11); // Friday 11 Dec 2026
    expect(suggestTeamSlots(usualFor('team-strikers'), usualFor('xt-edp-eagles'), fri)).toEqual([
      { date: '2026-12-12', time: '07:00', best: true },
      { date: '2026-12-11', time: '19:00', best: false },
    ]);
    // later today is still offered; earlier today is not
    expect(suggestTeamSlots(usualFor('team-strikers'), usualFor('xt-edp-eagles'), new Date(2026, 11, 11, 20))[1]!.date).toBe('2026-12-18');
    // nothing in common: no BEST, the opponent's usual slot first, then ours
    const none = suggestTeamSlots([{ dow: 6, time: '07:00' }], [{ dow: 4, time: '19:00' }], fri);
    expect(none.map((x) => [x.date, x.time, x.best])).toEqual([
      ['2026-12-17', '19:00', false],
      ['2026-12-12', '07:00', false],
    ]);
  });

  it('auto-picks the nearest free ground for the sport', () => {
    const KAK = { lat: 10.0159, lng: 76.3419 };
    const opts = groundsAt('cricket', '2026-12-13', '07:00', KAK);
    expect(opts.length).toBeGreaterThan(0);
    const d = opts.map((o) => o.distanceKm!);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
    expect(autoGround(opts)).toBe(opts.find((o) => o.free));
    expect(groundsAt('kabaddi', '2026-12-13', '07:00').every((o) => o.id === 'kaloor' || o.id === 'kabaddi')).toBe(true);
  });

  it('shows ✕ on every Pending card (any case), never on Accepted / Withdrawn', () => {
    const p = row('p', 'pending', '2026-12-20', 1);
    expect(canRemove(p)).toBe(true);
    const received: TeamChallengeRow = { ...p, direction: 'received' };
    expect(canRemove(received)).toBe(true);
    expect(canRemove({ status: 'Pending' as never })).toBe(true);
    expect(canRemove({ ...p, status: 'accepted' })).toBe(false);
    expect(canRemove({ ...p, status: 'withdrawn' })).toBe(false);
  });

  it('a challenge sent from the popup is saved under the sender team (string ids)', async () => {
    const r = await sendTeamChallenge({
      fromTeamId: 'team-vyttila-fc',
      opponent: { id: 'xt-blue-waves', name: 'Kochi Blue Waves FC', short: 'Blue Waves', initials: 'BW' } as never,
      sport: 'football',
      date: '2026-12-12',
      time: '07:00',
      groundId: 'maidaan',
    });
    expect(r).toMatchObject({ status: 'pending', direction: 'sent', fromTeamId: 'team-vyttila-fc' });
    expect(canRemove(r)).toBe(true);
    expect((await myTeamChallenges('team-vyttila-fc')).rows.map((x) => x.id)).toEqual([r.id]);
  });

  it('remove keeps the record as Withdrawn, tells the opponent, and the first action wins', async () => {
    const team = { id: 'team-strikers', name: 'Kakkanad Strikers', short: 'Strikers', initials: 'KS', sport: 'cricket', role: 'captain' as const };
    const res = await removeTeamChallenge('tc-1', team);
    expect(res).toMatchObject({ ok: true, row: { id: 'tc-1', status: 'withdrawn', withdrawnBy: 'you' } });
    expect(await removeTeamChallenge('tc-1', team)).toMatchObject({ ok: false, reason: 'withdrawn' });
    expect(await removeTeamChallenge('tc-2', team)).toMatchObject({ ok: false, reason: 'accepted' });
    expect(withdrawNotice('Kakkanad Strikers', { date: '2026-12-12', time: '07:00' })).toBe('Kakkanad Strikers withdrew their challenge for Sat 12 Dec · 7:00 AM');
  });

  it('flags a team that withdraws more than the limit in the window', () => {
    const now = Date.UTC(2026, 11, 11);
    const day = 86400000;
    const times = (k: number, ago = 1) => Array.from({ length: k }, () => now - ago * day);
    expect(oftenWithdraws(times(WITHDRAW_LIMIT.count), now)).toBe(false);
    expect(oftenWithdraws(times(WITHDRAW_LIMIT.count + 1), now)).toBe(true);
    expect(oftenWithdraws(times(WITHDRAW_LIMIT.count + 1, WITHDRAW_LIMIT.days + 1), now)).toBe(false);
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

  it('phase one: six sports only, interest sport first, 5 sample teams each', async () => {
    expect(RANKED_SPORTS).toEqual(['cricket', 'football', 'volleyball', 'badminton', 'pickleball', 'cycling']);
    expect(sportFilterOrder('badminton')).toEqual(['badminton', 'cricket', 'football', 'volleyball', 'pickleball', 'cycling']);
    expect(sportFilterOrder('kabaddi')[0]).toBe('cricket');
    expect(interestSport(['kabaddi', 'cycling'])).toBe('cycling');
    for (const s of RANKED_SPORTS) {
      const r = await topTeams(s, { ...DEFAULT_FILTERS, withinKm: null });
      expect(r).toHaveLength(5);
      expect(r.map((x) => x.points)).toEqual([...r.map((x) => x.points)].sort((a, b) => b - a));
      expect(groundsAt(s, '2026-12-13', '07:00').length).toBeGreaterThan(0);
    }
    expect(groundsAt('cycling', '2026-12-13', '07:00')[0]!.kind).toBe('Start point');
  });

  it('removed = withdrawn by your own team: off the page, kept in history', async () => {
    const p = row('p', 'pending', '2026-12-20', 1);
    expect(bucketOf(p)).toBe('pending');
    expect(bucketOf({ ...p, status: 'withdrawn', withdrawnBy: 'team' })).toBe('withdrawn');
    expect(bucketOf({ ...p, status: 'withdrawn', withdrawnBy: 'you' })).toBe('removed');
    const h = await challengeHistory();
    expect(h.some((x) => x.bucket === 'removed')).toBe(true);
    expect(new Set(h.map((x) => x.kind))).toEqual(new Set(['Team', 'Player', 'Open', 'Fitness']));
    expect(h.map((x) => x.at)).toEqual([...h.map((x) => x.at)].sort((a, b) => b - a));
    const months = byMonth(h);
    expect(months.flatMap((m) => m.data)).toEqual(h);
    expect(months[0]!.title).toMatch(/^[A-Z][a-z]+ \d{4}$/);
  });
});
