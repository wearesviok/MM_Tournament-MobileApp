/// <reference types="jest" />
import { findPlayers } from '@/services/challengePlayers';
import * as pc from '@/services/playerChallenges';
import { loadGrounds } from '@/services/teamChallenges';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const user = { id: 'MM_me', name: 'Asha Rao', verified: true, sports: [], skills: [], dob: { dd: '02', mm: '04', yyyy: '1995' } } as never;
/** The age check reads the player's own record before a challenge goes. */
const noRecord = () => reply(200, { data: null });
const draft: pc.PlayerDraft = { opponent: { id: 'MM_you', name: 'Dev Nair', initials: 'DN' }, sport: 'badminton', format: 'singles', date: day, time: '07:00', groundId: 'gnd_1', message: ' Game? ' };

beforeEach(async () => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
  reply(200, { data: [{ id: 'gnd_1', name: 'Court', kind: 'Court', area: 'Kaloor', rating: 4, free: true }] });
  await loadGrounds('badminton', day, '07:00');
});

describe('player challenges on the server', () => {
  it('sends a challenge to a real player', async () => {
    noRecord();
    reply(201, { data: { row: { id: 'chl_5', category: 'player', status: 'pending', opponent: { id: 'MM_you', name: 'Dev Nair' }, sport: 'badminton', date: day, time: '07:00', groundId: 'gnd_1', direction: 'sent', createdAt: 1 } } });
    const r = await pc.sendPlayerChallenge(user, draft);
    expect(r).toMatchObject({ ok: true, row: { id: 'chl_5' } });
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toMatch(/\/v1\/challenges$/);
    expect(JSON.parse(init.body)).toEqual({ sport: 'badminton', format: 'Singles', date: day, time: '07:00', groundId: 'gnd_1', note: 'Game?', opponent: { kind: 'player', id: 'MM_you' } });
  });

  it('says so when the ground has just been taken', async () => {
    noRecord();
    reply(409, { error: { code: 'GROUND_TAKEN', message: 'That slot was just booked.' } });
    expect(await pc.sendPlayerChallenge(user, { ...draft, opponent: { id: 'MM_z', name: 'Zed', initials: 'Z' } })).toMatchObject({ ok: false, message: 'That slot was just booked.' });
  });

  it('finds players by name on the server', async () => {
    reply(200, { data: [{ id: 'MM_you', mmId: 'MM-1111-2222', displayName: 'Dev Nair', initials: 'DN' }] });
    const r = await findPlayers({ sport: 'badminton', q: 'dev', page: 1, pageSize: 12 }, 'MM_me');
    expect(r.items.map((p) => p.id)).toContain('MM_you');
  });
});
