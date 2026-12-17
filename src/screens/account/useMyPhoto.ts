import type { AvatarId } from '@/account/avatars';
import { isMinor } from '@/account/details';
import type { SavedPhoto } from '@/account/photos';
import { deletePhotoFile, keepPhotoFile } from '@/services/photoFiles';
import { rememberPhoto } from '@/services/photos';
import { bindSquadSession, squadIdentity, squads } from '@/services/squads';
import { useSession, type MockUser } from '@/state/session';

/** What the player shows as: their photo, a drawn avatar, initials on a colour, or nothing chosen yet. */
export type Look = { kind: 'photo'; photo: SavedPhoto } | { kind: 'art'; id: AvatarId; photo: SavedPhoto } | { kind: 'initials'; color: string } | { kind: 'default' };

/**
 * One look for the whole app: My Account, the bottom bar and squad cards. Under 18 a photo stays on the player's own
 * pages: it is not put on squad cards (drawn avatars and initials are).
 */
export function useMyPhoto() {
  const { completeProfile } = useSession();
  /** Only the app's own copy (the squad card was saved already). */
  const keep = async (user: MockUser, look: Look) => {
    if (look.kind === 'photo') await rememberPhoto(user.id, look.photo);
    const photo = look.kind === 'photo' || look.kind === 'art' ? look.photo.uri : undefined;
    const avatar: MockUser['avatar'] = look.kind === 'art' ? { kind: 'art', id: look.id } : look.kind === 'initials' ? { kind: 'initials', color: look.color } : look.kind === 'photo' && look.photo.cut ? { kind: 'cutout' } : undefined;
    const next = { ...user, photo, avatar };
    bindSquadSession(squadIdentity(next));
    completeProfile(next);
    // A drawn avatar is made again whenever it is chosen, so its old picture can go.
    if (user.avatar?.kind === 'art' && user.photo && user.photo !== photo) deletePhotoFile(user.photo);
  };
  const choose = async (user: MockUser, picked: Look) => {
    const look = picked.kind === 'photo' || picked.kind === 'art' ? { ...picked, photo: await keepPhotoFile(picked.photo) } : picked;
    bindSquadSession(squadIdentity(user));
    const hide = look.kind === 'photo' && isMinor(user.dob ?? null, new Date());
    const photo = (look.kind === 'photo' && !hide) || look.kind === 'art' ? look.photo : null;
    await squads.updateMyAvatar({ iconId: null, photo, ...(look.kind === 'initials' ? { nameColor: look.color } : {}) });
    await keep(user, look);
  };
  return { choose, keep };
}
