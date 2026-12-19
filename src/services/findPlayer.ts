import { usersApi } from '@/api/client';
import type { PublicUser } from '@/api/types';

/** The MM ID in `typed`, however it was typed ("mm 48271936", "4827-1936"), or null. */
export function parseMmId(typed: string): string | null {
  const m = /^(?:MM)?[\s-]*(\d{4})[\s-]*(\d{4})$/i.exec(typed.trim());
  return m ? `MM-${m[1]}-${m[2]}` : null;
}

/** The player with this MM ID, or null when nobody has it. */
export async function findPlayerByMmId(mmId: string): Promise<PublicUser | null> {
  const found = await usersApi.get<PublicUser[]>(`/users/search?q=${encodeURIComponent(mmId)}`);
  return found.find((u) => u.mmId === mmId) ?? null;
}
