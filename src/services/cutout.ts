/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when used: Expo Go does not have these */
import { PixelRatio, Platform, type View } from 'react-native';
import type { ComponentRef } from 'react';
import type { Backdrop, Place } from '@/account/photoEdit';
import type { SavedPhoto } from '@/account/photos';

/** `sample`: the browser's stand-in, not a real cut-out. `no-tool`: this build was made without the AI tool (Expo Go). */
export type Cutout = { ok: true; uri: string; sample?: boolean } | { ok: false; why: 'old-phone' | 'no-tool' | 'failed' };

/** Apple's tool needs iOS 17. Android uses Google's ML Kit, which it fetches once the first time. */
export const canCutOut = () => (Platform.OS === 'ios' ? parseInt(String(Platform.Version), 10) >= 17 : Platform.OS === 'android');

const SLOW = 60_000;
let running: Promise<unknown> = Promise.resolve();

/**
 * Removes the background with the phone's own AI (Apple Vision or Google ML Kit). The photo never leaves the phone: the
 * package's online option is never used. It can't be stopped once started, so a new try waits for the last one.
 */
export async function cutOut(uri: string, trim = true): Promise<Cutout> {
  if (!canCutOut()) return { ok: false, why: 'old-phone' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => no(new Error('slow')), SLOW);
  });
  try {
    const { removeBackground } = require('@six33/react-native-bg-removal') as typeof import('@six33/react-native-bg-removal');
    const job = running.then(() => removeBackground(uri, { trim }));
    running = job.catch(() => {});
    const out = await Promise.race([job, late]);
    return out && out !== uri ? { ok: true, uri: out } : { ok: false, why: 'failed' };
  } catch (e) {
    return { ok: false, why: /linked|TurboModule/i.test(e instanceof Error ? e.message : '') ? 'no-tool' : 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

/** Sharp on every phone: the hero circle is about 250 pt wide. */
const PX = 960;
export type Shown = { uri: string; w: number; h: number; place: Place; back: Backdrop };
/**
 * The photo square as a picture. With no background it is a PNG, see-through around the player.
 * (`shown` is only needed by the web version.)
 */
export async function squarePhoto(view: ComponentRef<typeof View>, shown: Shown): Promise<SavedPhoto> {
  const clear = shown.back === 'clear';
  const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
  const side = PX / PixelRatio.get();
  const out = await captureRef(view, { format: clear ? 'png' : 'jpg', quality: clear ? 1 : 0.92, result: 'tmpfile', width: side, height: side });
  const uri = out.startsWith('file:') ? out : `file://${out}`;
  const { File } = require('expo-file-system') as typeof import('expo-file-system');
  return { uri, mimeType: clear ? 'image/png' : 'image/jpeg', sizeBytes: new File(uri).size, ...(clear ? { cut: true } : {}) };
}
/** A drawn avatar as a picture, so it can show everywhere a photo can. */
export const avatarPhoto = (view: ComponentRef<typeof View>, _svg: string) => squarePhoto(view, { uri: '', w: 1, h: 1, place: { zoom: 1, x: 0, y: 0, turn: 0 }, back: 'clear' });
