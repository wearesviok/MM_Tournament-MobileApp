/// <reference types="jest" />
import { badgeOf, refreshBadge, saveBadge } from '@/services/badges';
import { listServerNotifications, markServerRead } from '@/services/serverNotifications';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const reply = (status: number, body?: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const ok = (d: unknown) => reply(200, { data: d });
const asked = (i = 0) => ({ url: String(fetchMock.mock.calls[i][0]), method: fetchMock.mock.calls[i][1].method, body: fetchMock.mock.calls[i][1].body });

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('notifications from the tournament server', () => {
  it('reads them in the app’s shape', async () => {
    ok({ items: [{ id: 'ntf_1', type: 'registration_confirmed', title: 'You’re in', body: 'b', data: { tournamentId: 'trn_1' }, isRead: false, createdAt: '2026-12-24T10:00:00Z' }], nextCursor: null, unreadCount: 1 });
    expect(await listServerNotifications()).toEqual([{ id: 'ntf_1', userId: '', at: '2026-12-24T10:00:00Z', title: 'You’re in', body: 'b', link: '/tournament/trn_1', read: false }]);
    expect(asked().url).toMatch(/\/v1\/me\/notifications\?limit=50$/);
  });

  it('marks only its own as read', async () => {
    reply(204);
    await markServerRead(['ntf_1', 'ntf-c-9']);
    expect(JSON.parse(asked().body)).toEqual({ ids: ['ntf_1'] });
    await markServerRead(['ntf-c-9']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    reply(204);
    await markServerRead();
    expect(JSON.parse(asked(1).body)).toEqual({});
  });
});

describe('badges kept on the server', () => {
  it('sends a team’s badge and keeps it', async () => {
    ok({ color: '#C8323B' });
    await saveBadge('tem_1', { color: '#C8323B' });
    expect(asked()).toMatchObject({ method: 'PUT', url: expect.stringMatching(/\/v1\/teams\/tem_1\/badge$/) });
    expect(badgeOf('tem_1')).toEqual({ color: '#C8323B' });
  });

  it('keeps the old badge when the server refuses', async () => {
    reply(403, { error: { code: 'FORBIDDEN', message: 'Only the captain' } });
    await expect(saveBadge('tem_2', { color: '#1E56C8' })).rejects.toThrow('Only the captain');
    expect(badgeOf('tem_2')).toEqual({});
  });

  it('reads a player’s badge once, with the full logo address', async () => {
    ok({ logo: '/v1/badge-images/abc', fit: 'cover' });
    await refreshBadge('MM_1');
    await refreshBadge('MM_1');
    expect(badgeOf('MM_1')).toEqual({ logo: expect.stringMatching(/:8000\/v1\/badge-images\/abc$/), fit: 'cover' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(asked().url).toMatch(/\/v1\/players\/MM_1\/badge$/);
  });

  it('keeps other badges on the phone only', async () => {
    await saveBadge('sq-local', { color: '#1E56C8' });
    await refreshBadge('sq-local');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
