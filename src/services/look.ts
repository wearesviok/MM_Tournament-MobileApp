import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SessionUser } from './auth.model';
import { currentPhotoUri } from './photoFiles';

/**
 * The player's chosen photo or avatar. Kept on this phone, per player: mm-users has no avatar upload yet.
 * TODO(api): upload the photo and read it back from GET /me.
 */
type Look = Pick<SessionUser, 'photo' | 'avatar'>;
export const lookKey = (id: string) => `mm.look.v1:${id}`;

export async function loadLook(id: string): Promise<Look> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(lookKey(id))) ?? '{}') as Look;
    return { ...(v.photo && { photo: currentPhotoUri(v.photo) }), ...(v.avatar && { avatar: v.avatar }) };
  } catch {
    return {};
  }
}
export const saveLook = (u: SessionUser) => AsyncStorage.setItem(lookKey(u.id), JSON.stringify({ photo: u.photo, avatar: u.avatar })).catch(() => {});
