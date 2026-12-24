/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

process.env.EXPO_PUBLIC_SQUAD_API_URL = 'http://squad.test';
const { tokenStore } = require('@/api/tokens') as typeof import('@/api/tokens');
const { bindSquadSession, squads } = require('@/services/squads') as typeof import('@/services/squads');

const sent: string[] = [];
let expired = false;
beforeEach(async () => {
  sent.length = 0;
  await tokenStore.save({ accessToken: 'old', refreshToken: 'r1' });
  globalThis.fetch = jest.fn(async (url: string, init: { headers: Record<string, string> }) => {
    const u = String(url);
    const reply = (status: number, body: unknown) => ({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
    if (u.includes('/auth/token/refresh')) return reply(200, { data: { tokens: { accessToken: 'new', refreshToken: 'r2' } } });
    sent.push(`${u.replace('http://squad.test', '')} ${init.headers.Authorization}`);
    if (expired && init.headers.Authorization === 'Bearer old') return reply(401, { error: { code: 'UNAUTHORIZED', message: 'Log in again.' } });
    return reply(200, { data: [] });
  }) as never;
});

it('sends the signed-in player’s token, and renews it when it has run out', async () => {
  bindSquadSession({ id: 'MM_me', name: 'Asha', minor: false, sports: [] } as never);
  await squads.listFriends();
  expect(sent.at(-1)).toBe('/friends Bearer old');
  expired = true;
  await squads.listFriends();
  expect(sent.at(-1)).toBe('/friends Bearer new');
});
