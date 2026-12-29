/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when used, see below */
import { PixelRatio, Platform, type View } from 'react-native';
import type { ComponentRef } from 'react';

/**
 * Makes the report (or invite) picture on the phone, then shares or saves it. The packages load only when used, so an app build made
 * before they were added still opens and just says it couldn't.
 */
export const PICTURE = { width: 1080, height: 1350 } as const;
export type ShareResult = 'done' | 'unsupported';
export type SaveResult = 'saved' | 'denied' | 'blocked' | 'unsupported';

type Picture = { name: string; width: number; height: number };
const REPORT: Picture = { name: 'mera-maidaan-report', ...PICTURE };

async function picture(card: ComponentRef<typeof View>, as = REPORT): Promise<string> {
  const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
  const r = PixelRatio.get();
  const uri = await captureRef(card, { fileName: as.name, format: 'png', result: 'tmpfile', width: as.width / r, height: as.height / r });
  return uri.startsWith('file:') ? uri : `file://${uri}`;
}

/** Opens the phone's share menu with the picture. Closing the menu without sharing is fine too ('done'). */
export async function sharePicture(card: ComponentRef<typeof View>, title: string, as?: Picture): Promise<ShareResult> {
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  if (!(await Sharing.isAvailableAsync())) return 'unsupported';
  await Sharing.shareAsync(await picture(card, as), { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
  return 'done';
}

/** Saves to Photos. Asks for "add only" access, and only here. Android 10 and newer needs no permission to add a picture. */
export async function savePicture(card: ComponentRef<typeof View>): Promise<SaveResult> {
  const { Asset, requestPermissionsAsync } = require('expo-media-library') as typeof import('expo-media-library');
  if (Platform.OS === 'ios' || Number(Platform.Version) < 29) {
    const p = await requestPermissionsAsync(true);
    if (!p.granted) return p.canAskAgain ? 'denied' : 'blocked';
  }
  await Asset.create(await picture(card));
  return 'saved';
}
