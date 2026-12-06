jest.mock('@/api/config', () => ({ USE_MOCKS: false }));
jest.mock('@/api/client', () => ({ tournamentApi: { get: jest.fn(), post: jest.fn() } }));

import { tournamentApi } from '@/api/client';
import { opponentOf } from '@/screens/challenges/logic';
import { acceptChallenge, listChallenges, myActive } from '@/services/challenges.api';
import type { Challenge, Side } from '@/services/challenges.model';

const side = (id: string): Side => ({ id, name: id, initials: 'XX', color: '#000', kind: 'team' });
const row = (id: string, status: string, over: Record<string, unknown> = {}) => ({
  id, title: 'T', sport: 'cricket', format: 'T10', level: 'advanced', status, date: '2026-12-10', time: '07:00',
  venue: { name: 'V', area: 'A', lat: 10, lng: 76 }, challenger: side('a'), opponent: side('b'), mine: false, ...over,
});
const get = tournamentApi.get as jest.Mock;
const post = tournamentApi.post as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('challenges in API mode', () => {
  it('rows from /me/challenges are mine; open ones are not', async () => {
    get.mockImplementation(async (path: string) => (path === '/challenges' ? [row('o1', 'open')] : [row('m1', 'pending')]));
    const all = await listChallenges();
    expect(all.find((c) => c.id === 'o1')?.mine).toBe(false);
    expect(all.find((c) => c.id === 'm1')?.mine).toBe(true);
    expect((await myActive()).every((c) => c.mine)).toBe(true);
  });

  it('a write that returns a hidden status resolves null instead of throwing', async () => {
    post.mockResolvedValueOnce(row('m1', 'cancelled'));
    await expect(acceptChallenge('m1')).resolves.toBeNull();
  });

  it('opponentOf ignores mock side ids: without mySide, the challenger is me only when mine', () => {
    const c = { ...row('x', 'upcoming', { challenger: side('team-strikers'), opponent: side('t2') }), level: 'advanced', status: 'upcoming' } as Challenge;
    expect(opponentOf(c)?.id).toBe('team-strikers'); // not mine → the challenger is the other side
    expect(opponentOf({ ...c, mine: true })?.id).toBe('t2');
    expect(opponentOf({ ...c, mine: true, mySide: 'opponent' })?.id).toBe('team-strikers');
  });
});
