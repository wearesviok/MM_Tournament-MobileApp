import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { kitForSport, type Kit } from '@/components/athlete/kits';
import { athleteById, isAthleteId, type AthleteLook } from '@/components/athlete/looks';
import { useSession } from './session';

/**
 * The athlete character each account picked (sign-up or Choose Profile
 * Photo), keyed by user id ('guest' when signed out), so two players on one
 * phone keep their own. Stored on the device: the users API has no field for
 * it yet. When it gets one, load/save here and nothing else changes.
 */
const KEY = 'mm.athlete.v2';

type Picks = Record<string, string>;

let picks: Picks = {};
let loaded = false;
const touched = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!raw) return;
      const stored = JSON.parse(raw) as unknown;
      if (!stored || typeof stored !== 'object') return;
      const valid: Picks = {};
      for (const [owner, id] of Object.entries(stored)) if (isAthleteId(id)) valid[owner] = id;
      // A pick made while storage was loading wins.
      for (const owner of touched) {
        if (picks[owner]) valid[owner] = picks[owner];
        else delete valid[owner];
      }
      picks = valid;
      emit();
    })
    .catch(() => {});
}

export const athleteStore = {
  get: (owner: string): string | null => picks[owner] ?? null,
  set(owner: string, id: string) {
    if (!isAthleteId(id)) return;
    touched.add(owner);
    picks = { ...picks, [owner]: id };
    emit();
    AsyncStorage.setItem(KEY, JSON.stringify(picks)).catch(() => {});
  },
  /** Back to the app's default player picture. */
  clear(owner: string) {
    touched.add(owner);
    const { [owner]: _, ...rest } = picks;
    picks = rest;
    emit();
    AsyncStorage.setItem(KEY, JSON.stringify(picks)).catch(() => {});
  },
  subscribe(l: () => void) {
    load();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/** Owner key for the current session. */
export function athleteOwner(userId: string | null | undefined): string {
  return userId ?? 'guest';
}

/** The id this owner picked, or null when they never picked one. */
export function useAthletePick(owner: string): string | null {
  const get = () => athleteStore.get(owner);
  return useSyncExternalStore(athleteStore.subscribe, get, get);
}

/** First sport the player picked = primary interest (drives the kit). */
export function primarySport(user: { skills?: { sport: string }[]; sports?: { sport: string }[] } | null | undefined): string | null {
  return user?.skills?.[0]?.sport ?? user?.sports?.[0]?.sport ?? null;
}

/** The signed-in player's (or guest's) character and the kit of their primary sport. */
export function useMyAthlete(): { owner: string; picked: boolean; look: AthleteLook; kit: Kit; gender: string | null } {
  const { user } = useSession();
  const owner = athleteOwner(user?.id);
  const pick = useAthletePick(owner);
  const gender = user?.gender ?? null;
  return { owner, picked: !!pick, look: athleteById(pick, gender), kit: kitForSport(primarySport(user)), gender };
}
