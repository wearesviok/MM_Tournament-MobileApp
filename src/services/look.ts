import AsyncStorage from '@react-native-async-storage/async-storage';
import { usersApi } from '@/api/client';
import type { SessionUser } from './auth.model';
import { currentPhotoUri } from './photoFiles';
import { uploadPart } from './uploadPart';

/**
 * The player's chosen photo or avatar, kept on this phone per player. A picked photo also goes to mm-users, so
 * other phones and players see it. Built-in avatars stay here.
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
const picked = (uri?: string) => !!uri && !/^https?:/.test(uri);

export async function saveLook(u: SessionUser) {
  const before = (await loadLook(u.id)).photo;
  await AsyncStorage.setItem(lookKey(u.id), JSON.stringify({ photo: u.photo, avatar: u.avatar })).catch(() => {});
  if (u.photo === before) return;
  try {
    if (picked(u.photo)) {
      const form = new FormData();
      form.append('photo', await uploadPart(u.photo!), 'avatar.jpg');
      await usersApi.put('/me/avatar', form);
    } else if (!u.photo && picked(before)) await usersApi.delete('/me/avatar');
  } catch {
    // The photo stays on this phone; picking it again sends it.
  }
}
