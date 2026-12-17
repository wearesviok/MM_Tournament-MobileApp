import type { SavedPhoto } from '@/account/photos';

/** The web is only a preview of the app: there is no photo folder, so a smaller copy is kept as text. */
export async function keepPhotoFile(p: SavedPhoto): Promise<SavedPhoto> {
  if (!p.uri.startsWith('blob:')) return p;
  const img = new window.Image();
  img.src = p.uri;
  await img.decode();
  const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
  const el = document.createElement('canvas');
  el.width = Math.round(img.naturalWidth * k);
  el.height = Math.round(img.naturalHeight * k);
  el.getContext('2d')!.drawImage(img, 0, 0, el.width, el.height);
  return { ...p, uri: el.toDataURL(p.mimeType === 'image/png' ? 'image/png' : 'image/jpeg', 0.85) };
}
export const currentPhotoUri = (uri: string) => uri;
export const deletePhotoFile = (_uri: string) => {};
