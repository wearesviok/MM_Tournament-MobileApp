import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { VideoSource } from '@/data';

/** The highlight that keeps playing small in the corner after the full-screen page is closed. One at a time. */
export type MiniClip = { id: string; title: string; source: VideoSource; cover: ImageSourcePropType; /** Where it starts, in seconds. */ at: number };

/** Height of the small video on the page. */
export const MINI_HEIGHT = 186;

let clip: MiniClip | null = null;
/** Where the small video is now, so full screen carries on from there. */
let position = 0;
/** Swiped to the side: only an arrow tab shows and the video waits. A new small video always starts opened out. */
let tucked = false;
const subs = new Set<() => void>();
const set = (c: MiniClip | null) => {
  if (clip === c) return;
  clip = c;
  position = c?.at ?? 0;
  tucked = false;
  subs.forEach((f) => f());
};

export const showMini = (c: MiniClip) => set(c);
export const closeMini = () => set(null);
export const tuckMini = (on: boolean) => {
  if (!clip || tucked === on) return;
  tucked = on;
  subs.forEach((f) => f());
};
export const trackMini = (sec: number) => {
  position = sec;
};
export const miniPosition = (id: string | undefined) => (clip && clip.id === id ? position : 0);
export const useMini = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => clip,
    () => null,
  );

export const isMiniTucked = () => tucked;
export const useMiniTucked = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    isMiniTucked,
    () => false,
  );

/** Highlights full screen, one video per swipe. Carries on with the small video when one is playing. */
export const openReel = (id: string | undefined = clip?.id) => router.navigate({ pathname: '/highlights/watch', params: id ? { id } : {} });

/**
 * The Highlights button in the bottom bar. The first time, the videos open full screen. After that the page comes back
 * as it was left (tab, search, filters, small video); pressed again while on the page, the videos open.
 */
let opened = false;
export const openFromDock = (onPage: boolean) => {
  if (opened && !onPage) return;
  opened = true;
  openReel();
};

/** The small video shows on pages for looking around; on forms, payment and chat it would cover the buttons. */
const BROWSE = [/^\/(tournaments|challenges|highlights|teams|players|passport|profile|notifications|my-tournaments|my-challenges|challenge-history|live|groups|search|challenge)?$/, /^\/highlights\/(player|team)\/[^/]+$/, /^\/match\/[^/]+$/, /^\/tournament\/(?!map$)[^/]+$/];
export const miniAllowed = (path: string) => BROWSE.some((r) => r.test(path));
