/// <reference types="jest" />
import { devHostFrom, resolveApiConfig } from '@/api/config';
import { ApiError, isApiError } from '@/api/errors';

describe('devHostFrom', () => {
  it('takes the LAN host from hostUri', () => expect(devHostFrom('192.168.1.20:8081')).toBe('192.168.1.20'));
  it('falls back to localhost', () => {
    expect(devHostFrom(undefined)).toBe('localhost');
    expect(devHostFrom('')).toBe('localhost');
  });
  it('keeps localhost on web', () => expect(devHostFrom('localhost:8081')).toBe('localhost'));
  it('ignores tunnel hosts', () => expect(devHostFrom('abc-anonymous-8081.exp.direct')).toBe('localhost'));
});

describe('resolveApiConfig', () => {
  it('defaults to dev host ports 8001 / 8000 and API mode', () =>
    expect(resolveApiConfig({ hostUri: '10.0.0.5:8081' })).toEqual({
      usersBaseUrl: 'http://10.0.0.5:8001/v1', apiBaseUrl: 'http://10.0.0.5:8000/v1', useMocks: false,
    }));
  it('env wins and loses its trailing slash', () =>
    expect(resolveApiConfig({ usersUrl: 'https://u.example/v1/', apiUrl: 'https://t.example/v1', hostUri: '10.0.0.5:8081' }))
      .toMatchObject({ usersBaseUrl: 'https://u.example/v1', apiBaseUrl: 'https://t.example/v1' }));
  it('mock mode only for "1"', () => {
    expect(resolveApiConfig({ useMocks: '1' }).useMocks).toBe(true);
    expect(resolveApiConfig({ useMocks: 'true' }).useMocks).toBe(false);
  });
});

it('isApiError compares codes case-insensitively', () => {
  const e = new ApiError(409, 'slot_taken', 'Full');
  expect(isApiError(e, 'SLOT_TAKEN')).toBe(true);
  expect(isApiError(new Error('x'))).toBe(false);
});
