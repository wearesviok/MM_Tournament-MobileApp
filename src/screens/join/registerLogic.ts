import { isApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { RegistrationNotConfirmedError, type EntryMode, type RegisterInput, type UpcomingEntry } from '@/services/tournaments.model';

/** Pure Register-screen rules, kept out of the component so they are tested. */

type Mode = RegisterInput['mode'];

/** What the backend accepts per entry mode (mm-tournaments-backend apps/sports/fees.py MODES). */
const MODES: Record<EntryMode, readonly Mode[]> = { team: ['team'], solo: ['solo'], both: ['singles', 'doubles'] };

/**
 * The mode to quote and register with: the picked one if the tournament takes it, else its first mode.
 * A singles/doubles tournament ("both") is never sent `solo`: one player is `singles`.
 */
export function quoteMode(entryMode: EntryMode, picked: Mode | null): Mode {
  const allowed = MODES[entryMode] ?? MODES.team;
  return picked && allowed.includes(picked) ? picked : allowed[0]!;
}

/** Server rule: TeamCreateSerializer.name min_length=3. */
export const TEAM_NAME_MIN = 3;
export const teamNameOk = (name: string) => name.trim().length >= TEAM_NAME_MIN;

export const GENERIC_ERROR = 'Something went wrong. Please try again.';

/**
 * A user-facing message for a failed join call. The server's envelope message wins (it is written for players);
 * a non-envelope error (`HTTP_<status>`) or anything else gets the generic text.
 */
export function joinErrorMessage(e: unknown, fallback = GENERIC_ERROR): string {
  if (e instanceof OfflineError) return 'No internet — try again';
  if (e instanceof RegistrationNotConfirmedError) return e.message;
  if (isApiError(e) && !/^HTTP_\d+$/.test(e.code)) {
    const field = e.fields ? Object.values(e.fields).find(Boolean) : undefined;
    return e.message || field || fallback;
  }
  return fallback;
}

/** True for the backend's 409 CONFLICT ("You're already registered…", "This team is already entered."). */
export const isAlreadyEntered = (e: unknown) => isApiError(e, 'CONFLICT') && e.status === 409;

/** My own (not a partner invite) live entry in this tournament. */
export function existingEntryFor(list: UpcomingEntry[] | null | undefined, tournamentId: string): UpcomingEntry | undefined {
  return list?.find((e) => e.tournamentId === tournamentId && !e.partnerInvite && e.status !== 'cancelled');
}

/** My own unpaid hold (or waitlist offer) in this tournament, to resume instead of registering again. */
export function pendingHoldFor(list: UpcomingEntry[] | null | undefined, tournamentId: string): UpcomingEntry | undefined {
  return list?.find((e) => e.tournamentId === tournamentId && !e.partnerInvite && e.status === 'payment-pending');
}
