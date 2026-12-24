/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
/** The grounds list is not connected yet, so the tests bring their own. */
let mockSent = 0;
jest.mock('@/services/teamChallenges', () => ({
  ...jest.requireActual('@/services/teamChallenges'),
  groundsAt: () => [{ id: 'g1', name: 'Test Court', kind: 'Court', area: 'Kakkanad', rating: 4, free: true }],
  // Sending goes to the server (playerChallengesApi.test.ts); here the sent row stays local.
  sendPlayerRow: async (b: { sport: string; format: string; date: string; time: string; groundId: string; note?: string; opponent: { id: string } }) => {
    const t = jest.requireActual('@/services/teamChallenges');
    const id = `pc-${++mockSent}`;
    const row = { ...b, id, category: 'player', fromTeamId: t.ME, toTeamId: b.opponent.id, opponent: { id: b.opponent.id, name: 'Dev Nair', short: 'Dev', initials: 'DN' }, message: b.note, status: 'pending', direction: 'sent', createdAt: Date.now() };
    t.addPlayerRow(row);
    return row;
  },
}));
import { playerFormatsOf } from '@/config/challengeFormats';
import { addDays, analyticsOf, combinedOf, dayOf, draftProblems, phaseOf, progressOf, rankingOf, type FitnessChallenge, type Log } from '@/fitness/model';
import type { AccountUser } from '@/services/account';
import { groupOf, historyOf, invitesOf } from '@/services/challengeInbox';
import { mayCreate, mayJoin, startProblem } from '@/services/challengeRules';
import * as fit from '@/services/fitnessChallenges';
import * as open from '@/services/openChallenges';
import * as pc from '@/services/playerChallenges';
import { acceptTeamChallenge, allMyTeamChallenges, challengeById, groundsAt, updatePlayerRow } from '@/services/teamChallenges';

const person = (over: Partial<AccountUser> = {}) => ({ id: 'me-1', name: 'Asha Rao', verified: true, dob: '1995-04-02', skills: [{ sport: 'badminton', level: 'intermediate' }], ...over }) as unknown as AccountUser;
const asha = person();
const ben = person({ id: 'ben-1', name: 'Ben Roy' });
const soon = (n: number) => dayOf(new Date(Date.now() + n * 86400000));
const freeAt = (sport: string, date: string, time: string) => groundsAt(sport, date, time).find((g) => g.free)!.id;
const draft = (over: Partial<pc.PlayerDraft> = {}): pc.PlayerDraft => {
  const d = { sport: 'badminton', date: soon(20), time: '07:00', ...over };
  return { opponent: { id: 'px-1', name: 'Dev Nair', initials: 'DN' }, format: playerFormatsOf(d.sport)[0]!.id, groundId: freeAt(d.sport, d.date, d.time), ...d };
};
const post = (over: Partial<open.OpenDraft> = {}): open.OpenDraft => ({ title: 'Morning smash', sport: 'badminton', format: 'singles', description: '', rules: '', skill: 'any', ages: 'any', mode: 'individual', max: 2, slots: 1, approval: false, deadline: new Date(`${soon(10)}T07:00`).getTime() - 12 * 3600000, date: soon(10), time: '07:00', groundId: freeAt('badminton', soon(10), '07:00'), city: 'Kochi', ...over });

describe('who may take part', () => {
  it('only verified players create; a minor needs guardian consent for both', () => {
    expect(mayCreate({ verified: false, minor: false, guardianOk: true })).toMatchObject({ code: 'verify' });
    expect(mayCreate({ verified: true, minor: true, guardianOk: false })).toMatchObject({ code: 'guardian' });
    expect(mayJoin({ verified: false, minor: true, guardianOk: false })).toMatchObject({ code: 'guardian' });
    expect(mayJoin({ verified: false, minor: false, guardianOk: true })).toBeNull();
  });
  it('a start must be a real date, ahead, and within 90 days', () => {
    const now = new Date('2026-12-18T10:00').getTime();
    expect(startProblem('2026-02-30', '07:00', now)).toBeTruthy();
    expect(startProblem('2026-12-18', '09:00', now)).toBeTruthy();
    expect(startProblem('2027-12-18', '09:00', now)).toBeTruthy();
    expect(startProblem('2026-12-19', '09:00', now)).toBeNull();
  });
});

describe('player challenge', () => {
  it('refuses a format the sport does not have, yourself, and a duplicate', async () => {
    expect(await pc.sendPlayerChallenge(asha, draft({ format: 'nope' }))).toMatchObject({ ok: false, code: 'invalid' });
    expect(await pc.sendPlayerChallenge(asha, draft({ opponent: { id: asha.id, name: 'x', initials: 'x' } }))).toMatchObject({ ok: false });
    expect(await pc.sendPlayerChallenge(person({ verified: false }), draft())).toMatchObject({ ok: false, code: 'verify' });
    const sent = await pc.sendPlayerChallenge(asha, draft());
    expect(sent.ok).toBe(true);
    expect(await pc.sendPlayerChallenge(asha, draft({ date: soon(22) }))).toMatchObject({ ok: false, code: 'duplicate' });
  });
  it('pending, accepted, confirmed, then upcoming', async () => {
    const sent = await pc.sendPlayerChallenge(asha, draft({ opponent: { id: 'px-2', name: 'Ira Das', initials: 'ID' }, date: soon(23) }));
    if (!sent.ok) throw new Error(sent.message);
    const { id } = sent.row;
    expect(groupOf(sent.row)).toBe('waiting');
    expect(await pc.confirmPlayerMatch(asha, id)).toMatchObject({ ok: false });
    // What the server does when the other player accepts.
    const yes = await updatePlayerRow(id, () => true, (r) => ({ ...r, status: 'accepted', needsConfirm: 'us' }));
    expect(yes.ok && groupOf(yes.row)).toBe('needs');
    const on = await pc.confirmPlayerMatch(asha, id);
    expect(on.ok && groupOf(on.row)).toBe('upcoming');
    expect((await challengeById(id))?.needsConfirm).toBeUndefined();
  });
  it('a pending invitation can be cancelled once', async () => {
    const sent = await pc.sendPlayerChallenge(asha, draft({ opponent: { id: 'px-3', name: 'Om Jain', initials: 'OJ' }, date: soon(24) }));
    if (!sent.ok) throw new Error(sent.message);
    expect(await pc.cancelPlayerChallenge(asha, sent.row.id)).toMatchObject({ ok: true });
    expect((await acceptTeamChallenge(sent.row.id)).ok).toBe(false);
  });
});

describe('open challenge', () => {
  it('publish, join, full, withdraw, join again', async () => {
    const made = await open.createOpenChallenge(asha, post());
    if (!made.ok) throw new Error(made.message);
    const { id } = made.row;
    expect(await open.joinOpenChallenge(asha, id)).toMatchObject({ ok: false });
    expect((await open.joinOpenChallenge(ben, id)).ok).toBe(true);
    expect(await open.joinOpenChallenge(ben, id)).toMatchObject({ ok: false, code: 'duplicate' });
    expect(await open.joinOpenChallenge(person({ id: 'c-1' }), id)).toMatchObject({ ok: false, code: 'full' });
    expect((await open.withdrawOpenChallenge(ben, id)).ok).toBe(true);
    expect((await open.joinOpenChallenge(person({ id: 'c-1' }), id)).ok).toBe(true);
  });
  it('only the organizer approves, removes, closes and cancels; nobody joins after closing', async () => {
    const made = await open.createOpenChallenge(asha, post({ title: 'Doubles night', format: 'doubles', max: 4, slots: 3, approval: true, time: '18:00', groundId: freeAt('badminton', soon(10), '18:00') }));
    if (!made.ok) throw new Error(made.message);
    const { id } = made.row;
    await open.joinOpenChallenge(ben, id);
    expect(open.myPart((await open.getOpenChallenge(id, ben.id))!, ben.id)).toBe('requested');
    expect((await open.answerRequest(ben, id, ben.id, true)).ok).toBe(false);
    expect((await open.answerRequest(asha, id, ben.id, true)).ok).toBe(true);
    expect((await open.removeParticipant(ben, id, ben.id)).ok).toBe(false);
    expect((await open.closeRegistration(ben, id)).ok).toBe(false);
    expect((await open.closeRegistration(asha, id)).ok).toBe(true);
    expect((await open.joinOpenChallenge(person({ id: 'c-2' }), id)).ok).toBe(false);
    expect((await open.cancelOpenChallenge(ben, id)).ok).toBe(false);
    expect((await open.cancelOpenChallenge(asha, id)).ok).toBe(true);
  });
  it('never tells other people who is asking to join', async () => {
    const made = await open.createOpenChallenge(asha, post({ title: 'Private asks', approval: true, date: soon(12), groundId: freeAt('badminton', soon(12), '07:00'), deadline: new Date(`${soon(12)}T07:00`).getTime() - 12 * 3600000 }));
    if (!made.ok) throw new Error(made.message);
    await open.joinOpenChallenge(ben, made.row.id);
    expect((await open.getOpenChallenge(made.row.id, 'someone-else'))!.requests).toHaveLength(0);
    expect((await open.getOpenChallenge(made.row.id, asha.id))!.requests).toHaveLength(1);
  });
  it('checks slots and the deadline', () => {
    expect(open.stepProblems(post({ max: 2, slots: 2 }), 1)).not.toEqual({});
    expect(open.stepProblems(post({ deadline: Date.now() - 1000 }), 2)).not.toEqual({});
    expect([0, 1, 2].map((s) => open.stepProblems(post(), s as 0))).toEqual([{}, {}, {}]);
  });
});

const T0 = '2026-12-18';
const group: FitnessChallenge = { id: 'f', activity: 'steps', goal: 10000, days: 7, start: '2026-12-15', format: 'group', organizerId: 'a', createdAt: 0, members: ['a', 'b', 'c'].map((id) => ({ id, name: id, initials: id, state: 'joined' as const })) };
const log = (v: number[], m: number[] = []): Log => Object.fromEntries(v.map((x, i) => [addDays('2026-12-15', i), { verified: x, manual: m[i] ?? 0 }]));
describe('fitness numbers', () => {
  it('ranks on synced activity only; someone with none is not ranked', () => {
    const r = rankingOf(group, { a: log([5000]), b: log([0], [90000]), c: log([8000]) }, T0);
    expect(r.map((x) => [x.member.id, x.rank, x.total])).toEqual([['c', 1, 8000], ['a', 2, 5000], ['b', null, 0]]);
    expect(r[2]!.manual).toBe(90000);
  });
  it('group total leaves manual out, target is per person', () => {
    expect(combinedOf(group, { a: log([5000], [4000]), b: log([1000]) }, T0)).toMatchObject({ total: 6000, target: 210000, todayTarget: 30000 });
  });
  it('an unfinished today does not break the streak; manual never makes one', () => {
    expect(progressOf(group, log([1, 10000, 10000, 200]), T0)).toMatchObject({ streak: 2, metDays: 2 });
    expect(progressOf(group, log([0, 0, 0], [10000, 10000, 10000]), T0).streak).toBe(0);
  });
  it('no data stays no data', () => {
    expect(progressOf(group, undefined, T0)).toMatchObject({ hasVerified: false, total: { verified: 0, manual: 0 } });
    expect(analyticsOf(undefined, T0)).toMatchObject({ activeDays: 0, total: 0 });
  });
  it('phases and draft checks', () => {
    expect([phaseOf(group, '2026-12-14'), phaseOf(group, '2026-12-21'), phaseOf(group, '2026-12-22')]).toEqual(['upcoming', 'active', 'finished']);
    const d = { activity: 'steps' as const, goal: 10000, days: 7, start: T0, format: 'couple' as const, invite: [] };
    expect(draftProblems(d, 'a', T0).invite).toBeTruthy();
    expect(draftProblems({ ...d, format: 'solo' }, 'a', T0)).toEqual({});
    expect(draftProblems({ ...d, format: 'solo', start: '2026-12-01', days: 91 }, 'a', T0)).toMatchObject({ start: expect.any(String), days: expect.any(String) });
  });
});

describe('fitness challenges and the shared tabs', () => {
  beforeAll(() => fit.bindFitnessUser(asha));
  const base = { activity: 'steps' as const, goal: 10000, days: 7, start: dayOf(new Date()) };
  it('a new solo challenge starts at zero and shows in My challenges', async () => {
    const made = await fit.createFitnessChallenge(asha, { ...base, format: 'solo', invite: [] });
    if (!made.ok) throw new Error(made.message);
    expect(progressOf(made.row, fit.logsFor(made.row, fit.getFitness(), asha.id)[asha.id], base.start).total).toEqual({ verified: 0, manual: 0 });
    expect((await allMyTeamChallenges()).some((r) => r.id === made.row.id)).toBe(true);
  });
  it('couple: one invitation sent, partner joins, a stranger cannot answer', async () => {
    const made = await fit.createFitnessChallenge(asha, { ...base, format: 'couple', invite: [{ id: 'p9', name: 'Pia Sen', initials: 'PS' }] });
    if (!made.ok) throw new Error(made.message);
    const sent = async () => invitesOf(await allMyTeamChallenges(), fit.getFitness().challenges, asha.id, () => '').filter((i) => i.id === made.row.id);
    expect((await sent()).map((i) => [i.way, i.state, i.title])).toEqual([['sent', 'pending', 'Pia Sen']]);
    expect((await fit.answerFitnessInvite(ben, made.row.id, true)).ok).toBe(false);
    expect((await fit.answerFitnessInvite(person({ id: 'p9', name: 'Pia Sen' }), made.row.id, true)).ok).toBe(true);
    expect((await sent())[0]!.state).toBe('accepted');
    expect((await fit.inviteMembers(asha, made.row.id, [{ id: 'p9', name: 'Pia Sen', initials: 'PS' }])).ok).toBe(false);
  });
  it('history counts only finished challenges, and a win only when there was one', async () => {
    const h = historyOf(await allMyTeamChallenges(), 'all');
    expect(h.done.every((r) => r.status === 'completed')).toBe(true);
    expect(h.won + h.lost + h.draw).toBeLessThanOrEqual(h.played);
  });
});

describe('invitations', () => {
  it('an answered one leaves the list once the match is over', async () => {
    const list = invitesOf(await allMyTeamChallenges(), [], asha.id, () => '');
    expect(list.some((i) => i.row && ['completed', 'withdrawn'].includes(i.row.status))).toBe(false);
    expect(list.some((i) => i.state === 'pending')).toBe(true);
  });
});
