import { isApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';

/** Login errors of mm-users, short enough for the toast. */
const BY_CODE: Record<string, string> = {
  INVALID_PHONE_NUMBER: 'Enter a valid mobile number.',
  INVALID_OTP: 'Wrong code. Please try again.',
  OTP_EXPIRED: 'That code expired. Tap Resend OTP for a new one.',
  OTP_RESEND_COOLDOWN: 'Please wait a little before asking for a new code.',
  OTP_ATTEMPTS_EXCEEDED: 'Too many wrong tries. Request a new code.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please try again in an hour.',
  OTP_DELIVERY_FAILED: "We couldn't send a code to this number.",
  AUTH_PROVIDER_UNAVAILABLE: 'Login has a problem right now. Try again in a minute.',
  INVALID_REFRESH_TOKEN: 'Please log in again.',
};

/** A short user-facing message for a thrown auth/profile error. */
export function authErrorMessage(e: unknown): string {
  if (e instanceof OfflineError) return 'No internet. Check your connection and try again.';
  if (isApiError(e)) {
    const known = BY_CODE[e.code];
    if (known) return known;
    const first = e.fields ? Object.values(e.fields)[0] : undefined;
    return e.message || first || 'Something went wrong. Try again.';
  }
  return 'Something went wrong. Try again.';
}
