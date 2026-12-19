import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { authErrorMessage } from '@/services/authErrors';

describe('authErrorMessage', () => {
  it('has a short message for every login error', () => {
    const codes = [
      'INVALID_PHONE_NUMBER', 'INVALID_OTP', 'OTP_EXPIRED', 'OTP_RESEND_COOLDOWN', 'OTP_ATTEMPTS_EXCEEDED',
      'RATE_LIMIT_EXCEEDED', 'OTP_DELIVERY_FAILED', 'AUTH_PROVIDER_UNAVAILABLE', 'INVALID_REFRESH_TOKEN',
    ];
    const texts = codes.map((c) => authErrorMessage(new ApiError(400, c, 'server text')));
    expect(new Set(texts).size).toBe(codes.length);
    for (const t of texts) {
      expect(t).not.toBe('server text');
      expect(t.length).toBeLessThanOrEqual(60);
    }
  });

  it('falls back to the server message, and knows offline', () => {
    expect(authErrorMessage(new ApiError(422, 'VALIDATION_ERROR', 'Enter your full name.'))).toBe('Enter your full name.');
    expect(authErrorMessage(new OfflineError())).toMatch(/internet/);
    expect(authErrorMessage(new Error('x'))).toBe('Something went wrong. Try again.');
  });
});
