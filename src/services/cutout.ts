/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when used: Expo Go does not have these */
import { PixelRatio, Platform, type View } from 'react-native';
import type { ComponentRef } from 'react';
import type { Crop } from '@/account/crop';
import type { SavedPhoto } from '@/account/photos';

export type Cutout = { ok: true; uri: string } | { ok: false; why: 'old-phone' | 'failed' };

/** Apple's tool needs iOS 17. Android uses Google's ML Kit, which it fetches once the first time. */
export const canCutOut = () => (Platform.OS === 'ios' ? parseInt(String(Platform.Version), 10) >= 17 : Platform.OS === 'android');

/** Removes the background on the phone itself. The package's online option is never used. */
export async function cutOut(uri: string, trim = true): Promise<Cutout> {
  if (!canCutOut()) return { ok: false, why: 'old-phone' };
  try {
    const { removeBackground } = require('@six33/react-native-bg-removal') as typeof import('@six33/react-native-bg-removal');
    // Trimmed to the player, so they can stand right on the circle.
    const out = await removeBackground(uri, { trim });
    return out && out !== uri ? { ok: true, uri: out } : { ok: false, why: 'failed' };
  } catch {
    return { ok: false, why: 'failed' };
  }
}

const PX = 640;
/**
 * What the round crop shows, as a small square picture. A cut-out is a PNG, see-through where the background was.
 * (The picture and its position are only needed by the web version.)
 */
export async function smallPhoto(view: ComponentRef<typeof View>, _shown: { uri: string; w: number; h: number; box: number; crop: Crop }, seeThrough: boolean): Promise<SavedPhoto> {
  const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
  const side = PX / PixelRatio.get();
  const out = await captureRef(view, { format: seeThrough ? 'png' : 'jpg', quality: seeThrough ? 1 : 0.9, result: 'tmpfile', width: side, height: side });
  const uri = out.startsWith('file:') ? out : `file://${out}`;
  const { File } = require('expo-file-system') as typeof import('expo-file-system');
  return { uri, mimeType: seeThrough ? 'image/png' : 'image/jpeg', sizeBytes: new File(uri).size, ...(seeThrough ? { cut: true } : {}) };
}
/** A drawn avatar as a picture, so it can show everywhere a photo can. */
export const avatarPhoto = (view: ComponentRef<typeof View>, _svg: string) => smallPhoto(view, { uri: '', w: 1, h: 1, box: 1, crop: { zoom: 1, x: 0, y: 0 } }, true);
