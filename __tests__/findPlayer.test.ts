jest.mock('@/api/client', () => ({ usersApi: { get: jest.fn() } }));

import { usersApi } from '@/api/client';
import { findPlayerByMmId, parseMmId } from '@/services/findPlayer';

const get = usersApi.get as jest.Mock;

test('reads an MM ID however it was typed', () => {
  for (const typed of ['MM-4827-1936', 'mm-4827-1936', ' MM 4827 1936 ', 'MM48271936', '48271936']) expect(parseMmId(typed)).toBe('MM-4827-1936');
  for (const typed of ['', 'MM-4827-193', 'MM-4827-19367', 'MM_k3j9x0a1b2c3d4e5', 'Arun']) expect(parseMmId(typed)).toBeNull();
});

test('finds the account behind an MM ID, and only an exact match', async () => {
  const arun = { id: 'MM_k3j9x0a1b2c3d4e5', mmId: 'MM-4827-1936', displayName: 'Arun Thomas' };
  get.mockResolvedValueOnce([arun]);
  expect(await findPlayerByMmId('MM-4827-1936')).toBe(arun);
  expect(get).toHaveBeenCalledWith('/users/search?q=MM-4827-1936');
  get.mockResolvedValueOnce([]);
  expect(await findPlayerByMmId('MM-0000-0000')).toBeNull();
});
