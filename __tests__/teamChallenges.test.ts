jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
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
import { confirmResult, disputeResult, enterResult, needsAction, noShowRisk, FORFEIT_LIMIT, allMyTeamChallenges, teamIntegrity } from '@/services/teamChallenges';
import { advance, cardBucket, historyBucket, LIFECYCLE, marginText, outcomeOf, pageBucket, POINTS } from '@/services/challengeLifecycle';
import {
  activeCount,
  byMonth,
  customRange,
  opponentsOf,
  STAT_SETS,
  statOf,
  dayLabel,
  firstChallengeDate,
  matches,
  NO_FILTERS,
  periodLabel,
  showStatus,
} from '@/services/challengeBrowse';
import { challengeById, isLateWithdrawal, stakesOf, withdrawFromMatch } from '@/services/teamChallenges';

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
  toTeamId: 'x',
  category: 'team',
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

  it('shows ✕ only on Pending challenges your team sent (any case)', () => {
    const p = row('p', 'pending', '2026-12-20', 1);
    expect(canRemove(p)).toBe(true);
    const received: TeamChallengeRow = { ...p, direction: 'received' };
    expect(canRemove(received)).toBe(false);
    expect(canRemove({ status: 'Pending' as never, direction: 'sent' })).toBe(true);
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

  it('remove keeps the record as Removed, tells the opponent, and the first action wins', async () => {
    const team = { id: 'team-strikers', name: 'Kakkanad Strikers', short: 'Strikers', initials: 'KS', sport: 'cricket', role: 'captain' as const };
    const res = await removeTeamChallenge('tc-1', team);
    expect(res).toMatchObject({ ok: true, row: { id: 'tc-1', status: 'removed', withdrawnBy: 'you' } });
    expect(await removeTeamChallenge('tc-1', team)).toMatchObject({ ok: false, reason: 'removed' });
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

  it('the five app sports only, interest sport first, 5 sample teams each', async () => {
    expect(RANKED_SPORTS).toEqual(['football', 'cricket', 'badminton', 'volleyball', 'pickleball']);
    expect(sportFilterOrder('badminton')).toEqual(['badminton', 'football', 'cricket', 'volleyball', 'pickleball']);
    expect(sportFilterOrder('kabaddi')[0]).toBe('football');
    expect(interestSport(['kabaddi', 'pickleball', 'cycling'])).toBe('pickleball');
    expect(interestSport(['kabaddi', 'cycling'])).toBeUndefined();
    expect(interestSport(['kabaddi', 'volleyball'])).toBe('volleyball');
    for (const s of RANKED_SPORTS) {
      const r = await topTeams(s, { ...DEFAULT_FILTERS, withinKm: null });
      expect(r).toHaveLength(5);
      expect(r.map((x) => x.points)).toEqual([...r.map((x) => x.points)].sort((a, b) => b - a));
      expect(groundsAt(s, '2026-12-13', '07:00').length).toBeGreaterThan(0);
    }
  });

  it('history page: one status per challenge, filters, search, month groups with counts', async () => {
    const today = '2026-12-11';
    const all = await allMyTeamChallenges();
    expect(new Set(all.map((x) => x.category))).toEqual(new Set(['team', 'player', 'open', 'fitness']));
    expect(showStatus(row('a', 'pending', '2026-12-20', 1), today)).toBe('pending');
    expect(showStatus(row('a', 'accepted', '2026-12-11', 1), today)).toBe('matchday');
    expect(showStatus(row('a', 'accepted', '2026-12-20', 1), today)).toBe('upcoming');
    expect(showStatus({ ...row('a', 'completed', '2026-11-20', 1), outcome: 'lost' }, today)).toBe('lost');
    expect(showStatus(row('a', 'removed', '2026-11-20', 1), today)).toBe('removed');
    expect(showStatus(row('a', 'disputed', '2026-11-20', 1), today)).toBe('review');

    const f = { ...NO_FILTERS, category: 'team' as const, q: '' };
    const r = { ...row('a', 'completed', '2026-11-20', 1), outcome: 'won' as const, opponent: { id: 'team-eagles', name: 'Edappally Eagles', short: 'Eagles', initials: 'EE' } };
    expect(matches(r, f, today)).toBe(true);
    expect(matches(r, { ...f, category: 'player' }, today)).toBe(false);
    expect(matches(r, { ...f, q: 'eagles' }, today)).toBe(true);
    expect(matches(r, { ...f, q: 'cricket' }, today)).toBe(true);
    expect(matches(r, { ...f, q: 'zzz' }, today)).toBe(false);
    expect(matches(r, { ...f, sports: ['football'] }, today)).toBe(false);
    expect(matches(r, { ...f, statuses: ['won'] }, today)).toBe(true);
    expect(matches(r, { ...f, statuses: ['lost'] }, today)).toBe(false);
    expect(matches(r, { ...f, period: 'month' }, today)).toBe(false);
    expect(matches(r, { ...f, period: '3months' }, today)).toBe(true);
    expect(activeCount({ sports: ['cricket'], statuses: ['won', 'lost'], period: 'year' })).toBe(4);
    expect(activeCount(NO_FILTERS)).toBe(0);

    const months = byMonth(
      [r, { ...row('b', 'completed', '2026-11-02', 2), outcome: 'lost' }, row('c', 'withdrawn', '2026-11-05', 3), row('d', 'pending', '2026-12-20', 4)],
      today,
    );
    expect(months.map((m) => m.title)).toEqual(['December 2026', 'November 2026']);
    expect(months[1]).toMatchObject({ played: 2, won: 1, lost: 1, other: 1, total: 3 });
    expect(months[1]!.data.map((x) => x.id)).toEqual(['a', 'c', 'b']);
  });

  it('custom dates: defaults, clamping, swap, inclusive range (pending uses created date), chip label', () => {
    const today = '2026-12-11';
    expect(customRange(undefined, undefined, today, '2026-01-01')).toEqual({ from: '2026-11-01', to: '2026-12-11' });
    expect(customRange(undefined, undefined, today, '2026-11-20')).toEqual({ from: '2026-11-20', to: '2026-12-11' });
    expect(customRange('2026-12-05', '2026-11-03', today, '2026-01-01')).toEqual({ from: '2026-11-03', to: '2026-12-05' });
    expect(customRange('2025-01-01', '2027-01-01', today, '2026-03-01')).toEqual({ from: '2026-03-01', to: '2026-12-11' });
    const f = { ...NO_FILTERS, category: 'team' as const, q: '', period: 'custom' as const, from: '2026-11-01', to: '2026-11-30' };
    expect(matches(row('a', 'completed', '2026-11-01', 1), f, today)).toBe(true);
    expect(matches(row('a', 'completed', '2026-11-30', 1), f, today)).toBe(true);
    expect(matches(row('a', 'completed', '2026-12-01', 1), f, today)).toBe(false);
    // Pending: the created date counts, not the match date.
    expect(matches(row('a', 'pending', '2026-12-20', new Date(2026, 10, 15).getTime()), f, today)).toBe(true);
    expect(matches(row('a', 'pending', '2026-11-20', new Date(2026, 11, 2).getTime()), f, today)).toBe(false);
    expect(activeCount(f)).toBe(1);
    expect(periodLabel({ period: 'custom', from: '2026-11-01', to: '2026-12-11' })).toBe('1 Nov 2026 – 11 Dec 2026');
    expect(periodLabel({ period: 'year' })).toBe('This year');
    expect(dayLabel('2026-11-01')).toBe('1 Nov 2026');
    expect(firstChallengeDate([row('a', 'completed', '2026-05-04', new Date(2026, 4, 1).getTime())], today)).toBe('2026-05-01');
  });

  it('month tiles: Played / Won / Lost / Other are status presets; a preset counts as one filter', () => {
    expect(statOf([...STAT_SETS.played])).toBe('played');
    expect(statOf(['lost', 'won', 'draw'])).toBe('played');
    expect(statOf(['won'])).toBe('won');
    expect(statOf([...STAT_SETS.other])).toBe('other');
    expect(statOf(['won', 'lost'])).toBeUndefined();
    expect(STAT_SETS.other).not.toContain('won');
    expect(STAT_SETS.other).toContain('pending');
    expect(activeCount({ sports: [], statuses: [...STAT_SETS.other], period: 'all' })).toBe(1);
    expect(activeCount({ sports: [], statuses: ['won', 'lost'], period: 'all' })).toBe(2);
  });

  it('challenge again: one entry per opponent with record + last result; sorts; Lost to filters', () => {
    const o = (id: string) => ({ id, name: `Club ${id.repeat(3)}`, short: id, initials: 'XX' });
    const done = (id: string, opp: string, date: string, outcome: 'won' | 'lost' | 'draw') => ({ ...row(id, 'completed', date, 1), opponent: o(opp), outcome });
    const rows = [
      done('1', 'a', '2026-11-01', 'won'),
      done('2', 'a', '2026-11-20', 'lost'),
      done('3', 'b', '2026-12-01', 'won'),
      done('4', 'c', '2026-10-01', 'draw'),
      row('5', 'pending', '2026-12-20', 5),
    ];
    const recent = opponentsOf(rows, 'team', 'recent');
    expect(recent.map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(recent[1]).toMatchObject({ won: 1, lost: 1, draw: 0, last: 'lost', lastPlayedAt: '2026-11-20' });
    expect(opponentsOf(rows, 'team', 'most')[0]!.id).toBe('a');
    expect(opponentsOf(rows, 'team', 'lost').map((x) => x.id)).toEqual(['a']);
    expect(opponentsOf(rows, 'player', 'recent')).toEqual([]);
    expect(opponentsOf(rows, 'team', 'recent', 'BBB').map((x) => x.id)).toEqual(['b']);
  });

  it('details: lookup by id, stakes by rank, withdraw (late inside 24 h)', async () => {
    expect((await challengeById('tc-r1'))?.opponent.name).toMatch(/Eagles/);
    expect(await challengeById('nope')).toBeUndefined();
    expect(stakesOf({ ...row('a', 'pending', '2026-12-20', 1), category: 'player' })).toEqual({ pointsWin: 30, pointsLoss: 10 });
    expect(stakesOf({ ...row('a', 'pending', '2026-12-20', 1), pointsWin: 5, pointsLoss: 1 })).toEqual({ pointsWin: 5, pointsLoss: 1 });
    const start = new Date(2026, 11, 20, 7, 0).getTime();
    expect(isLateWithdrawal({ date: '2026-12-20', time: '07:00' }, start - 25 * 3600000)).toBe(false);
    expect(isLateWithdrawal({ date: '2026-12-20', time: '07:00' }, start - 23 * 3600000)).toBe(true);
    const w = await withdrawFromMatch('tc-2');
    expect(w).toMatchObject({ ok: true, row: { status: 'withdrawn', withdrawnBy: 'you', lateWithdrawal: false } });
    expect((await withdrawFromMatch('tc-2')).ok).toBe(false);
  });
});

describe('match lifecycle', () => {
  const H = 3600000;
  const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo, d, h, mi).getTime();
  const acc = { ...row('a', 'accepted', '2026-12-13', at(2026, 11, 10)), time: '07:00' };

  it('accepted → match day at 00:00 → result pending after start + match length (cricket 3 h)', () => {
    expect(advance(acc, at(2026, 11, 12, 23, 59)).status).toBe('accepted');
    expect(advance(acc, at(2026, 11, 13, 0, 0)).status).toBe('match_day');
    expect(advance(acc, at(2026, 11, 13, 9, 59)).status).toBe('match_day');
    expect(advance(acc, at(2026, 11, 13, 10, 0)).status).toBe('result_pending');
    // Opened days later: straight to result pending.
    expect(advance(acc, at(2026, 11, 20)).status).toBe('result_pending');
  });

  it('pending expires after 48 h unanswered or at match time', () => {
    const p = { ...row('p', 'pending', '2026-12-20', at(2026, 11, 10)), time: '07:00' };
    expect(advance(p, at(2026, 11, 10) + 47 * H).status).toBe('pending');
    expect(advance(p, at(2026, 11, 10) + (LIFECYCLE.pendingExpiryHours + 1) * H).status).toBe('expired');
    const soon = { ...p, date: '2026-12-11' };
    expect(advance(soon, at(2026, 11, 11, 7)).status).toBe('expired');
  });

  it('an entered result with no reply in 24 h is confirmed automatically', () => {
    const r = { ...acc, status: 'awaiting_confirm' as const, score: { us: 156, them: 149 }, enteredBy: 'us' as const, resultAt: at(2026, 11, 13, 12) };
    expect(advance(r, at(2026, 11, 14, 11)).status).toBe('awaiting_confirm');
    expect(advance(r, at(2026, 11, 14, 13))).toMatchObject({ status: 'completed', outcome: 'won', points: POINTS.won, verified: 'auto' });
  });

  it('outcome and margin per sport', () => {
    expect(marginText({ us: 164, them: 151 }, 'cricket')).toBe('won by 13 runs');
    expect(marginText({ us: 1, them: 2 }, 'football')).toBe('lost by 1 goal');
    expect(marginText({ us: 2, them: 2 }, 'volleyball')).toBe('Draw');
    expect(outcomeOf({ us: 2, them: 1 }, 'badminton')).toBe('won');
  });

  it('page filters and history buckets', () => {
    expect(['pending', 'accepted', 'match_day', 'result_pending', 'awaiting_confirm', 'disputed', 'completed'].map((s) => pageBucket(s as never))).toEqual([
      'pending',
      'upcoming',
      'upcoming',
      'results',
      'results',
      'results',
      'completed',
    ]);
    for (const s of ['withdrawn', 'declined', 'cancelled', 'expired', 'forfeit'] as const) expect(pageBucket(s)).toBeNull();
    expect(historyBucket('declined')).toBe('withdrawn');
    expect(historyBucket('match_day')).toBe('upcoming');
  });

  it('enter → awaiting confirm; confirm → completed with points; dispute → under review', async () => {
    const rows = await allMyTeamChallenges();
    const due = rows.find((r) => r.id === 'tc-rp1')!;
    expect(due.status).toBe('result_pending'); // accepted yesterday → advanced on read
    expect(needsAction(due)).toBe(true);
    expect(await enterResult('tc-rp1', { us: 150, them: 140 })).toMatchObject({ ok: true, row: { status: 'awaiting_confirm', enteredBy: 'us' } });
    expect(await enterResult('tc-rp1', { us: 1, them: 0 })).toMatchObject({ ok: false, reason: 'changed' });
    expect(await confirmResult('tc-rp2')).toMatchObject({ ok: true, row: { status: 'completed', outcome: 'lost', points: POINTS.lost, verified: 'both' } });
    expect(rows.find((r) => r.id === 'tc-ex')?.status).toBe('expired');
    expect(rows.find((r) => r.id === 'tc-md')?.status).toBe('match_day');
  });

  it('dispute keeps an optional reason up to 200 characters', async () => {
    let svc!: typeof import('@/services/teamChallenges');
    jest.isolateModules(() => {
      svc = require('@/services/teamChallenges');
    });
    expect(await svc.disputeResult('tc-ac', 'x')).toMatchObject({ ok: false, reason: 'changed' }); // we entered that one
    const res = await svc.disputeResult('tc-rp2', `  ${'a'.repeat(300)}  `);
    expect(res).toMatchObject({ ok: true, row: { status: 'disputed' } });
    expect(res.row!.disputeReason).toHaveLength(svc.DISPUTE_REASON_MAX);
  });

  it('accept moves a received Pending challenge to Upcoming; decline closes it (history)', async () => {
    let svc!: typeof import('@/services/teamChallenges');
    jest.isolateModules(() => {
      svc = require('@/services/teamChallenges');
    });
    expect(await svc.acceptTeamChallenge('tc-1')).toMatchObject({ ok: false, reason: 'changed' }); // we sent that one
    expect(await svc.acceptTeamChallenge('tc-r1')).toMatchObject({ ok: true, row: { status: 'accepted' } });
    expect(pageBucket('accepted')).toBe('upcoming');
    expect(await svc.declineTeamChallenge('tc-r1')).toMatchObject({ ok: false, reason: 'changed' });
  });

  it('teams have a stable MM-#### ID and are found by name or ID', async () => {
    let svc!: typeof import('@/services/teamChallenges');
    jest.isolateModules(() => {
      svc = require('@/services/teamChallenges');
    });
    const code = svc.teamCode('xt-edp-eagles');
    expect(code).toMatch(/^MM-\d{4}$/);
    expect(svc.teamCode('xt-edp-eagles')).toBe(code);
    expect((await svc.searchTeams('eagles')).map((t) => t.id)).toEqual(['xt-edp-eagles']);
    expect((await svc.searchTeams(code)).some((t) => t.id === 'xt-edp-eagles')).toBe(true);
    expect((await svc.searchTeams(code.slice(3))).some((t) => t.id === 'xt-edp-eagles')).toBe(true);
    expect(await svc.searchTeams('e')).toEqual([]);
    const all = (await Promise.all(svc.RANKED_SPORTS.map((sp) => svc.topTeams(sp, { ...svc.DEFAULT_FILTERS, withinKm: null })))).flat();
    expect(new Set(all.map((t) => t.code)).size).toBe(new Set(all.map((t) => t.id)).size);
  });

  it('My challenges card: Pending · Matchday (today or live fitness) · Upcoming; the rest is history', () => {
    expect(cardBucket({ status: 'pending', date: '2026-12-20' }, '2026-12-11')).toBe('pending');
    expect(cardBucket({ status: 'accepted', date: '2026-12-11' }, '2026-12-11')).toBe('matchday');
    expect(cardBucket({ status: 'match_day', date: '2026-12-11' }, '2026-12-11')).toBe('matchday');
    expect(cardBucket({ status: 'live', date: '2026-12-08' }, '2026-12-11')).toBe('matchday');
    expect(cardBucket({ status: 'accepted', date: '2026-12-21' }, '2026-12-11')).toBe('upcoming');
    for (const st of ['result_pending', 'awaiting_confirm', 'completed', 'declined', 'withdrawn'] as const)
      expect(cardBucket({ status: st, date: '2026-12-11' }, '2026-12-11')).toBeNull();
  });

  it('fitness: accepted goes live on the start day (no match-length timer)', () => {
    const f = { ...row('f', 'accepted', '2026-12-08', at(2026, 11, 1)), sport: 'fitness' };
    expect(advance(f, at(2026, 11, 7, 23)).status).toBe('accepted');
    expect(advance(f, at(2026, 11, 11, 23)).status).toBe('live');
  });

  it('every category is in My challenges; player results are managed by the player', async () => {
    let svc!: typeof import('@/services/teamChallenges');
    jest.isolateModules(() => {
      svc = require('@/services/teamChallenges');
    });
    const rows = await svc.allMyTeamChallenges();
    expect(new Set(rows.map((r) => r.category))).toEqual(new Set(['team', 'player', 'open', 'fitness']));
    expect(rows.find((r) => r.id === 'ft-2')?.status).toBe('live');
    const rahul = rows.find((r) => r.id === 'tc-rp2')!;
    expect(rahul).toMatchObject({ category: 'player', fromTeamId: 'me' });
    expect(needsAction(rahul)).toBe(true);
    expect(needsAction({ ...rahul, category: 'team', fromTeamId: 'team-vyttila-fc' })).toBe(false); // a team member can't
  });

  it('flags no-show risk past the forfeit limit and counts integrity per team', () => {
    const now = Date.UTC(2026, 11, 11);
    const day = 86400000;
    expect(noShowRisk([now - day], now)).toBe(false);
    expect(
      noShowRisk(
        Array.from({ length: FORFEIT_LIMIT.count + 1 }, () => now - day),
        now,
      ),
    ).toBe(true);
    expect(teamIntegrity('xt-kochi-knights')).toMatchObject({ forfeits: 2, noShowRisk: true });
    expect(teamIntegrity('xt-warriors-cc')).toMatchObject({ oftenWithdraws: true, disputesLost: 1 });
  });
});
