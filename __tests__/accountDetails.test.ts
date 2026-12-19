import {
  ageOn,
  canEnterTournaments,
  defaultSettings,
  guardianStatus,
  isMinor,
  makePrimary,
  PRIVATE_FIELDS,
  profileFilled,
  publicView,
  shareIdentity,
  showChangePassword,
  validEmail,
  validPhone,
  type PersonalInfo,
} from '@/account/details';
import { daysUntil, initials, matchTabs, notifTab, tournamentSections, tournamentTabs, type TournamentEntry } from '@/account/lists';
import type { AccountRecord } from '@/account/report';

const NOW = new Date(2026, 11, 17, 12, 0); // Thu 17 Dec 2026, noon (local)
const TODAY = '2026-12-17';

const person = (over: Partial<PersonalInfo> = {}): PersonalInfo => ({
  mmId: 'MM-4827-1936',
  name: 'Anu Mary Joseph',
  photo: 'https://example.com/p.jpg',
  dob: { dd: '14', mm: '06', yyyy: '1998' },
  gender: 'female',
  phone: '9447055120',
  email: 'anu@example.com',
  state: 'Kerala',
  district: 'Ernakulam',
  city: 'Kakkanad',
  bio: 'Doubles',
  verification: { mobile: { state: 'verified' }, email: { state: 'todo' }, player: { state: 'verified' }, age: { state: 'verified' } },
  guardian: null,
  ...over,
});

describe('profile ring', () => {
  const all = { picture: true, sport: true };
  it('is full with everything the player can fill in, email or not', () => {
    expect(profileFilled(person(), all)).toBe(100);
    expect(profileFilled(person({ email: null }), all)).toBe(100);
  });
  it('drops one part for each thing missing, and spaces do not count', () => {
    expect(profileFilled(person({ bio: '  ' }), all)).toBe(88);
    expect(profileFilled(person({ bio: '', city: '' }), { picture: false, sport: true })).toBe(63);
    expect(profileFilled(person({ name: '', dob: null, gender: null, phone: null, bio: '', city: '' }), { picture: false, sport: false })).toBe(0);
  });
});

describe('age and guardian', () => {
  it('counts age by birthday, not by year', () => {
    expect(ageOn({ dd: '18', mm: '12', yyyy: '2008' }, NOW)).toBe(17); // 18 tomorrow
    expect(ageOn({ dd: '17', mm: '12', yyyy: '2008' }, NOW)).toBe(18); // 18 today
    expect(ageOn(null, NOW)).toBeNull();
  });
  it('an adult needs no guardian', () => {
    expect(guardianStatus(person(), NOW)).toBe('not_needed');
    expect(canEnterTournaments(person(), NOW)).toBe(true);
  });
  it('under 18 cannot enter a tournament until a guardian consents', () => {
    const kid = person({ dob: { dd: '01', mm: '01', yyyy: '2012' } });
    expect(isMinor(kid.dob, NOW)).toBe(true);
    expect(guardianStatus(kid, NOW)).toBe('needed');
    expect(canEnterTournaments(kid, NOW)).toBe(false);
    const noConsent = { ...kid, guardian: { name: 'Mary', relation: 'Mother', phone: '9447000000', consent: false } };
    expect(canEnterTournaments(noConsent, NOW)).toBe(false);
    const ok = { ...kid, guardian: { ...noConsent.guardian, consent: true } };
    expect(guardianStatus(ok, NOW)).toBe('done');
    expect(canEnterTournaments(ok, NOW)).toBe(true);
  });
});

describe('privacy', () => {
  it('the public view never carries a private field', () => {
    const v = publicView(person({ guardian: { name: 'X', relation: 'Father', phone: '9', consent: true } }), NOW) as Record<string, unknown>;
    for (const f of PRIVATE_FIELDS) expect(v).not.toHaveProperty(f);
    expect(JSON.stringify(v)).not.toMatch(/9447055120|anu@example\.com|1998/);
    expect(v.name).toBe('Anu Mary Joseph');
  });
  it('under 18: first name only and no photo', () => {
    const v = publicView(person({ dob: { dd: '01', mm: '01', yyyy: '2012' } }), NOW);
    expect(v.name).toBe('Anu');
    expect(v.photo).toBeUndefined();
  });
  it('under-18 profiles start private; adults start public', () => {
    expect(defaultSettings(true)).toMatchObject({ publicProfile: false, showRanking: false });
    expect(defaultSettings(false)).toMatchObject({ publicProfile: true, showRanking: true });
  });
  it('hides Change password when login is OTP only', () => {
    expect(showChangePassword()).toBe(false);
    expect(showChangePassword(['otp', 'password'])).toBe(true);
  });
});

describe('form checks', () => {
  it('checks mobile numbers and emails', () => {
    expect(validPhone('9447055120')).toBe(true);
    expect(validPhone('1234567890')).toBe(false);
    expect(validPhone('94470')).toBe(false);
    expect(validEmail('a@b.in')).toBe(true);
    expect(validEmail('a@b')).toBe(false);
  });
  it('making a sport primary moves it first and keeps the rest in order', () => {
    const list = [{ sport: 'badminton' }, { sport: 'football' }, { sport: 'cricket' }];
    expect(makePrimary(list, 'cricket').map((s) => s.sport)).toEqual(['cricket', 'badminton', 'football']);
  });
});

describe('My Matches tabs', () => {
  const rec: AccountRecord = {
    matches: [
      { id: 'a', date: '2026-12-10', sport: 'badminton', source: 'challenge', opponent: 'A', outcome: 'won', verified: true },
      { id: 'b', date: '2026-12-15', sport: 'badminton', source: 'challenge', opponent: 'B', outcome: 'lost', verified: true },
      { id: 'c', date: '2026-12-16', sport: 'badminton', source: 'challenge', opponent: 'C', outcome: 'won', verified: false },
    ],
    upcoming: [
      { id: 'later', date: '2026-12-19', time: '18:30', sport: 'badminton', source: 'challenge', title: 'L', detail: '' },
      { id: 'live', date: TODAY, time: '11:00', sport: 'badminton', source: 'challenge', title: 'Now', detail: '' },
      { id: 'over', date: TODAY, time: '07:00', sport: 'badminton', source: 'challenge', title: 'Old', detail: '' },
      { id: 'notime', date: '2026-12-18', sport: 'badminton', source: 'tournament', title: 'T', detail: '' },
    ],
    tournaments: [],
    awards: [],
  };
  const t = matchTabs(rec, NOW);
  it('live is a match that started in the last 3 hours', () => expect(t.live.map((m) => m.id)).toEqual(['live']));
  it('upcoming is soonest first and leaves out finished slots', () => expect(t.upcoming.map((m) => m.id)).toEqual(['notime', 'later']));
  it('completed has verified results only, newest first', () => expect(t.completed.map((m) => m.id)).toEqual(['b', 'a']));
  it('unverified results wait separately', () => expect(t.waiting.map((m) => m.id)).toEqual(['c']));
  it('counts days and makes initials', () => {
    expect(daysUntil('2026-12-19', TODAY)).toBe(2);
    expect(initials('Kaloor Smashers')).toBe('KS');
    expect(initials('Team (A)')).toBe('T');
  });
});

describe('My Tournaments tabs', () => {
  const e = (id: string, status: TournamentEntry['status'], start: string, end = start, extra: Partial<TournamentEntry> = {}): TournamentEntry => ({
    id,
    tournamentId: id,
    name: id,
    sport: 'badminton',
    startDate: start,
    endDate: end,
    team: null,
    status,
    ...extra,
  });
  const list = [
    e('soon', 'approved', '2026-12-20'),
    e('wait', 'pending', '2026-12-28', '2026-12-28', { reason: 'Waiting for your partner to accept' }),
    e('full', 'not_approved', '2027-01-10', '2027-01-10', { reason: 'This category is full' }),
    e('past', 'approved', '2026-11-01'),
    e('won', 'completed', '2026-10-01', '2026-10-01', { certificate: { kind: 'winner', url: 'x' } }),
    e('gone', 'withdrawn', '2026-12-01'),
    e('off', 'cancelled', '2026-12-05'),
  ];
  const t = tournamentTabs(list, TODAY);
  it('upcoming: approved and not over', () => expect(t.upcoming.map((x) => x.id)).toEqual(['soon']));
  it('registrations: every open entry, with not approved kept so the player can find another', () => expect(t.registrations.map((x) => x.id)).toEqual(['soon', 'wait', 'full']));
  it('completed includes an approved entry whose dates have passed', () => expect(t.completed.map((x) => x.id)).toEqual(['past', 'won']));
  it('withdrawn holds withdrawn and cancelled entries', () => expect(t.withdrawn.map((x) => x.id)).toEqual(['off', 'gone']));
  it('sections: every entry once, split by who has to act', () => {
    const all = [...list, e('short', 'pending', '2026-12-22', '2026-12-22', { squad: { have: 6, need: 11 } })];
    const s = tournamentSections(all, TODAY);
    const ids = (xs: TournamentEntry[]) => xs.map((x) => x.id);
    expect(ids(s.coming)).toEqual(['soon']);
    expect(ids(s.action)).toEqual(['short', 'full']);
    expect(ids(s.waiting)).toEqual(['wait']);
    expect(ids(s.played)).toEqual(['past', 'won']);
    expect(ids(s.withdrawn)).toEqual(['off', 'gone']);
    expect(s.certificates).toBe(1);
    expect([s.coming, s.action, s.waiting, s.played, s.withdrawn].flat()).toHaveLength(all.length);
  });
});

describe('Notifications tabs', () => {
  it('sorts events into tabs; organisation and support updates stay under All only', () => {
    expect(notifTab('tournament_approved')).toBe('tournaments');
    expect(notifTab('quotation_sent')).toBe('tournaments');
    expect(notifTab('org_verified')).toBeNull();
    expect(notifTab('support_reply')).toBeNull();
    expect(notifTab(null)).toBeNull();
  });
});

describe('share picture', () => {
  const kid = person({ dob: { dd: '01', mm: '01', yyyy: '2012' } });
  it('carries the name and photo only', () => {
    expect(shareIdentity(person(), NOW)).toEqual({ name: 'Anu Mary Joseph', photo: 'https://example.com/p.jpg' });
  });
  it('under 18: nothing until a guardian consents, then first name and no photo', () => {
    expect(shareIdentity(kid, NOW)).toBeNull();
    const ok = { ...kid, guardian: { name: 'Mary', relation: 'Mother', phone: '9447000000', consent: true } };
    expect(shareIdentity(ok, NOW)).toEqual({ name: 'Anu', photo: undefined });
  });
});
