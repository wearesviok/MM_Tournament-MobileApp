/// <reference types="jest" />
import { loadAccountData } from '@/services/account';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/services/squads', () => ({ ...jest.requireActual('@/services/squads'), squadsIsRemote: true, bindSquadSession: () => {}, squads: { myResults: async () => [] } }));

const result = { id: 'chl_1', externalId: 'chl_1', sport: 'cricket', playedAt: '2026-12-01T07:00:00+05:30', status: 'verified', source: 'challenge', squadName: null, tournamentName: null, venue: 'Court', opponent: 'Dev', outcome: 'won', score: '2-1', playerOfMatch: false };
const done = { registrationId: 'reg_1', tournament: { id: 'trn_1', name: 'Cup', sport: 'cricket', endDate: '2026-11-01' }, result: { place: 1, label: 'WINNER', summary: 'Won the final' } };
const user = { id: 'MM_me', mmId: 'MM-1', name: 'Asha', verified: true, sports: [] } as never;

it('counts matches from the server and attaches certificates to finished tournaments', async () => {
  globalThis.fetch = jest.fn(async (url: string) => {
    const path = String(url);
    const data = path.includes('/me/results') ? [result] : path.includes('/me/certificates') ? [{ tournamentId: 'trn_1', kind: 'winner', url: 'https://x/c.pdf' }] : path.includes('completed') ? { items: [done] } : [];
    return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ data }) };
  }) as never;
  const d = await loadAccountData(user);
  expect(d.record.matches.map((m) => m.id)).toEqual(['chl_1']);
  expect(d.entries.find((e) => e.id === 'reg_1')?.certificate).toEqual({ kind: 'winner', url: 'https://x/c.pdf' });
});
