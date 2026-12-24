import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { tournamentApi } from '@/api/client';
import { apiConfig } from '@/api/config';
import { uploadPart } from './uploadPart';

/**
 * Team / player badge (their identity, never our brand colours), set in the profile and used
 * everywhere a crest appears: an uploaded logo, else a chosen colour, else default (white + initials).
 * Badges of the tournament server's teams and players are kept there; others stay on the phone.
 */
/** `fit`: 'contain' for a team logo, 'cover' for a player photo. */
export type Badge = { logo?: string; fit?: 'contain' | 'cover'; color?: string };
const NONE: Badge = Object.freeze({});

/** Profile colour choices (10). */
export const BADGE_PALETTE = ['#C8323B', '#E8590C', '#F5B700', '#2F9E44', '#0F6B70', '#1E56C8', '#5B3FA0', '#C2255C', '#7A4A12', '#3B4766'];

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
  return saved[id] ?? NONE;
}

/** Where the server keeps this badge; null for one that only lives on the phone. */
const serverPath = (id: string) => (id.startsWith('tem_') ? `/teams/${id}/badge` : id.startsWith('MM_') ? `/players/${id}/badge` : null);
/** The server sends the logo as a path on itself. */
const withHost = (b: Badge): Badge => (b.logo?.startsWith('/') ? { ...b, logo: apiConfig.apiBaseUrl.replace(/\/v1$/, '') + b.logo } : b);

async function keep(id: string, b: Badge) {
  saved = { ...saved, [id]: b };
  emit();
  await AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

const asked = new Set<string>();
/** Reads a server badge once per app run. Keeps what is on the phone when the server can't be reached. */
export async function refreshBadge(id: string) {
  const path = serverPath(id);
  if (!path || asked.has(id)) return;
  asked.add(id);
  try {
    await keep(id, withHost(await tournamentApi.get<Badge>(path)));
  } catch {
    asked.delete(id);
  }
}

/** Save a badge (logo, colour, or `{}` for the default). Throws, changing nothing, when the server refuses. */
export async function saveBadge(id: string, b: Badge) {
  let next: Badge = b.logo ? { logo: b.logo, fit: b.fit ?? 'contain' } : b.color ? { color: b.color } : {};
  const path = serverPath(id);
  // An unchanged logo is already on the server.
  if (path && !(next.logo && next.logo === badgeOf(id).logo)) {
    const form = new FormData();
    if (next.logo) form.append('logo', await uploadPart(next.logo));
    form.append('color', next.color ?? '');
    next = withHost(await tournamentApi.put<Badge>(path, form));
  }
  await keep(id, next);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Live badge for a crest: re-renders when it is saved. */
export function useBadge(id: string): Badge {
  useEffect(() => {
    refreshBadge(id);
  }, [id]);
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
