/// <reference types="jest" />
import { data, groundById } from '@/data';
import { pageFor } from '@/services/tournaments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const ok = (d: unknown) => reply(200, { data: d });
const url = (i = 0) => String(fetchMock.mock.calls[i][0]);

const row = (over: object = {}) => ({
  id: 'trn_1', name: 'Cup', sport: 'football', organiser: { name: 'Asha', verified: false }, startDate: '2099-01-02', endDate: '2099-01-03', startTime: '07:00',
  reportMinutesBefore: 30, venue: { name: 'Turf', area: 'Kakkanad', lat: 10.01, lng: 76.35 }, format: 'Knockout', entryMode: 'team', squadMin: 5, squadMax: 7,
  fee: 500, feeUnit: 'team', slotsTotal: 8, slotsFilled: 3, prizePool: 9000, prizeSplit: [6000, 3000, 0], rules: ['Turf shoes'],
  registrationClosesAt: '2099-01-01T00:00:00Z', phase: 'live', ...over,
});
const match = { id: 'mat_1', tournamentId: 'trn_1', sport: 'football', status: 'scheduled', homeTeamId: 'ent_h', awayTeamId: 'ent_a', home: { id: 'ent_h', name: 'A', shortName: 'A', color: '#071B49' }, away: { id: 'ent_a', name: 'B', shortName: 'B', color: '#071B49' }, tournament: { id: 'trn_1', name: 'Cup', shortName: 'CUP' }, score: { kind: 'goals', home: 0, away: 0 }, statusText: '', result: null, groundId: '', venue: { name: 'Turf', area: 'Kakkanad' }, startTime: '2099-01-02T07:00:00Z', events: [], lastUpdated: '2099-01-02T07:00:00Z' };

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('tournament pages from the server', () => {
  it('reads one tournament for its hub', async () => {
    ok(row());
    const t = (await data.getTournament('trn_1'))!;
    expect(url()).toMatch(/\/v1\/tournaments\/trn_1$/);
    expect(t).toMatchObject({ id: 'trn_1', status: 'ongoing', format: 'knockout', organiser: 'Asha', area: 'Kakkanad', entryFee: 500, slotsFilled: 3, participation: 'team', prizes: ['Winner: ₹6,000', 'Runner-up: ₹3,000'], rules: ['Turf shoes'] });
    expect(groundById(t.groundId)?.name).toBe('Turf');
    reply(404, { error: { code: 'NOT_FOUND', message: 'no' } });
    expect(await data.getTournament('trn_x')).toBeNull();
  });

  it('lists a tournament’s matches', async () => {
    ok([match, { ...match, id: 'mat_2', sport: 'kabaddi' }]);
    expect((await data.listMatches({ tournamentId: 'trn_1' })).map((m) => m.id)).toEqual(['mat_1']);
    expect(url()).toMatch(/\/v1\/matches\?tournamentId=trn_1$/);
  });

  it('counts for Home come from the server, leaving out unknown ones', async () => {
    ok({ live: [], promos: [], upcomingTournaments: [], stats: { minEntryFee: null, openTournaments: 2, availableVenues: 4, playersNearby: 7, activeTeams: 3 } });
    expect(await data.getHomeStats('Kakkanad')).toEqual({ openTournaments: 2, availableVenues: 4, playersNearby: 7, activeTeams: 3 });
  });

  it('shows upcoming tournaments on Home', async () => {
    ok({ live: [], promos: [], stats: {}, upcomingTournaments: [row({ phase: 'registration_open' })] });
    expect((await data.getHomeFeed('Kakkanad')).upcomingTournaments.map((t) => [t.id, t.status])).toEqual([['trn_1', 'registration-open']]);
  });

  it('opens the hub once a tournament is being played, the join page before that', async () => {
    ok(row({ phase: 'live' }));
    expect(await pageFor('trn_1')).toBe('hub');
    ok(row({ phase: 'registration_open' }));
    expect(await pageFor('trn_1')).toBe('join');
    reply(404, { error: { code: 'NOT_FOUND', message: 'no' } });
    expect(await pageFor('trn_org')).toBe('organiser');
  });
});
