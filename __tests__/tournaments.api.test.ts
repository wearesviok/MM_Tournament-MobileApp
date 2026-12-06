jest.mock('@/api/client', () => ({
  usersApi: { get: jest.fn(), post: jest.fn() },
  tournamentApi: { get: jest.fn(), post: jest.fn() },
}));
jest.mock('@/services/auth', () => ({ fetchMe: jest.fn(async () => ({ id: 'me' })) }));

import { tournamentApi, usersApi } from '@/api/client';
import { ApiError } from '@/api/errors';
import { getTournament, registerTournament, searchPartners } from '@/services/tournaments.api';
import { SlotTakenError } from '@/services/tournaments.model';

const tGet = tournamentApi.get as jest.Mock;
const tPost = tournamentApi.post as jest.Mock;
const uGet = usersApi.get as jest.Mock;
const input = { tournamentId: 't1', mode: 'singles' as const };

beforeEach(() => jest.clearAllMocks());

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
});
