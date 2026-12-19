import { verifyText } from '@/account/format';
import { managementRows, pickRole, profileSectionHref, roleRows, rowTag, statTappable, todoCount, verificationProgress, type AccountOverview } from '@/account/model';
import {
  dayEntry,
  dayKey,
  hasDraws,
  matchDays,
  METER_TRACK, meterLayout,
  nextMatch,
  reportFor,
  sinceThen,
  weekStart,
  winRateText,
  type AccountRecord,
  type PlayerMatch,
} from '@/account/report';
import { en } from '@/i18n/en';

const m = (id: string, date: string, outcome: PlayerMatch['outcome'], extra: Partial<PlayerMatch> = {}): PlayerMatch => ({
  id,
  date,
  sport: 'football',
  source: 'challenge',
  opponent: `Team ${id}`,
  outcome,
  verified: true,
  ...extra,
});

const TODAY = '2026-12-17';
const rec = (over: Partial<AccountRecord> = {}): AccountRecord => ({
  matches: [
    m('a', '2026-11-01', 'won'),
    m('b', '2026-11-15', 'lost', { source: 'tournament' }),
    m('c', '2026-11-22', 'drawn'),
    m('d', '2026-12-05', 'won', { sport: 'badminton' }),
    m('e', '2026-12-15', 'won'),
    m('x', '2026-12-16', 'won', { verified: false }),
  ],
  upcoming: [{ id: 'u1', date: '2026-12-19', time: '18:30', sport: 'football', source: 'challenge', title: 'A vs B', detail: 'Ground' }],
  tournaments: [{ id: 't1', date: '2026-11-15' }],
  awards: [
    { id: 'w1', date: '2026-11-01' },
    { id: 'w2', date: '2026-12-15' },
  ],
  ...over,
});

describe('my account · report totals', () => {
  it('today: every verified result so far (unverified never counts)', () => {
    const r = reportFor(rec(), TODAY, TODAY);
    expect(r).toMatchObject({ asOf: TODAY, played: 5, won: 3, drawn: 1, lost: 1, winRate: 60, tournaments: 1, challenges: 4, awards: 2 });
  });

  it('earlier date: totals up to the END of that day, and what happened since', () => {
    const r = reportFor(rec(), '2026-11-22', TODAY);
    expect(r).toMatchObject({ asOf: '2026-11-22', played: 3, won: 1, drawn: 1, lost: 1, winRate: 33, awards: 1 });
    expect(sinceThen(rec(), '2026-11-22', TODAY)).toEqual({ played: 2, won: 2 });
  });

  it('match day: the match on that day is included and shown in the report box', () => {
    expect(reportFor(rec(), '2026-12-05', TODAY).played).toBe(4);
    expect(reportFor(rec(), '2026-12-04', TODAY).played).toBe(3);
    expect(dayEntry(rec(), '2026-12-05').played?.id).toBe('d');
    expect(dayEntry(rec(), '2026-12-19').scheduled?.id).toBe('u1');
    expect(dayEntry(rec(), '2026-12-16').played).toBeUndefined(); // unverified
  });

  it('before the first match: zeros, win rate "–", empty meter', () => {
    const r = reportFor(rec(), '2026-10-01', TODAY);
    expect(r).toMatchObject({ played: 0, won: 0, drawn: 0, lost: 0, winRate: null, tournaments: 0, challenges: 0, awards: 0 });
    expect(winRateText(r.winRate)).toBe('–');
    expect(meterLayout(r)).toEqual({ heights: { lost: 0, drawn: 0, won: 0 }, labels: [] });
  });

  it('future date: the same totals as today', () => {
    const future = reportFor(rec(), '2027-01-16', TODAY);
    expect(future).toEqual(reportFor(rec(), TODAY, TODAY));
    expect(future.asOf).toBe(TODAY);
  });

  it('a corrected result changes every date (nothing is stored per day)', () => {
    const before = rec();
    const after = rec({ matches: before.matches.map((x) => (x.id === 'a' ? { ...x, outcome: 'lost' as const } : x)) });
    for (const day of ['2026-11-01', '2026-11-30', TODAY]) {
      expect(reportFor(after, day, TODAY).won).toBe(reportFor(before, day, TODAY).won - 1);
      expect(reportFor(after, day, TODAY).lost).toBe(reportFor(before, day, TODAY).lost + 1);
    }
  });

  it('sport with no draws: a "drawn" badminton result is not valid and never counts; the drawn label hides', () => {
    expect(hasDraws('badminton')).toBe(false);
    expect(hasDraws('football')).toBe(true);
    const r = reportFor(rec({ matches: [m('p', '2026-12-01', 'won', { sport: 'badminton' }), m('q', '2026-12-02', 'drawn', { sport: 'badminton' })] }), TODAY, TODAY);
    expect(r).toMatchObject({ played: 1, drawn: 0 });
    expect(meterLayout(r).labels.map((l) => l.key)).toEqual(['won']);
    expect(matchDays(rec({ matches: [m('q', '2026-12-02', 'drawn', { sport: 'badminton' })], upcoming: [] })).size).toBe(0);
  });

  it('win rate: whole percent of verified matches, "–" with none', () => {
    expect(winRateText(reportFor(rec(), TODAY, TODAY).winRate)).toBe('60%');
    expect(winRateText(reportFor(rec({ matches: [m('l', '2026-12-01', 'lost')] }), TODAY, TODAY).winRate)).toBe('0%');
    expect(reportFor(rec({ matches: [m('w', '2026-12-01', 'won'), m('l', '2026-12-02', 'lost'), m('l2', '2026-12-03', 'lost')] }), TODAY, TODAY).winRate).toBe(33);
  });

  it('only losses: the meter is all "lost", the other labels are hidden', () => {
    const r = reportFor(rec({ matches: [m('l1', '2026-12-01', 'lost'), m('l2', '2026-12-02', 'lost')] }), TODAY, TODAY);
    const meter = meterLayout(r);
    expect(meter.heights).toEqual({ lost: METER_TRACK, drawn: 0, won: 0 });
    expect(meter.labels.map((l) => l.key)).toEqual(['lost']);
  });

  it('meter labels never overlap', () => {
    const { labels } = meterLayout({ played: 20, won: 18, drawn: 1, lost: 1 });
    for (let i = 1; i < labels.length; i++) expect(labels[i]!.top - labels[i - 1]!.top).toBeGreaterThanOrEqual(26);
  });

  it('uses the local day, weeks start on Monday, and finds the next match', () => {
    expect(dayKey(new Date(2026, 11, 17, 23, 30))).toBe('2026-12-17');
    expect(weekStart('2026-12-17')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(nextMatch(rec(), TODAY)?.id).toBe('u1');
    expect(nextMatch(rec(), '2026-12-20')).toBeNull();
  });
});

const overview = (over: Partial<AccountOverview> = {}): AccountOverview => ({
  mmId: 'MM-4827-1936', share: { name: 'Anu' },
  name: 'Test Player',
  roles: ['player'],
  verification: { mobile: { state: 'verified' }, email: { state: 'todo' }, player: { state: 'verified' }, age: { state: 'verified' } },
  profileFilled: 88,
  sports: ['football'],
  record: rec(),
  waiting: { teamInvites: 1, challengesToAnswer: 1, refereeToAccept: 0 },
  ...over,
});

describe('my account · roles and rows', () => {
  it('P0 shows only the P0 rows, in order', () => {
    expect(roleRows('player', 'p0')).toEqual(['details', 'sports', 'tournaments', 'matches']);
    expect(managementRows('p0')).toEqual(['notifications', 'settings', 'help']);
  });

  it('P1 and P2 add their rows in the spec order', () => {
    expect(roleRows('player', 'p2')).toEqual(['details', 'sports', 'tournaments', 'matches', 'performance', 'teams', 'awards', 'challenges', 'social']);
    expect(managementRows('p2')).toEqual(['notifications', 'payments', 'settings', 'help']);
  });

  it("each role's own tools come first", () => {
    expect(roleRows('organiser', 'p0').slice(0, 2)).toEqual(['management', 'organisers']);
    expect(roleRows('referee', 'p0')[0]).toBe('assigned');
  });

  it('remembers the last role only while the account still holds it', () => {
    expect(pickRole(['player', 'organiser'], 'organiser')).toBe('organiser');
    expect(pickRole(['player'], 'organiser')).toBe('player');
    expect(pickRole(['player', 'organiser'], null)).toBe('player');
  });

  it('Win Rate and Awards cards are numbers only in P0', () => {
    expect(statTappable('tournaments', 'p0')).toBe(true);
    expect(statTappable('challenges', 'p0')).toBe(true);
    expect(statTappable('winRate', 'p0')).toBe(false);
    expect(statTappable('awards', 'p0')).toBe(false);
    expect(statTappable('awards', 'p1')).toBe(true);
  });

  it('lime tags only when the player must act; hidden P1 rows never add to "to do"', () => {
    const a = overview();
    expect(rowTag('details', a, 'p0')).toEqual({ kind: 'verify', n: 1 });
    expect(rowTag('teams', a, 'p0')).toBeNull();
    expect(todoCount('player', a, 'p0')).toBe(1);
    expect(todoCount('player', a, 'p1')).toBe(3);
  });

  it('nothing to do: no tag and a zero count (the closed card hides it)', () => {
    const done = overview({
      verification: { mobile: { state: 'verified' }, email: { state: 'verified' }, player: { state: 'verified' }, age: { state: 'verified' } },
      waiting: { teamInvites: 0, challengesToAnswer: 0, refereeToAccept: 0 },
    });
    expect(todoCount('player', done, 'p2')).toBe(0);
    expect(verificationProgress(done.verification).complete).toBe(true);
  });

  it('old links still land on the right page', () => {
    expect(profileSectionHref('organisers')).toBe('/profile/organisers');
    expect(profileSectionHref(undefined)).toBeNull();
    expect(profileSectionHref('other')).toBeNull();
  });
});

describe('my account · new player and verification', () => {
  const fresh = overview({
    verification: { mobile: { state: 'verified' }, email: { state: 'todo' }, player: { state: 'review' }, age: { state: 'failed', reason: 'Photo unclear' } },
    record: { matches: [], upcoming: [], tournaments: [], awards: [] },
    waiting: { teamInvites: 0, challengesToAnswer: 0, refereeToAccept: 0 },
  });

  it('a new player: zeros, "–", empty meter, no awards', () => {
    const r = reportFor(fresh.record, TODAY, TODAY);
    expect(r).toMatchObject({ played: 0, awards: 0, tournaments: 0, challenges: 0, winRate: null });
    expect(meterLayout(r).labels).toEqual([]);
  });

  it('"X of 4 done" and what is left (in review and failed are not done)', () => {
    const v = verifyText(en.account, fresh.verification);
    expect(v.title).toBe('Get verified: 1 of 4 done');
    expect(v.left).toBe('Email, player ID and age are left');
    expect(verifyText(en.account, overview().verification)).toMatchObject({ title: 'Almost verified: 3 of 4 done', left: 'Only your email is left' });
  });

  it('the overview carries no private fields', () => {
    const keys = Object.keys(overview());
    for (const k of ['dob', 'gender', 'phone', 'email', 'guardian']) expect(keys).not.toContain(k);
  });
});
