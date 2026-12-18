import { isApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';

/** A short user-facing message for a thrown auth/profile error. */
export function authErrorMessage(e: unknown): string {
  if (e instanceof OfflineError) return 'No internet. Check your connection and try again.';
  if (isApiError(e)) {
    const first = e.fields ? Object.values(e.fields)[0] : undefined;
    return e.message || first || 'Something went wrong. Try again.';
  }
  return 'Something went wrong. Try again.';
}
