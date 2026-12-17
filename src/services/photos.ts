import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { currentPhotoUri, deletePhotoFile } from '@/services/photoFiles';
import { filesOf, mimeFromUri, withoutPhoto, withPhoto, type SavedPhoto } from '@/account/photos';

/** The player's uploaded photos. The list and the pictures stay on this phone. */
export const photosKey = (id: string) => `mm.photos.v1:${id}`;

export async function loadPhotos(userId: string): Promise<SavedPhoto[]> {
  try {
    const v: unknown = JSON.parse((await AsyncStorage.getItem(photosKey(userId))) ?? '[]');
    return Array.isArray(v) ? v.filter((p): p is SavedPhoto => typeof p?.uri === 'string').map((p) => ({ ...p, uri: currentPhotoUri(p.uri), ...(p.from ? { from: { ...p.from, uri: currentPhotoUri(p.from.uri) } } : {}) })) : [];
  } catch {
    return [];
  }
}
/** Saves the list, and deletes our copies of the photos that left it. */
const store = async (userId: string, list: SavedPhoto[], before: SavedPhoto[]) => {
  await AsyncStorage.setItem(photosKey(userId), JSON.stringify(list));
  // Two photos can come from one upload: a file goes only when nothing needs it.
  const needed = new Set(list.flatMap(filesOf));
  for (const uri of new Set(before.flatMap(filesOf))) if (!needed.has(uri)) deletePhotoFile(uri);
  return list;
};
export async function rememberPhoto(userId: string, p: SavedPhoto) {
  const before = await loadPhotos(userId);
  return store(userId, withPhoto(before, p), before);
}
export async function forgetPhoto(userId: string, uri: string) {
  const before = await loadPhotos(userId);
  return store(userId, withoutPhoto(before, uri), before);
}
/** Account deleted: the photos go too. */
export const forgetAllPhotos = async (userId: string) => store(userId, [], await loadPhotos(userId));

async function describe(uri: string, mimeType?: string, size?: number): Promise<SavedPhoto> {
  const sizeBytes = size || (await fetch(uri).then((r) => r.blob()).then((b) => b.size).catch(() => 0));
  return { uri, mimeType: (mimeType ?? mimeFromUri(uri)).toLowerCase(), sizeBytes };
}

/** A photo chosen before the list existed. */
export const describePhoto = (uri: string) => describe(uri);

/** Opens the phone's gallery. `square`: with the phone's own square crop. Null when the player cancels. */
export async function pickPhoto(square = true): Promise<SavedPhoto | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], ...(square ? { allowsEditing: true, aspect: [1, 1] } : {}), quality: square ? 0.8 : 1 });
  const a = res.canceled ? null : res.assets[0];
  return a ? describe(a.uri, a.mimeType, a.fileSize) : null;
}

/** True when the player turned off gallery access and only phone settings can bring it back. */
export const galleryBlocked = async () => {
  const p = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
  return !!p && !p.granted && !p.canAskAgain;
};
