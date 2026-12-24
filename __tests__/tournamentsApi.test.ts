import { organise } from '@/services/organise';
import { getTournament, isClosed, listTournaments, whoseTournament } from '@/services/tournaments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const HERE = { lat: 10.0159, lng: 76.3419 };
const soon = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const row = (id: string, over: object = {}) => ({
  id, name: id, sport: 'cricket', organiser: { name: 'Club', verified: true }, startDate: soon(5).slice(0, 10), endDate: soon(6).slice(0, 10), startTime: '07:00',
  reportMinutesBefore: 30, venue: { name: 'Maidaan Turf', area: 'Kakkanad', lat: 10.0125, lng: 76.3512 }, format: 'T10', entryMode: 'team', squadMin: 8, squadMax: 11, fee: 2500,
  feeUnit: 'team', slotsTotal: 16, slotsFilled: 1, prizePool: 50000, prizeSplit: [25000, 15000, 10000], level: 'Open', registrationClosesAt: soon(3), featured: true, rules: [],
  registeredPreview: [], distanceKm: null, ...over,
});
const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const page = (items: object[], hasMore = false) => reply(200, { data: { items, hasMore } });
const list = async () => (await listTournaments({ ...HERE, rangeKm: 25 })).items.map((t) => t.id);

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
  jest.restoreAllMocks();
});

describe('tournaments from the tournament server', () => {
  it('lists them with their distance', async () => {
    page([row('trn_a')]);
    const r = await listTournaments({ ...HERE, rangeKm: 25 });
    expect(r.items[0]).toMatchObject({ id: 'trn_a', fee: 2500 });
    expect(r.items[0]!.distanceKm).toBeGreaterThan(0.5);
    expect(fetchMock.mock.calls[0][0]).toMatch(/:8000\/v1\/tournaments\?/);
  });

  it('reads every page', async () => {
    page([row('trn_a')], true);
    page([row('trn_b')]);
    expect(await list()).toEqual(['trn_a', 'trn_b']);
  });

  it('leaves out sports the app does not show', async () => {
    page([row('trn_a', { sport: 'basketball' })]);
    expect(await list()).toEqual([]);
  });

  it('keeps one with no place on the map, without a pin', async () => {
    page([row('trn_a', { venue: { name: '', area: '', lat: null, lng: null } })]);
    const r = await listTournaments({ ...HERE, rangeKm: 25 });
    expect(r.items[0]!.venue).toMatchObject({ name: 'Venue to be announced', approx: true });
  });

  it('still lists them when the Organise server is off', async () => {
    jest.spyOn(organise, 'publishedTournaments').mockRejectedValue(new Error('off'));
    page([row('trn_a')]);
    expect(await list()).toEqual(['trn_a']);
  });

  it('does not wait for an Organise server that never answers', async () => {
    jest.spyOn(organise, 'publishedTournaments').mockReturnValue(new Promise(() => {}) as never);
    page([row('trn_a')]);
    expect(await list()).toEqual(['trn_a']);
  });

  it('fails, rather than looking empty, when the tournament server is off', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(list()).rejects.toThrow();
  });
});

describe('one tournament', () => {
  it('opens even when it is no longer in the list', async () => {
    reply(200, { data: row('trn_old') });
    expect(await getTournament('trn_old', HERE)).toMatchObject({ id: 'trn_old' });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/tournaments\/trn_old$/);
  });

  it('is an organiser tournament when the tournament server has no such one', async () => {
    reply(200, { data: row('trn_x1') });
    expect(await whoseTournament('trn_x1')).toBe('ours');
    reply(404, { error: { code: 'NOT_FOUND', message: 'x' } });
    expect(await whoseTournament('trn_x2')).toBe('organiser');
  });
});

describe('registration state from the server', () => {
  it('is closed once the organiser closes it, whatever the date says', async () => {
    for (const phase of ['registration_closed', 'live', 'completed', 'cancelled']) {
      reply(200, { data: row('trn_a', { phase }) });
      expect(isClosed((await getTournament('trn_a'))!)).toBe(true);
    }
    reply(200, { data: row('trn_a', { phase: 'registration_open' }) });
    expect(isClosed((await getTournament('trn_a'))!)).toBe(false);
  });
});
