/// <reference types="jest" />
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveLook } from '@/services/look';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/services/uploadPart', () => ({ uploadPart: async () => 'PART' }));

const calls: string[] = [];
beforeEach(async () => {
  calls.length = 0;
  await AsyncStorage.clear();
  globalThis.FormData = class { append() {} } as never;
  globalThis.fetch = jest.fn(async (url: string, init: { method: string }) => {
    calls.push(`${init.method} ${String(url).split('/v1')[1]}`);
    return { status: 200, headers: { get: () => null }, text: async () => '{"data":{}}' };
  }) as never;
});

const u = (photo?: string) => ({ id: 'MM_me', photo }) as never;

it('uploads a newly picked photo once, and removes it on the server when taken off', async () => {
  await saveLook(u('file:///a.jpg'));
  await saveLook(u('file:///a.jpg'));
  await saveLook(u(undefined));
  expect(calls).toEqual(['PUT /me/avatar', 'DELETE /me/avatar']);
});

it('does not upload a photo that came from the server', async () => {
  await saveLook(u('http://localhost:8001/media/avatars/a.jpg'));
  expect(calls).toEqual([]);
});
