import { AVATAR_PHOTO } from '@/config/squad';
import type { PhotoEdit } from './photoEdit';

/** One uploaded profile photo, newest first in the list. */
export type SavedPhoto = { uri: string; mimeType: string; sizeBytes: number; /** Background removed: the player stands out of the circle. */ cut?: boolean; /** With `cut`: the whole body, shown without cutting anything off. */ whole?: boolean; /** The untouched upload and how it was edited, to change it later. */ from?: { uri: string; mimeType: string; edit: PhotoEdit } };
/** Every file a saved photo needs. */
export const filesOf = (p: SavedPhoto) => (p.from ? [p.uri, p.from.uri] : [p.uri]);
export const MAX_PHOTOS = 12;

/** Puts a photo first, once, and keeps the newest few. */
export const withPhoto = (list: SavedPhoto[], p: SavedPhoto) => [p, ...list.filter((x) => x.uri !== p.uri)].slice(0, MAX_PHOTOS);
export const withoutPhoto = (list: SavedPhoto[], uri: string) => list.filter((x) => x.uri !== uri);

export const mimeFromUri = (uri: string) => {
  const m = /^data:(image\/[a-z+.-]+)[;,]/i.exec(uri);
  if (m) return m[1]!.toLowerCase();
  const ext = /\.([a-z0-9]+)(?:\?|$)/i.exec(uri)?.[1]?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'heic' ? 'image/heic' : 'image/jpeg';
};

/** The same limits as the backend: JPEG, PNG, WebP or HEIC, under 5 MB. */
export function photoProblem(p: SavedPhoto): 'type' | 'unreadable' | 'size' | null {
  if (!(AVATAR_PHOTO.mimeTypes as readonly string[]).includes(p.mimeType)) return 'type';
  if (!p.sizeBytes) return 'unreadable';
  return p.sizeBytes >= AVATAR_PHOTO.maxBytes ? 'size' : null;
}
