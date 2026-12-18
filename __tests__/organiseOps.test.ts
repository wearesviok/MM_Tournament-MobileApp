import './fixtures/officials';
import { generateFixtures, knockoutRound, nextKnockout, pointsTable, roundRobin } from '@/organise/ops';
import { addDays } from '@/organise/rules';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { seedOrganise } from './fixtures/seedOrganise';
import { createStore } from '@/organise/server/store';
import { OrganiseError } from '@/organise/server/errors';
import type { FormatInfo, Match, Schedule } from '@/organise/types';

const ARUN: Ctx = { userId: 'MM-482913', name: 'Arun Thomas' };
const JITHIN: Ctx = { userId: 'MM-310001', name: 'Jithin Paul' };
const PLAYER: Ctx = { userId: 'MM-777001', name: 'Rahul K' };
const ADMIN: Ctx = { userId: 'MM-ADMIN-01', admin: true };
const fails = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof OrganiseError ? e.code : String(e)),
  );
const squad = (n: number, p = 'P') => Array.from({ length: n }, (_, i) => ({ name: `${p} ${i + 1}`, role: '' }));
const SCHED: Schedule = {
  startDate: '2027-01-10',
  endDate: '2027-01-12',
  regOpen: '2026-12-20',
  regClose: '2027-01-03',
  teamConfirm: '2027-01-05',
  squadDeadline: '2027-01-07',
  fixturesDate: '2027-01-08',
  matchNotes: '',
};
const FMT = (type: FormatInfo['type'], groups = 2): FormatInfo => ({
  type,
  minTeams: 2,
  maxTeams: 16,
  playersPerTeam: 7,
  squadSize: 12,
  substitutes: 5,
  matchDuration: 40,
  durationUnit: 'minutes',
  rounds: 1,
  groups,
  rules: '',
});
const ids = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}` }));
const asMatches = (ms: ReturnType<typeof generateFixtures>['matches']): Match[] => ms.map((m, i) => ({ ...m, id: `m${i}`, tournamentId: 't', code: `M${i}` }));

async function setup() {
  const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
  await seedOrganise(server);
  const list = await server.listOrgTournaments(ARUN);
  const byName = (n: string) => list.find((t) => t.name === n)!.id;
  return { server, t10: byName('KCC Monsoon T10 Cup'), wfl: byName('KCC Winter Football League') };
}

describe('ops · fixtures', () => {
  it('round robin: everyone meets everyone once', () => {
    const rr = roundRobin(['a', 'b', 'c', 'd', 'e']);
    const pairs = rr.flat().map((p) => [...p].sort().join(''));
    expect(pairs).toHaveLength(10);
    expect(new Set(pairs).size).toBe(10);
  });
  it('league legs and group stages', () => {
    expect(generateFixtures({ ...FMT('league'), rounds: 2 }, SCHED, [], ids(4)).matches).toHaveLength(12);
    const g = generateFixtures(FMT('group_knockout', 2), SCHED, [], ids(8));
    expect(g.matches).toHaveLength(12); // 2 groups of 4 → 6 + 6
    expect(new Set(Object.values(g.groups))).toEqual(new Set(['A', 'B']));
  });
  it('knockout gives byes to the top seeds and builds the next round from winners', () => {
    const r1 = asMatches(knockoutRound(['e1', 'e2', 'e3', 'e4', 'e5', 'e6'], 1, SCHED, []));
    expect(r1).toHaveLength(4);
    expect(r1.filter((m) => m.summary === 'Bye').map((m) => m.winnerId)).toEqual(['e1', 'e2']);
    expect(nextKnockout(r1, [], SCHED, [])).toEqual([]); // not decided yet
    const done = r1.map((m) => (m.summary === 'Bye' ? m : { ...m, status: 'completed' as const, confirmed: true, winnerId: m.homeId }));
    const sf = nextKnockout(done, [], SCHED, []);
    expect(sf.map((m) => [m.homeId, m.awayId, m.roundLabel])).toEqual([
      ['e1', 'e2', 'Semi-final'],
      ['e3', 'e4', 'Semi-final'],
    ]);
  });
  it('group stage leads into a cross-over knockout', () => {
    const t = { matches: asMatches(generateFixtures(FMT('group_knockout', 2), SCHED, [], ids(4)).matches) };
    const entries = [
      { id: 'e1', name: 'A1', group: 'A' },
      { id: 'e4', name: 'A2', group: 'A' },
      { id: 'e2', name: 'B1', group: 'B' },
      { id: 'e3', name: 'B2', group: 'B' },
    ];
    const played = t.matches.map((m) => ({
      ...m,
      status: 'completed' as const,
      confirmed: true,
      score: { home: 1, away: 0 },
      winnerId: m.homeId!.match(/e[12]/) ? m.homeId : m.awayId,
    }));
    const ko = nextKnockout(played, pointsTable('football', entries, played), SCHED, []);
    expect(ko.map((m) => [m.homeId, m.awayId].sort().join('-')).sort()).toEqual(['e1-e3', 'e2-e4']);
  });
});

describe('ops · points table', () => {
  const base = { stage: 'league', group: null, status: 'completed', confirmed: true } as const;
  const entries = [
    { id: 'a', name: 'Alpha', group: null },
    { id: 'b', name: 'Beta', group: null },
    { id: 'c', name: 'Gamma', group: null },
  ];
  it('football: 3 / 1 / 0 with goal difference, unconfirmed results ignored', () => {
    const ms = [
      { ...base, homeId: 'a', awayId: 'b', score: { home: 3, away: 0 }, winnerId: 'a' },
      { ...base, homeId: 'b', awayId: 'c', score: { home: 1, away: 1 }, winnerId: null },
      { ...base, homeId: 'c', awayId: 'a', score: { home: 5, away: 0 }, winnerId: 'c', confirmed: false },
    ] as unknown as Match[];
    const [table] = pointsTable('football', entries, ms);
    expect(table!.rows.map((r) => [r.name, r.points, r.tieBreak])).toEqual([
      ['Alpha', 3, 3],
      ['Gamma', 1, 0],
      ['Beta', 1, -3],
    ]);
  });
  it('cricket: 2 points a win, net run rate from overs', () => {
    const ms = [{ ...base, homeId: 'a', awayId: 'b', score: { home: 120, away: 100, homeOvers: 10, awayOvers: 10 }, winnerId: 'a' }] as unknown as Match[];
    const [table] = pointsTable('cricket', entries.slice(0, 2), ms);
    expect(table!.rows[0]).toMatchObject({ name: 'Alpha', points: 2, tieBreak: 2 });
    expect(table!.rows[1]!.tieBreak).toBe(-2);
  });
});

describe('ops · registrations and squads', () => {
  it('registers, rejects duplicates and checks squad size', async () => {
    const { server, t10 } = await setup();
    expect(await fails(server.registerEntry(PLAYER, t10, { kind: 'team', name: 'Too Small', phone: '9847011111', players: squad(3) }))).toBe('VALIDATION');
    const e = await server.registerEntry(PLAYER, t10, { kind: 'team', name: 'Edappally Eagles', phone: '9847011111', players: squad(11) });
    expect(e.status).toBe('pending');
    expect(await fails(server.registerEntry(PLAYER, t10, { kind: 'team', name: 'Again', phone: '9847011111', players: squad(11) }))).toBe('CONFLICT');
    expect(await fails(server.registerEntry({ userId: 'MM-777002', name: 'X' }, t10, { kind: 'individual', name: '', phone: '9847011112', players: squad(1) }))).toBe('VALIDATION');
    expect((await server.updateSquad(PLAYER, e.id, squad(13))).players).toHaveLength(13);
    expect(await fails(server.updateSquad({ userId: 'MM-777003' }, e.id, squad(12)))).toBe('FORBIDDEN');
  });
  it('organisers approve up to the team limit and players are notified', async () => {
    const { server, t10 } = await setup();
    const e = await server.registerEntry(PLAYER, t10, { kind: 'team', name: 'Edappally Eagles', phone: '9847011111', players: squad(11) });
    expect(await fails(server.reviewEntry(PLAYER, t10, e.id, 'approve'))).toBe('FORBIDDEN');
    expect(await fails(server.reviewEntry(ARUN, t10, e.id, 'reject'))).toBe('VALIDATION');
    await server.reviewEntry(JITHIN, t10, e.id, 'approve');
    const n = await server.myNotifications(PLAYER);
    expect(n[0]).toMatchObject({ title: 'You’re in: KCC Monsoon T10 Cup', read: false });
    await server.markNotificationsRead(PLAYER);
    expect((await server.myNotifications(PLAYER)).every((x) => x.read)).toBe(true);
    expect((await server.myEntries(PLAYER))[0]).toMatchObject({ tournamentName: 'KCC Monsoon T10 Cup', status: 'approved' });
  });
  it('fixtures need enough approved entries and are locked once matches are played', async () => {
    const { server, t10, wfl } = await setup();
    expect(await fails(server.generateFixtures(ARUN, t10))).toBe('VALIDATION'); // 2 approved, min 4
    expect(await fails(server.generateFixtures(ARUN, wfl))).toBe('INVALID_STATUS');
  });
});

describe('ops · matches, results and the public page', () => {
  it('seeded league: 10 fixtures, 4 confirmed results on the table, 1 provisional, 1 live', async () => {
    const { server, wfl } = await setup();
    const p = await server.publicTournament({ userId: null }, wfl);
    expect(p.matches).toHaveLength(10);
    expect(p.matches.filter((m) => m.status === 'live')).toHaveLength(1);
    expect(p.table[0]!.rows.reduce((n, r) => n + r.played, 0)).toBe(8);
    expect(p.canRegister).toBe(false);
  });
  it('results need a winner when draws are not allowed, and confirming counts them', async () => {
    const { server, wfl } = await setup();
    const ops = await server.getOps(ARUN, wfl);
    const m = ops.matches.find((x) => x.status === 'scheduled')!;
    const r = await server.recordResult(ARUN, wfl, m.id, { score: { home: 2, away: 1 }, winnerId: null, summary: '', confirm: false });
    expect(r).toMatchObject({ winnerId: m.homeId, confirmed: false });
    const before = (await server.getOps(ARUN, wfl)).table[0]!.rows.reduce((n, x) => n + x.played, 0);
    await server.confirmResult(ARUN, wfl, m.id);
    expect((await server.getOps(ARUN, wfl)).table[0]!.rows.reduce((n, x) => n + x.played, 0)).toBe(before + 2);
  });
  it('unpublished tournaments are hidden from the public; members can preview', async () => {
    const { server } = await setup();
    const draft = (await server.listOrgTournaments(ARUN)).find((t) => t.status === 'draft')!.id;
    expect(await fails(server.publicTournament(PLAYER, draft))).toBe('NOT_FOUND');
    expect((await server.publicTournament(ARUN, draft)).status).toBe('draft');
  });
  it('booking an official goes through MM and puts them on the match when assigned', async () => {
    const { server, wfl } = await setup();
    const ops = await server.getOps(ARUN, wfl);
    const m = ops.matches.find((x) => x.status === 'scheduled' && !x.referee)!;
    expect(await fails(server.bookOfficial(ARUN, wfl, 'off-biju', m.id))).toBe('VALIDATION'); // cricket umpire
    const r = await server.bookOfficial(ARUN, wfl, 'off-reshma', m.id);
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'quotation_sent', quote: { amount: 1500, note: '' } });
    await server.respondToServiceRequest(ARUN, r.id, 'accept');
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'confirmed' });
    await server.adminUpdateServiceRequest(ADMIN, r.id, { status: 'assigned', assignee: 'Reshma Nair' });
    expect((await server.getOps(ARUN, wfl)).matches.find((x) => x.id === m.id)!.referee).toBe('Reshma Nair');
  });
  it('complaints are resolved by MM with an outcome; monitoring lists live matches', async () => {
    const { server } = await setup();
    const [c] = await server.adminComplaints(ADMIN);
    expect(await fails(server.adminResolveComplaint(ADMIN, c!.id, 'resolved'))).toBe('VALIDATION');
    expect((await server.adminResolveComplaint(ADMIN, c!.id, 'resolved', 'Player verified as registered on the day.')).status).toBe('resolved');
    expect(await fails(server.adminComplaints(ARUN))).toBe('FORBIDDEN');
    const mon = await server.adminMonitor(ADMIN);
    expect(mon.find((x) => x.name === 'KCC Winter Football League')!.live).toHaveLength(1);
  });
  it('dashboard and analytics', async () => {
    const { server, wfl } = await setup();
    const [kcc] = await server.myOrganisations(ARUN);
    expect(await server.orgDashboard(ARUN, kcc!.id)).toMatchObject({ total: 6, draft: 1, published: 2, live: 1, registeredTeams: 7, pendingEntries: 1 });
    const a = (await server.getOps(ARUN, wfl)).analytics;
    expect(a).toMatchObject({ fillRate: 83, paid: 4, matches: { total: 10, completed: 5, live: 1 }, openComplaints: 1 });
    expect(a.topScore?.value).toBe(4);
  });
  it('schedule helper keeps dates inside the tournament', () => {
    const g = generateFixtures(FMT('round_robin'), SCHED, [], ids(6)).matches;
    expect(g.every((m) => m.date >= SCHED.startDate && m.date <= SCHED.endDate)).toBe(true);
    expect(addDays(SCHED.startDate, 2)).toBe(SCHED.endDate);
  });
});
