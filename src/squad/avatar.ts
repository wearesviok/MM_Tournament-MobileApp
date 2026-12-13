import { avatarIcon, defaultNameColor, initialsColorOn, isNameColor } from '@/config/squad';
import type { UserAvatar } from './types';

/** What a badge circle shows. Pure, so the order is testable without rendering. */
export type BadgeFace =
  | { kind: 'photo'; uri: string; fallback: { bg: string; fg: string } }
  | { kind: 'icon'; iconId: string; fallback: { bg: string; fg: string } }
  | { kind: 'initials'; bg: string; fg: string };

/**
 * Photo → icon → initials on the name colour. `photoFailed` drops a photo that couldn't load, so the badge falls back
 * to the icon or the colour. A missing or unknown colour uses the stable default from the id.
 */
export function badgeFace(avatar: Partial<UserAvatar> | null | undefined, id: string, photoFailed = false): BadgeFace {
  const bg = avatar?.nameColor && isNameColor(avatar.nameColor) ? avatar.nameColor : defaultNameColor(id);
  const fallback = { bg, fg: initialsColorOn(bg) };
  if (avatar?.photoUrl && !photoFailed) return { kind: 'photo', uri: avatar.photoUrl, fallback };
  if (avatar?.iconId && avatarIcon(avatar.iconId)) return { kind: 'icon', iconId: avatar.iconId, fallback };
  return { kind: 'initials', ...fallback };
}

/** Initials from a name: first letters of up to the first two words ("Vishnu S." → "VS"). */
export const personInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
