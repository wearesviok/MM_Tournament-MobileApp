jest.mock('@/api/client', () => ({ tournamentApi: { get: jest.fn() }, usersApi: { get: jest.fn() } }));
jest.mock('@/api/tokens', () => ({ tokenStore: { peekAccess: jest.fn(() => 'tok') } }));

import { tournamentApi, usersApi } from '@/api/client';
import { apiDataService } from '@/data/apiDataService';
import { homeSections } from '@/data/homeSections';
import { mockDataService } from '@/data/mockDataService';

describe('Home section flags', () => {
  it('API mode hides clubs, highlights, grounds and near-you', () => {
    expect(homeSections(apiDataService.features)).toEqual({ clubs: false, highlights: false, grounds: false, nearYou: false });
  });

  it('mock mode shows everything', () => {
    expect(homeSections(mockDataService.features)).toEqual({ clubs: true, highlights: true, grounds: true, nearYou: true });
  });
});

describe('apiDataService.getHomeStats', () => {
  it('reads the unread count from the tournament backend', async () => {
    const get = tournamentApi.get as jest.Mock;
    get.mockImplementation(async (path: string) =>
      path === '/home' ? { live: [], upcomingTournaments: [], stats: { minEntryFee: 200 } } : { items: [], unreadCount: 3 },
    );
    const s = await apiDataService.getHomeStats('Kakkanad');
    expect(s).toEqual({ minEntryFee: 200, unreadNotifications: 3 });
    expect(get).toHaveBeenCalledWith('/me/notifications', { query: { limit: 1 } });
    expect(usersApi.get).not.toHaveBeenCalled();
  });
});
