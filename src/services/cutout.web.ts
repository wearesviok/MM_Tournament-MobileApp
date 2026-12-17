import { cropSize, type Crop } from '@/account/crop';
import type { SavedPhoto } from '@/account/photos';
import type { Cutout } from './cutout';

/** The web is only a preview of the app: backgrounds are removed on the phone. */
export const canCutOut = () => false;
export const cutOut = async (_uri: string): Promise<Cutout> => ({ ok: false, why: 'failed' });

const PX = 640;
export async function smallPhoto(_view: unknown, { uri, w, h, box, crop }: { uri: string; w: number; h: number; box: number; crop: Crop }, seeThrough: boolean): Promise<SavedPhoto> {
  const img = new window.Image();
  img.src = uri;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const k = PX / box;
  const s = cropSize(crop, w, h, box);
  canvas.getContext('2d')!.drawImage(img, ((box - s.width) / 2 + crop.x) * k, ((box - s.height) / 2 + crop.y) * k, s.width * k, s.height * k);
  const mimeType = seeThrough ? 'image/png' : 'image/jpeg';
  const out = canvas.toDataURL(mimeType, 0.85);
  return { uri: out, mimeType, sizeBytes: Math.round(out.length * 0.75), ...(seeThrough ? { cut: true } : {}) };
}
export const avatarPhoto = async (_view: unknown, svg: string): Promise<SavedPhoto> => ({ uri: `data:image/svg+xml,${encodeURIComponent(svg)}`, mimeType: '', sizeBytes: svg.length });
