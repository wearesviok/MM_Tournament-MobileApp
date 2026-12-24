/// <reference types="jest" />
import { dayOf } from '@/fitness/model';
import * as fit from '@/services/fitnessChallenges';
import * as open from '@/services/openChallenges';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const calls: { url: string; method: string; body?: unknown }[] = [];
let answer: (url: string, method: string) => [number, unknown];
const today = dayOf(new Date());
const user = { id: 'MM_me', name: 'Asha Rao', verified: true, sports: [], skills: [], dob: { dd: '02', mm: '04', yyyy: '1995' } } as never;
const me = { id: 'MM_me', name: 'Asha Rao', initials: 'AR', at: 1 };
const openRow = { id: 'opn_1', title: 'Smash', sport: 'badminton', format: 'singles', skill: 'any', ages: 'any', mode: 'individual', max: 4, slots: 3, approval: false, deadline: Date.now() + 86400000, date: '2099-01-02', time: '07:00', groundId: '', city: 'Kochi', organizer: { ...me, id: 'MM_org' }, participants: [], requests: [], left: [], createdAt: 1 };
const fitRow = { id: 'fit_1', activity: 'steps', goal: 5000, days: 7, start: today, format: 'couple', organizerId: 'MM_org', createdAt: 1, members: [{ id: 'MM_org', name: 'Org', initials: 'O', state: 'joined' }, { id: 'MM_me', name: 'Asha Rao', initials: 'AR', state: 'invited' }], logs: { MM_org: { [today]: { verified: 700, manual: 0 } } } };

beforeEach(() => {
  calls.length = 0;
  globalThis.fetch = jest.fn(async (url: string, init: { method: string; body?: string }) => {
    calls.push({ url: String(url), method: init.method, body: init.body && JSON.parse(init.body) });
    const [status, body] = answer(String(url), init.method);
    return { status, headers: { get: () => null }, text: async () => (status === 204 ? '' : JSON.stringify(body)) };
  }) as never;
});

describe('open challenges on the server', () => {
  it('lists and joins them', async () => {
    open.bindOpenUser(user);
    answer = (url, method) => [200, { data: url.endsWith('/open-challenges') ? [openRow] : url.includes('/grounds') ? [] : method === 'POST' ? { ...openRow, participants: [me] } : openRow }];
    expect((await open.listOpenChallenges()).map((c) => c.id)).toEqual(['opn_1']);
    const r = await open.joinOpenChallenge(user, 'opn_1');
    expect(r).toMatchObject({ ok: true, row: { participants: [{ id: 'MM_me' }] } });
    expect(calls.at(-1)).toMatchObject({ method: 'POST', url: expect.stringMatching(/\/open-challenges\/opn_1\/join$/) });
  });

  it('passes on why the server refused', async () => {
    answer = (_, method) => (method === 'POST' ? [409, { error: { code: 'CONFLICT', message: 'This challenge is full.' } }] : [200, { data: openRow }]);
    expect(await open.joinOpenChallenge(user, 'opn_1')).toMatchObject({ ok: false, message: 'This challenge is full.' });
  });

  it.each([
    ['withdraw', () => open.withdrawOpenChallenge(user, 'opn_1'), 'POST', /\/opn_1\/withdraw$/],
    ['approve', () => open.answerRequest(user, 'opn_1', 'MM_x', true), 'POST', /\/opn_1\/requests\/MM_x$/],
    ['remove', () => open.removeParticipant(user, 'opn_1', 'MM_x'), 'DELETE', /\/opn_1\/participants\/MM_x$/],
    ['close', () => open.closeRegistration(user, 'opn_1'), 'POST', /\/opn_1\/close$/],
    ['cancel', () => open.cancelOpenChallenge(user, 'opn_1'), 'POST', /\/opn_1\/cancel$/],
    ['record a result', () => open.recordOpenResult(user, 'opn_1', null), 'POST', /\/opn_1\/result$/],
  ])('can %s', async (_, act, method, url) => {
    answer = () => [200, { data: openRow }];
    expect(await act()).toMatchObject({ ok: true });
    expect(calls[0]).toMatchObject({ method, url: expect.stringMatching(url) });
  });
});

describe('fitness challenges on the server', () => {
  it('shows invitations with the others’ synced activity, and accepts one', async () => {
    answer = (url, method) => [200, { data: method === 'GET' ? [fitRow] : { ...fitRow, members: fitRow.members.map((m) => ({ ...m, state: 'joined' })) } }];
    await fit.bindFitnessUser(user);
    const [c] = fit.getFitness().challenges;
    expect(fit.logsFor(c!, fit.getFitness(), 'MM_me').MM_org![today]!.verified).toBe(700);
    const r = await fit.answerFitnessInvite(user, 'fit_1', true);
    expect(r).toMatchObject({ ok: true, row: { members: [{ state: 'joined' }, { state: 'joined' }] } });
    expect(calls.at(-1)).toMatchObject({ body: { accept: true }, url: expect.stringMatching(/\/fit_1\/answer$/) });
  });

  it('creates one and sends what I type in', async () => {
    answer = (url, method) => (method === 'PUT' ? [204, null] : [method === 'POST' ? 201 : 200, { data: method === 'GET' ? [] : { ...fitRow, id: 'fit_2', organizerId: 'MM_me' } }]);
    await fit.bindFitnessUser({ ...(user as object), id: 'MM_two' } as never);
    const r = await fit.createFitnessChallenge({ ...(user as object), id: 'MM_two' } as never, { activity: 'steps', goal: 5000, days: 7, start: today, format: 'solo', invite: [] });
    expect(r).toMatchObject({ ok: true, row: { id: 'fit_2' } });
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ activity: 'steps', goal: 5000, days: 7, start: today, format: 'solo', invite: [] });
    fit.setManual('steps', today, 1200);
    await new Promise((done) => setTimeout(done, 0));
    expect(calls.at(-1)).toMatchObject({ method: 'PUT', body: { activity: 'steps', days: { [today]: { verified: 0, manual: 1200 } } } });
  });
});
