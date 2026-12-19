import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * Team / player badge (their identity, never our brand colours), set in the profile and used
 * everywhere a crest appears: an uploaded logo, else a chosen colour, else default (white + initials).
 * TODO(api): GET/PUT /teams/:id/badge and /players/:id/badge (logo upload → CDN URL).
 */
/** `fit`: 'contain' for a team logo, 'cover' for a player photo. */
export type Badge = { logo?: string; fit?: 'contain' | 'cover'; color?: string };
const NONE: Badge = Object.freeze({});

/** Profile colour choices (10). */
export const BADGE_PALETTE = ['#C8323B', '#E8590C', '#F5B700', '#2F9E44', '#0F6B70', '#1E56C8', '#5B3FA0', '#C2255C', '#7A4A12', '#3B4766'];

// Sample teams / players who picked a colour (Kaloor Knights, Anjali S. and others keep the default).
const SAMPLE: Record<string, Badge> = __DEV__
  ? {
      'xt-edp-eagles': { color: '#C8323B' },
      'xt-kochi-knights': { color: '#5B3FA0' },
      'xt-warriors-cc': { color: '#0F6B70' },
      'xt-infopark-xi': { color: '#1E56C8' },
      'xt-aluva-panthers': { color: '#7A4A12' },
      'xt-trp-tuskers': { color: '#3B4766' },
      'p-rahul': { color: '#F5B700' },
    }
  : {};

const KEY = 'mm.badges.v1';
let saved: Record<string, Badge> = {};
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!raw) return;
      saved = JSON.parse(raw) as Record<string, Badge>;
      emit();
    })
    .catch(() => {});
}

export function badgeOf(id: string): Badge {
  load();
  return saved[id] ?? SAMPLE[id] ?? NONE;
}

/** Save a badge (logo, colour, or `{}` for the default). */
export async function saveBadge(id: string, b: Badge) {
  saved = { ...saved, [id]: b.logo ? { logo: b.logo, fit: b.fit ?? 'contain' } : b.color ? { color: b.color } : {} };
  emit();
  await AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Live badge for a crest: re-renders when it is saved. */
export function useBadge(id: string): Badge {
  return useSyncExternalStore(
    subscribe,
    () => badgeOf(id),
    () => badgeOf(id),
  );
}

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}
/** Initials on a profile colour: white when it reaches 4.5:1, else navy. */
export const inkOn = (color: string, white: string, navy: string) => (contrast(color, white) >= 4.5 ? white : navy);
