import type { AvatarId } from '@/account/avatars';
import { isMinor } from '@/account/details';
import type { SavedPhoto } from '@/account/photos';
import { deletePhotoFile, keepPhotoFile } from '@/services/photoFiles';
import { forgetPhoto, rememberPhoto } from '@/services/photos';
import { bindSquadSession, squadIdentity, squads } from '@/services/squads';
import type { SessionUser } from '@/services/auth.model';
import { useSession } from '@/state/session';

/** What the player shows as: their photo, a drawn avatar, initials on a colour, or nothing chosen yet. */
export type Look = { kind: 'photo'; photo: SavedPhoto } | { kind: 'art'; id: AvatarId; photo: SavedPhoto } | { kind: 'initials'; color: string } | { kind: 'default' };

/** The edited photo and the upload it came from, both in the app's folder. */
const keepAll = async (p: SavedPhoto): Promise<SavedPhoto> => {
  const kept = await keepPhotoFile(p);
  if (!p.from) return kept;
  const from = await keepPhotoFile({ uri: p.from.uri, mimeType: p.from.mimeType, sizeBytes: 0 });
  return { ...kept, from: { ...p.from, uri: from.uri } };
};

/**
 * One look for the whole app: My Account, the bottom bar and squad cards. Under 18 a photo stays on the player's own
 * pages: it is not put on squad cards (drawn avatars and initials are).
 */
export function useMyPhoto() {
  const { completeProfile } = useSession();
  /** Only the app's own copy (the squad card was saved already). */
  const keep = async (user: SessionUser, look: Look) => {
    if (look.kind === 'photo') await rememberPhoto(user.id, look.photo);
    const photo = look.kind === 'photo' || look.kind === 'art' ? look.photo.uri : undefined;
    const avatar: SessionUser['avatar'] = look.kind === 'art' ? { kind: 'art', id: look.id } : look.kind === 'initials' ? { kind: 'initials', color: look.color } : look.kind === 'photo' && look.photo.cut ? { kind: 'cutout', ...(look.photo.whole ? { whole: true } : {}) } : undefined;
    const next = { ...user, photo, avatar };
    bindSquadSession(squadIdentity(next));
    completeProfile(next);
    // A drawn avatar is made again whenever it is chosen, so its old picture can go.
    if (user.avatar?.kind === 'art' && user.photo && user.photo !== photo) deletePhotoFile(user.photo);
  };
  /** `instead`: an earlier photo that this one replaces (it was edited again). */
  const choose = async (user: SessionUser, picked: Look, instead?: string) => {
    const look = picked.kind === 'photo' || picked.kind === 'art' ? { ...picked, photo: await keepAll(picked.photo) } : picked;
    bindSquadSession(squadIdentity(user));
    const hide = look.kind === 'photo' && isMinor(user.dob ?? null, new Date());
    const photo = (look.kind === 'photo' && !hide) || look.kind === 'art' ? look.photo : null;
    await squads.updateMyAvatar({ iconId: null, photo, ...(look.kind === 'initials' ? { nameColor: look.color } : {}) });
    await keep(user, look);
    if (instead) await forgetPhoto(user.id, instead);
  };
  return { choose, keep };
}
