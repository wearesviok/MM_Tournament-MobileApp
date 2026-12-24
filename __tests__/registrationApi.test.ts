/// <reference types="jest" />
import { NotConnectedError } from '@/services/notConnected';
import {
  confirmPayment, createTeam, getMyTeams, getQuote, getRegistration, getTournament, myCompleted, myUpcoming,
  registerTournament, searchPartners, startPayment, RegistrationClosedError, SlotTakenError,
} from '@/services/tournaments';

jest.mock('@/services/razorpay', () => ({ openCheckout: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const ok = (data: unknown) => reply(200, { data });
const asked = (i = 0) => ({ url: String(fetchMock.mock.calls[i][0]), method: fetchMock.mock.calls[i][1].method, body: fetchMock.mock.calls[i][1].body });

const reg = { registrationId: 'reg_1', tournamentId: 'trn_1', mode: 'team', teamName: 'Strikers', playersCount: 1, squadMin: 1, amount: 0, paid: false, status: 'confirmed' };
const tournament = { id: 'trn_1', name: 'Cup', sport: 'football', venue: { name: 'Turf', area: 'Kakkanad', lat: 10.0125, lng: 76.3512 }, startDate: '2099-01-02', startTime: '07:00', reportMinutesBefore: 30, registrationClosesAt: '2099-01-01T00:00:00Z' };

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('registering through the tournament server', () => {
  it('lists my teams for the sport and creates one', async () => {
    ok([{ id: 'tem_1', name: 'Strikers', initials: 'ST', color: '#071B49', sport: 'football', players: 1 }]);
    expect((await getMyTeams('football'))[0]!.id).toBe('tem_1');
    expect(asked().url).toMatch(/\/v1\/me\/teams\?sport=football/);

    reply(201, { data: { id: 'tem_2', name: 'New', initials: 'NE', color: '#071B49', sport: 'football', players: 1, inviteLink: 'https://x/t/c' } });
    expect((await createTeam({ name: 'New', sport: 'football' })).inviteLink).toBe('https://x/t/c');
    expect(JSON.parse(asked(1).body)).toEqual({ name: 'New', sport: 'football' });
  });

  it('asks the server for the fee', async () => {
    ok({ lines: [{ label: 'Entry fee', amount: 500 }], total: 500 });
    expect((await getQuote({ id: 'trn_1' } as never, 'team')).total).toBe(500);
    expect(asked().url).toMatch(/\/tournaments\/trn_1\/quote\?mode=team/);
  });

  it('enters a free tournament: nothing to pay, confirmed', async () => {
    reply(201, { data: { registrationId: 'reg_1', registration: reg, paymentOrder: null } });
    const r = await registerTournament({ tournamentId: 'trn_1', mode: 'team', teamId: 'tem_1' });
    expect(r).toEqual({ registrationId: 'reg_1', paymentOrder: null });
    expect(JSON.parse(asked(0).body)).toEqual({ tournamentId: 'trn_1', mode: 'team', teamId: 'tem_1' });
    expect(await startPayment(r.paymentOrder)).toBe('success');
    ok([{ ...reg, tournament }]);
    expect(await confirmPayment('reg_1')).toMatchObject({ registrationId: 'reg_1', status: 'confirmed' });
  });

  it('pays a paid entry through the test gateway, which moves no money', async () => {
    reply(201, { data: { registrationId: 'reg_1', registration: reg, paymentOrder: { provider: 'test', orderId: 'o1', amount: 500 } } });
    const r = await registerTournament({ tournamentId: 'trn_1', mode: 'team', teamId: 'tem_1' });
    expect(await startPayment(r.paymentOrder)).toBe('success');
    ok({ ...reg, paid: true });
    expect(await confirmPayment('reg_1', r.paymentOrder)).toMatchObject({ registrationId: 'reg_1', paid: true });
    expect(asked(1).url).toMatch(/\/registrations\/reg_1\/confirm$/);
    expect(JSON.parse(asked(1).body)).toEqual({ testOutcome: 'success' });
  });

  it('gives the place back for a gateway the app cannot open', async () => {
    reply(201, { data: { registrationId: 'reg_1', registration: reg, paymentOrder: { provider: 'stripe', orderId: 'o1', amount: 500 } } });
    ok({});
    await expect(registerTournament({ tournamentId: 'trn_1', mode: 'team', teamId: 'tem_1' })).rejects.toBeInstanceOf(NotConnectedError);
    expect(asked(1).url).toMatch(/\/registrations\/reg_1\/cancel$/);
  });

  it.each([
    ['SLOT_TAKEN', SlotTakenError],
    ['REGISTRATION_CLOSED', RegistrationClosedError],
  ])('turns %s into its own error', async (code, kind) => {
    reply(409, { error: { code, message: 'no' } });
    await expect(registerTournament({ tournamentId: 'trn_1', mode: 'solo' })).rejects.toBeInstanceOf(kind);
  });

  it('shows my upcoming and completed entries', async () => {
    ok([{ ...reg, tournament }]);
    const up = await myUpcoming({ lat: 10.0159, lng: 76.3419 });
    expect(up[0]!.tournament.distanceKm).toBeGreaterThan(0.5);
    expect(asked().url).toMatch(/\/me\/registrations\?status=upcoming/);

    ok([{ ...reg, tournament }]);
    expect((await getRegistration('reg_1'))!.teamName).toBe('Strikers');
    ok([]);
    expect(await getRegistration('reg_none')).toBeNull();

    ok({ items: [], hasMore: false, stats: { played: 2, titles: 1, podiums: 1, won: 0 } });
    expect((await myCompleted(1, 10)).stats.played).toBe(2);
    expect(asked(3).url).toMatch(/status=completed&page=1&pageSize=10/);
  });

  it('finds a doubles partner by name', async () => {
    ok([{ id: 'MM_2', mmId: 'MM-1111-2222', displayName: 'Ravi K.', initials: 'RK' }]);
    expect(await searchPartners('ravi')).toEqual([{ id: 'MM_2', name: 'Ravi K.', initials: 'RK', phoneMasked: 'MM-1111-2222' }]);
    expect(await searchPartners('r')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('still opens a tournament', async () => {
    ok(tournament);
    expect((await getTournament('trn_1'))!.id).toBe('trn_1');
  });
});
