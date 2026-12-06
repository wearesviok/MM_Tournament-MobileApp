jest.mock('@/api/client', () => ({
  usersApi: { get: jest.fn(), post: jest.fn() },
  tournamentApi: { get: jest.fn(), post: jest.fn() },
}));
jest.mock('@/services/auth', () => ({ fetchMe: jest.fn(async () => ({ id: 'me' })) }));

import { tournamentApi, usersApi } from '@/api/client';
import { ApiError } from '@/api/errors';
import { fetchMe } from '@/services/auth';
import { confirmPayment, getRegistration, getTournament, registerTournament, resetTournamentSession, searchPartners } from '@/services/tournaments.api';
import { RegistrationNotConfirmedError, SlotTakenError } from '@/services/tournaments.model';

const tGet = tournamentApi.get as jest.Mock;
const tPost = tournamentApi.post as jest.Mock;
const uGet = usersApi.get as jest.Mock;
const input = { tournamentId: 't1', mode: 'singles' as const };

beforeEach(() => {
  jest.clearAllMocks();
  resetTournamentSession();
});

describe('tournaments.api', () => {
  it.each(['SLOT_TAKEN', 'slot_taken'])('409 %s rejects with SlotTakenError', async (code) => {
    tPost.mockRejectedValueOnce(new ApiError(409, code, 'Full'));
    await expect(registerTournament(input)).rejects.toBeInstanceOf(SlotTakenError);
  });

  it('passes a waitlisted 201 through with the registration mapped', async () => {
    tPost.mockResolvedValueOnce({
      registrationId: 'r1',
      registration: { registrationId: 'r1', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: false, status: 'waitlisted' },
      paymentOrder: null,
    });
    const out = await registerTournament(input);
    expect(tPost).toHaveBeenCalledWith('/registrations', { tournamentId: 't1', mode: 'singles' });
    expect(out.registrationId).toBe('r1');
    expect(out.paymentOrder).toBeNull();
    expect(out.registration?.status).toBe('waitlisted');
  });

  it('searchPartners needs two characters', async () => {
    expect(await searchPartners('a')).toEqual([]);
    expect(uGet).not.toHaveBeenCalled();
  });

  it('searchPartners queries mm-users and hides the signed-in player', async () => {
    uGet.mockResolvedValueOnce([
      { id: 'me', displayName: 'Me', initials: 'ME', isMinor: false, verified: true, sports: [] },
      { id: 'u2', displayName: 'Anjali Nair', initials: 'AN', isMinor: false, verified: true, sports: [{ sport: 'badminton', level: 'intermediate' }] },
    ]);
    const out = await searchPartners('an');
    expect(uGet).toHaveBeenCalledWith('/users/search', { query: { q: 'an' } });
    expect(out.map((p) => p.id)).toEqual(['u2']);
    expect(out[0]).not.toHaveProperty('phoneMasked');
  });

  it('getTournament resolves null on a 404', async () => {
    tGet.mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'Not found'));
    await expect(getTournament('nope')).resolves.toBeNull();
  });

  it('resetTournamentSession forgets the cached own id and registrations', async () => {
    const me = fetchMe as jest.Mock;
    uGet.mockResolvedValue([]);
    await searchPartners('an');
    await searchPartners('an');
    expect(me).toHaveBeenCalledTimes(1);

    tPost.mockResolvedValueOnce({ registrationId: 'r9', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: true, status: 'confirmed' });
    await confirmPayment('r9', { testOutcome: 'success' });
    tGet.mockRejectedValueOnce(new Error('offline'));
    expect((await getRegistration('r9'))?.status).toBe('confirmed'); // cache only when the fetch fails

    resetTournamentSession();
    await searchPartners('an');
    expect(me).toHaveBeenCalledTimes(2);
    tGet.mockResolvedValueOnce([]);
    expect(await getRegistration('r9')).toBeNull();
    expect(tGet).toHaveBeenCalledWith('/me/registrations', { query: { status: 'upcoming' } });
  });

  it('getRegistration prefers the fresh list over the cache (promotion / cancellation)', async () => {
    tPost.mockResolvedValueOnce({
      registrationId: 'r5',
      registration: { registrationId: 'r5', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: false, status: 'waitlisted' },
      paymentOrder: null,
    });
    await registerTournament(input);
    tGet.mockResolvedValueOnce([]);
    expect(await getRegistration('r5')).toBeNull();
  });

  it('a 201 payment_pending registration is mapped but not cached as a ticket', async () => {
    const order = { orderId: 'o1', amount: 350, provider: 'test' };
    tPost.mockResolvedValueOnce({
      registrationId: 'r6',
      registration: { registrationId: 'r6', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 350, paid: false, status: 'payment_pending' },
      paymentOrder: order,
    });
    const out = await registerTournament(input);
    expect(out.registration?.status).toBe('payment-pending');
    expect(out.paymentOrder).toEqual(order);
    tGet.mockRejectedValueOnce(new Error('offline'));
    await expect(getRegistration('r6')).rejects.toThrow('offline');
  });

  it('confirm with an unmappable status throws RegistrationNotConfirmedError', async () => {
    tPost.mockResolvedValueOnce({ registrationId: 'r2', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: false, status: 'payment_pending' });
    await expect(confirmPayment('r2', { testOutcome: 'success' })).rejects.toBeInstanceOf(RegistrationNotConfirmedError);
  });
});
