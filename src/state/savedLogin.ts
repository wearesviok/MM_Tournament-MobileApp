import type { MockUser } from './session';

/**
 * The login kept on this phone after logging out. Saving replaces it. Logging out without saving forgets only the
 * same player's login, so another player who uses this phone keeps theirs.
 */
export function savedAfterLogout(saved: MockUser | null, user: MockUser | null, save: boolean): MockUser | null {
  if (!user) return saved;
  if (save) return user;
  return saved?.id === user.id ? null : saved;
}

export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** "+91 ••••• ••210": enough to recognise the number without showing it. */
export const maskedPhone = (phone?: string) => (phone && phone.length >= 10 ? `+91 ••••• ••${phone.slice(-3)}` : null);
