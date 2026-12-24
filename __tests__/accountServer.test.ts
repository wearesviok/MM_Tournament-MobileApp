/// <reference types="jest" />
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deactivateAccount, deleteAccount, sendDeleteCode } from '@/services/account';
import { readRecord, writeRecord } from '@/services/records';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const calls: string[] = [];
let online = true;
let stored: unknown = null;
beforeEach(async () => {
  calls.length = 0;
  online = true;
  stored = null;
  await AsyncStorage.clear();
  globalThis.fetch = jest.fn(async (url: string, init: { method: string; body?: string }) => {
    if (!online) throw new Error('offline');
    const path = String(url).split('/v1')[1]!;
    calls.push(`${init.method} ${path}`);
    if (init.method === 'PUT') stored = JSON.parse(init.body!).value;
    const data = path === '/auth/otp/send' ? { requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 60 } : stored;
    return { status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ data }) };
  }) as never;
});

it('keeps a record on the server and reads it back on a new phone', async () => {
  await writeRecord('personal', 'k', { city: 'Kochi' });
  await AsyncStorage.clear();
  expect(await readRecord('personal', 'k')).toEqual({ city: 'Kochi' });
});

it('a change made offline is kept and sent later, not overwritten', async () => {
  stored = { city: 'Old' };
  online = false;
  await writeRecord('personal', 'k', { city: 'New' });
  expect(await readRecord('personal', 'k')).toEqual({ city: 'New' });
  online = true;
  expect(await readRecord('personal', 'k')).toEqual({ city: 'New' });
  expect(stored).toEqual({ city: 'New' });
});

it('deletes with a code and deactivates without one', async () => {
  expect(await sendDeleteCode('9876543210')).toBe('otp_1');
  await deleteAccount('otp_1', '123456');
  await deactivateAccount();
  expect(calls).toEqual(['POST /auth/otp/send', 'POST /me/delete', 'DELETE /me/data', 'POST /me/deactivate']);
});
