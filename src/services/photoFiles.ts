/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when used, so a build made before the package still opens */
import type { SavedPhoto } from '@/account/photos';

/** Profile photos live in the app's own folder: the phone never clears it, and nothing here leaves the phone. */
const FOLDER = 'profile-photos';
const fs = () => require('expo-file-system') as typeof import('expo-file-system');
const nameOf = (uri: string) => (uri.includes(`/${FOLDER}/`) ? uri.slice(uri.lastIndexOf('/') + 1) : null);

/** Copies a picked photo into the app's folder. Already there: unchanged. */
export async function keepPhotoFile(p: SavedPhoto): Promise<SavedPhoto> {
  if (nameOf(p.uri) || !p.uri.startsWith('file:')) return p;
  const { Directory, File, Paths } = fs();
  const dir = new Directory(Paths.document, FOLDER);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = p.mimeType === 'image/png' ? 'png' : p.mimeType === 'image/webp' ? 'webp' : /hei[cf]$/.test(p.mimeType) ? 'heic' : 'jpg';
  const to = new File(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`);
  await new File(p.uri).copy(to);
  return { ...p, uri: to.uri };
}

/** iOS can move the app's folder when the app updates, so the address is worked out again each time it is read. */
export function currentPhotoUri(uri: string): string {
  const name = nameOf(uri);
  if (!name) return uri;
  try {
    const { File, Paths } = fs();
    return new File(Paths.document, FOLDER, name).uri;
  } catch {
    return uri;
  }
}

/** Deletes one of our own copies (never anything in the player's gallery). */
export function deletePhotoFile(uri: string): void {
  if (!nameOf(uri)) return;
  try {
    const file = new (fs().File)(currentPhotoUri(uri));
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}
