import type { SessionUser } from '@/services/auth.model';

/** Who is kept on this phone: enough to greet them and fill in their number. The login itself is in secure storage (savedTokenStore), never here. */
export type SavedLogin = Pick<SessionUser, 'id' | 'name' | 'photo' | 'avatar' | 'phone'>;

/**
 * The login kept on this phone after logging out. Saving replaces it. Logging out without saving forgets only the
 * same player's login, so another player who uses this phone keeps theirs.
 */
export function savedAfterLogout(saved: SavedLogin | null, user: SessionUser | null, save: boolean): SavedLogin | null {
  if (!user) return saved;
  if (save) return { id: user.id, name: user.name, photo: user.photo, avatar: user.avatar, phone: user.phone };
  return saved?.id === user.id ? null : saved;
}

export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** "+91 ••••• ••210": enough to recognise the number without showing it. Numbers outside India are stored with "+" and their code. */
export const maskedPhone = (phone?: string) => (phone && phone.length >= 8 ? `${phone.startsWith('+') ? '' : '+91 '}••••• ••${phone.slice(-3)}` : null);
