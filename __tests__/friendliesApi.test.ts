/// <reference types="jest" />
import * as c from '@/services/challenges';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const ok = (d: unknown) => fetchMock.mockResolvedValueOnce({ status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ data: d }) });
const url = () => String(fetchMock.mock.calls[0][0]);
const item = { id: 'chl_1', title: 'A vs B', status: 'open' };

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('friendly challenges on the server', () => {
  it.each([
    ['all I can see', () => c.listChallenges(), /\/v1\/challenges$/],
    ['my finished ones', () => c.myHistory(5), /\/me\/challenges\/recent\?limit=5$/],
    ['my active ones', () => c.myActive(), /\/me\/challenges\?status=upcoming(%2C|,)pending$/],
    ['teams nearby', () => c.teamDirectory({ lat: 10, lng: 76 }), /\/teams\/recommended\?lat=10&lng=76$/],
    ['grounds', () => c.listGrounds(), /\/grounds$/],
  ])('reads %s', async (_, read, path) => {
    ok([item]);
    expect(await read()).toEqual([item]);
    expect(url()).toMatch(path as RegExp);
  });

  it('shows nothing when signed out or offline', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(await c.myActive()).toEqual([]);
    expect(await c.getChallenge('chl_1')).toBeNull();
  });

  it('sends one', async () => {
    ok(item);
    await c.createChallenge({ sport: 'cricket', format: 'T20', level: 'intermediate', date: '2099-01-02', time: '07:00', venue: { name: 'Hub', area: 'Kaloor', lat: 10, lng: 76 }, asTeamId: 'tem_1', opponent: { id: 'tem_2', name: 'B', initials: 'B', color: '#000000', kind: 'team' } });
    expect(url()).toMatch(/\/challenges$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ sport: 'cricket', format: 'T20', level: 'intermediate', date: '2099-01-02', time: '07:00', venue: { name: 'Hub', area: 'Kaloor', lat: 10, lng: 76 }, asTeamId: 'tem_1', opponent: { kind: 'team', id: 'tem_2' } });
  });
});
