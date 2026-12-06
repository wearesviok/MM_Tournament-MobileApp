import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { meFailureKeepsSession } from '@/state/sessionRules';

describe('meFailureKeepsSession', () => {
  it('keeps the session when offline, on a 5xx or a 429', () => {
    expect(meFailureKeepsSession(new OfflineError())).toBe(true);
    expect(meFailureKeepsSession(new ApiError(503, 'UNAVAILABLE', 'down'))).toBe(true);
    expect(meFailureKeepsSession(new ApiError(500, 'INTERNAL', 'oops'))).toBe(true);
    expect(meFailureKeepsSession(new ApiError(429, 'RATE_LIMITED', 'slow down'))).toBe(true);
  });

  it('drops to guest on other API errors', () => {
    expect(meFailureKeepsSession(new ApiError(401, 'UNAUTHORIZED', 'no'))).toBe(false);
    expect(meFailureKeepsSession(new ApiError(404, 'NOT_FOUND', 'gone'))).toBe(false);
  });
});
