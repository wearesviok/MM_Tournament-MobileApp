/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { toLiveCardModel } from '@/components/live/liveCardModel';
import { data, groundById, OfflineError } from '@/data';

// The app shows sample data on this branch; these tests keep the real backend service working.
jest.mock('@/data', () => {
  const { refCache } = jest.requireActual('@/data/refCache');
  return {
    ...jest.requireActual('@/data'),
    data: jest.requireActual('@/data/apiDataService').apiDataService,
    groundById: (id: string) => refCache.grounds.get(id),
    tournamentById: (id: string) => refCache.tournaments.get(id),
  };
});

const liveMatch = {
  id: 'mat_1', tournamentId: 'trn_1', sport: 'football', status: 'live', homeTeamId: 'ent_h', awayTeamId: 'ent_a',
  home: { id: 'ent_h', name: 'Vyttila FC', shortName: 'VYT', color: '#071B49' },
  away: { id: 'ent_a', name: 'Kochi Blue Waves FC', shortName: 'KBW', color: '#071B49' },
  tournament: { id: 'trn_1', name: 'Kakkanad Evening 5s', shortName: 'KE5' },
  score: { kind: 'goals', home: 1, away: 0 }, statusText: '1st half', result: null, groundId: '',
  venue: { name: 'InfoPark Arena Turf', area: 'Kakkanad', lat: 10.01, lng: 76.36 },
  startTime: '2026-12-06T19:54:38Z', stage: 'Final', events: [], lineups: { home: [], away: [] }, lastUpdated: '2026-12-06T20:14:40Z',
};
const promo = {
  id: 'prm_1', kind: 'offer', brand: 'Mera Maidaan', sponsored: false, title: '₹100 off', subtitle: 'This month', cta: 'Browse', photo: 'trophy',
  colors: { bg: '#111111', fg: '#FFFFFF', accent: '#F5B700', accentFg: '#071B49' },
  price: '', unit: '', was: '', badge: '', code: 'MAIDAAN100', fact: '', tournamentId: null,
};
const home = (over: object = {}) => ({ live: [liveMatch], promos: [promo], upcomingTournaments: [], stats: {}, ...over });

const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, text: async () => JSON.stringify(body) });

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('home feed from the tournament backend', () => {
  it('asks for the chosen area', async () => {
    reply(200, { data: home() });
    await data.getHomeFeed('Fort Kochi');
    expect(fetchMock.mock.calls[0][0]).toMatch(/:8000\/v1\/home\?area=Fort%20Kochi$/);
  });

  it('shows a live match card with its team, tournament and venue names', async () => {
    reply(200, { data: home() });
    const { live } = await data.getHomeFeed('Kakkanad');
    const card = toLiveCardModel(live[0]!);
    expect(card.teams.map((t) => [t.name, t.score])).toEqual([['Vyttila FC', '1'], ['Kochi Blue Waves FC', '0']]);
    expect(card.tournamentName).toBe('KE5');
    expect(card.venue).toBe('InfoPark Arena Turf');
    expect(card.situation).toBe('1st half');
    expect(groundById(live[0]!.groundId)?.area).toBe('Kakkanad');
  });

  it('leaves out matches of a sport the app does not show', async () => {
    reply(200, { data: home({ live: [{ ...liveMatch, sport: 'kabaddi' }] }) });
    expect((await data.getHomeFeed('Kakkanad')).live).toEqual([]);
  });

  it('drops the blank fields of an ad', async () => {
    reply(200, { data: home() });
    const p = (await data.getHomeFeed('Kakkanad')).promos![0]!;
    expect(p).toMatchObject({ id: 'prm_1', code: 'MAIDAAN100', colors: promo.colors });
    expect([p.price, p.badge, p.fact, p.tournamentId]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('uses the brand colours for an ad that has none', async () => {
    reply(200, { data: home({ promos: [{ ...promo, colors: {} }] }) });
    expect((await data.getHomeFeed('Kakkanad')).promos![0]!.colors).toEqual({ bg: '#071B49', fg: '#FFFFFF', accent: '#D7FF00', accentFg: '#071B49' });
  });

  it('reports being offline instead of an empty feed', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(data.getHomeFeed('Kakkanad')).rejects.toBeInstanceOf(OfflineError);
  });
});

describe('one match', () => {
  it('opens from its live card', async () => {
    reply(200, { data: liveMatch });
    expect(await data.getMatch('mat_1')).toMatchObject({ id: 'mat_1', sport: 'football', homeTeamId: 'ent_h' });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/matches\/mat_1$/);
  });

  it('is null when the backend has no such match', async () => {
    reply(404, { error: { code: 'not_found', message: 'No match' } });
    expect(await data.getMatch('nope')).toBeNull();
  });

  it('still fails on a server error', async () => {
    reply(500, { error: { code: 'server_error', message: 'x' } });
    await expect(data.getMatch('mat_1')).rejects.toThrow();
  });
});

it('an unknown team shows as TBD', () => expect(data.getTeam('who').name).toBe('TBD'));
