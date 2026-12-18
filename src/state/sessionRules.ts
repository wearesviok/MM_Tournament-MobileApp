import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';

/**
 * GET /me failed on launch: keep the player signed in (user unknown for now) when the failure says
 * nothing about the session — offline, server error (5xx) or rate limit (429). Any other ApiError
 * (401 after a failed refresh, 403, 404 …) means the session is gone.
 */
export function meFailureKeepsSession(e: unknown): boolean {
  if (e instanceof OfflineError) return true;
  return e instanceof ApiError && (e.status >= 500 || e.status === 429);
}
