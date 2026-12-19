jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
/// <reference types="jest" />
import { allAwards, awardCounts, milestones, mvpAwards, nextStep, playerBadges } from '@/account/awards';
import { aroundMe, challengeResults, challengeSections, type ChallengeLike } from '@/account/challenges';
import { checkClub, clubGroups, type Club } from '@/account/clubs';
import type { TournamentEntry } from '@/account/lists';
import { paymentTabs, refundSteps, rupees, type Payment } from '@/account/payments';
import { gamesOf, monthlyTrend, performanceReport, scoreParts, sportStats, winStreaks } from '@/account/performance';
import { addDays, dayKey, reportFor, type AccountRecord, type PlayerMatch } from '@/account/report';
import { loadAccount, loadAccountData } from '@/services/account';
import { loadAwards, loadChallenges, loadPerformance, loadSocial, loadTeams } from '@/services/accountPages';

const TODAY = '2026-12-18';
let n = 0;
const match = (over: Partial<PlayerMatch> = {}): PlayerMatch => ({
  id: `m${++n}`,
  date: TODAY,
  sport: 'football',
  source: 'challenge',
  opponent: 'Vyttila FC',
  outcome: 'won',
  verified: true,
  ...over,
});
const record = (matches: PlayerMatch[]): AccountRecord => ({ matches, upcoming: [], tournaments: [], awards: [] });
const stat = (rec: AccountRecord, sport: string, key: string) => sportStats(rec, sport).find((s) => s.key === key)?.value;

describe('performance', () => {
  it('counts verified results only, and filters by sport', () => {
    const rec = record([match(), match({ outcome: 'lost' }), match({ verified: false }), match({ sport: 'cricket' })]);
    expect(performanceReport(rec, 'all', TODAY)).toMatchObject({ played: 3, won: 2, lost: 1 });
    expect(performanceReport(rec, 'football', TODAY)).toMatchObject({ played: 2, won: 1, winRate: 50 });
    expect(performanceReport(rec, 'badminton', TODAY).winRate).toBeNull();
  });
  it('trend: six months, oldest first, across the new year', () => {
    const t = monthlyTrend(record([match({ date: '2027-01-02' }), match({ date: '2026-12-30', outcome: 'lost' }), match({ date: '2026-07-31' })]), '2027-01-10');
    expect(t.map((m) => m.key)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
    expect(t.map((m) => [m.won, m.played])).toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [0, 1], [1, 1]]);
  });
  it('a draw or a loss ends a winning run', () => {
    const o = ['won', 'won', 'won', 'drawn', 'won'] as const;
    expect(winStreaks(record(o.map((outcome, i) => match({ outcome, date: addDays(TODAY, i - 5) }))))).toEqual({ best: 3, current: 1 });
  });
  it('reads scores', () => {
    expect(scoreParts('21–17, 21–19')).toEqual([[21, 17], [21, 19]]);
    expect(scoreParts('142/6 – 118 all out')).toEqual([[142, 118]]);
    expect(gamesOf('21–17, 15–21, 21–19')).toEqual({ won: 2, lost: 1, points: 57 });
    expect(gamesOf('2–0')).toEqual({ won: 2, lost: 0, points: null });
    expect(gamesOf('Walkover')).toBeNull();
  });
  it('never invents a figure: points need every match to have them, unreadable scores are left out', () => {
    expect(stat(record([match({ sport: 'badminton', score: '21–17, 21–19' }), match({ sport: 'badminton', score: '2–1' })]), 'badminton', 'points')).toBeUndefined();
    expect(stat(record([match({ score: undefined })]), 'football', 'goalsFor')).toBeUndefined();
    expect(sportStats(record([]), 'football')).toEqual([]);
  });
  it('team figures for football and cricket', () => {
    const f = record([match({ score: '2–0' }), match({ score: '1–3', outcome: 'lost' })]);
    expect([stat(f, 'football', 'goalsFor'), stat(f, 'football', 'goalsAgainst'), stat(f, 'football', 'cleanSheets')]).toEqual(['3', '3', '1']);
    expect(stat(record([match({ sport: 'cricket', score: '142/6 – 118' }), match({ sport: 'cricket', score: '96 – 97', outcome: 'lost' })]), 'cricket', 'highest')).toBe('142');
  });
});

const entry = (over: Partial<TournamentEntry>): TournamentEntry => ({ id: 'e', tournamentId: 't', name: 'Cup', sport: 'cricket', startDate: TODAY, endDate: TODAY, status: 'completed', ...over }) as TournamentEntry;
describe('awards', () => {
  it('only top three finishes and Player of the Match awards count', () => {
    const list = allAwards(record([match({ playerOfMatch: true }), match({ playerOfMatch: true, verified: false })]), [
      entry({ id: 'a', place: 1 }),
      entry({ id: 'b', place: 2 }),
      entry({ id: 'c', place: 3 }),
      entry({ id: 'd', place: null }),
      entry({ id: 'e', place: 1, status: 'approved' }),
    ]);
    expect(awardCounts(list)).toEqual({ trophies: 1, medals: 2, mvp: 1 });
  });
  it('a corrected result takes the award and the badge back', () => {
    const six = Array.from({ length: 6 }, (_, i) => match({ date: addDays(TODAY, i - 9), playerOfMatch: i === 3 }));
    expect(mvpAwards(record(six))).toHaveLength(1);
    expect(playerBadges(record(six), false).find((b) => b.id === 'onFire')?.earned).toBe(true);
    const fixed = six.map((m, i) => (i === 3 ? { ...m, outcome: 'lost' as const, playerOfMatch: false } : m));
    expect(mvpAwards(record(fixed))).toHaveLength(0);
    expect(playerBadges(record(fixed), false).find((b) => b.id === 'onFire')).toMatchObject({ earned: false, have: 3 });
  });
  it('badge and milestone boundaries', () => {
    const of = (k: number) => record(Array.from({ length: k }, () => match()));
    expect(playerBadges(of(49), true).map((b) => [b.id, b.earned])).toEqual([['onFire', true], ['captain', true], ['halfCentury', false]]);
    expect(playerBadges(of(50), false).find((b) => b.id === 'halfCentury')?.earned).toBe(true);
    expect([nextStep(0), nextStep(9), nextStep(10), nextStep(250), nextStep(300)]).toEqual([10, 10, 25, 250, 250]);
    expect(milestones(of(12))[0]).toEqual({ id: 'played', have: 12, step: 25 });
  });
});

describe('challenges', () => {
  const row = (id: string, status: ChallengeLike['status'], direction: ChallengeLike['direction'] = 'received') => ({ id, status, direction, createdAt: 0, date: TODAY, time: '18:00' });
  it('every state lands in exactly one section, finished ones in none (they come from the record)', () => {
    const rows = [
      row('1', 'pending'), row('2', 'pending', 'sent'), row('3', 'accepted'), row('4', 'result_pending'), row('5', 'result_pending'), row('6', 'declined'),
      row('7', 'declined', 'sent'), row('8', 'withdrawn', 'sent'), row('9', 'disputed'), row('10', 'completed'), row('11', 'expired'), row('12', 'forfeit'),
    ];
    const t = challengeSections([...rows, row('13', 'pending')], (r) => r.id !== '5' && r.id !== '13');
    const ids = (x: { id: string }[]) => x.map((r) => r.id).sort();
    expect(ids(t.coming)).toEqual(['3']);
    expect(ids(t.answer)).toEqual(['1']);
    expect(ids(t.results)).toEqual(['4']);
    // 13: received, but only the captain may answer. 5: the captain enters the result.
    expect(ids(t.waiting)).toEqual(['13', '2', '5', '9']);
    expect(ids(t.closed)).toEqual(['11', '12', '6', '7', '8']);
  });
  it('ranking shows the teams just above and below', () => {
    const rows = [1, 2, 3, 4, 5].map((rank) => ({ rank, mine: rank === 4 }));
    expect(aroundMe(rows).map((r) => r.rank)).toEqual([3, 4, 5]);
    expect(aroundMe(rows.map((r) => ({ ...r, mine: r.rank === 1 }))).map((r) => r.rank)).toEqual([1, 2]);
    expect(aroundMe(rows.map((r) => ({ ...r, mine: false })))).toEqual([]);
  });
});

describe('clubs and payments', () => {
  it('checks a club', () => {
    const ok = { name: 'Kochi Sports Academy', sport: 'football', from: '2024', to: '' };
    expect(checkClub(ok, 2026)).toBeNull();
    expect(checkClub({ ...ok, name: ' a ' }, 2026)).toBe('name');
    expect(checkClub({ ...ok, from: '2027' }, 2026)).toBe('from');
    expect(checkClub({ ...ok, to: '2023' }, 2026)).toBe('to');
    const c = (id: string, to: number | null): Club => ({ id, name: id, sport: 'football', from: 2020, to });
    expect(clubGroups([c('a', null), c('b', 2022), c('c', 2024)])).toMatchObject({ current: [{ id: 'a' }], previous: [{ id: 'c' }, { id: 'b' }] });
  });
  it('rupees use Indian grouping, with paise only when there are any', () => {
    expect([rupees(50000), rupees(10000000), rupees(12550), rupees(0)]).toEqual(['₹500', '₹1,00,000', '₹125.50', '₹0']);
  });
  it('a hold or a failed payment has no receipt; refund steps follow the dates', () => {
    const p = (id: string, status: Payment['status'], refund?: Payment['refund']): Payment => ({ id, reference: id, title: id, date: TODAY, amount: 100, method: 'upi', status, refund });
    const r = { amount: 100, reason: 'withdrew' as const, asked: '2026-12-10', sent: '2026-12-11' };
    const t = paymentTabs([p('a', 'on_hold'), p('b', 'failed'), p('c', 'paid'), p('d', 'refunded', r)]);
    expect([t.payments.length, t.refunds.map((x) => x.id), t.receipts.map((x) => x.id).sort()]).toEqual([4, ['d'], ['c', 'd']]);
    expect(refundSteps(r).map((s) => s.done)).toEqual([true, true, false]);
  });
});

describe('one record behind every page', () => {
  const user = {
    id: 'MM_482913',
    mmId: 'MM-4827-1936',
    name: 'Anu Mary Joseph',
    dob: { dd: '14', mm: '06', yyyy: '1998' },
    sports: [{ sport: 'football' }, { sport: 'cricket' }, { sport: 'badminton' }],
  } as never;
  it('My Account, Performance, Awards and Challenges show the same numbers', async () => {
    const today = dayKey(new Date());
    const main = (await loadAccount(user)).data;
    expect(main.mmId).toBe('MM-4827-1936'); // never the long id
    const r = reportFor(main.record, today, today);
    const perf = await loadPerformance(user);
    expect(performanceReport(perf.record, 'all', today)).toMatchObject({ played: r.played, won: r.won, winRate: r.winRate });
    const bySport = [...new Set(perf.record.matches.map((m) => m.sport))];
    expect(bySport.reduce((k, s) => k + performanceReport(perf.record, s, today).played, 0)).toBe(r.played);
    expect(bySport.every((s) => perf.sports.includes(s))).toBe(true);
    const c = awardCounts((await loadAwards(user)).awards);
    expect(c.trophies + c.medals + c.mvp).toBe(r.awards);
    expect(challengeResults((await loadChallenges(user)).record)).toHaveLength(r.challenges);
    expect(main.waiting.teamInvites).toBe((await loadTeams(user)).invitations.length);
    expect(r.played).toBeGreaterThan(0); // the sample history
  }, 20000);
  it('every challenge result links back to its challenge, with no duplicates', async () => {
    const { record: rec } = await loadAccountData(user);
    const ids = rec.matches.map((m) => m.challengeId).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(0);
  });
  it('social loads without a search', async () => {
    const s = await loadSocial(user);
    expect(s.publicProfile).toBe(true);
    expect(s.follows.followers.every((p) => typeof p.iFollow === 'boolean')).toBe(true);
  });
});
