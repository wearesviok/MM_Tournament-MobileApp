import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { tournamentApi } from '@/api/client';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';

/**
 * Liked videos and followed players / teams of the signed-in person, remembered on this phone. A like is also
 * counted on the server; player follows live on the squad server, and team follows stay here.
 */
type Social = { likes: string[]; players: string[]; teams: string[] };
export type SocialKind = keyof Social;
const EMPTY: Social = { likes: [], players: [], teams: [] };
const key = (uid: string) => `mm.social.${uid}`;

let owner: string | null = null;
let state = EMPTY;
let ready: Promise<void> = Promise.resolve();
const subs = new Set<() => void>();
const set = (s: Social) => {
  state = s;
  subs.forEach((f) => f());
};

/** Switches to another person's list; a guest has none. */
function open(uid: string | null) {
  if (uid === owner) return;
  owner = uid;
  set(EMPTY);
  if (!uid) return;
  ready = AsyncStorage.getItem(key(uid))
    .then((raw) => {
      if (raw && owner === uid) set({ ...EMPTY, ...(JSON.parse(raw) as Partial<Social>) });
    })
    .catch(() => {});
}
async function toggle(kind: SocialKind, id: string) {
  // Saved items must be in before one is added, or the save would drop them.
  await ready;
  if (!owner) return;
  const has = state[kind].includes(id);
  set({ ...state, [kind]: has ? state[kind].filter((x) => x !== id) : [...state[kind], id] });
  await AsyncStorage.setItem(key(owner), JSON.stringify(state)).catch(() => {});
  if (kind !== 'likes') return;
  const url = `/highlights/${encodeURIComponent(id)}/like`;
  await (has ? tournamentApi.delete(url) : tournamentApi.post(url)).catch(() => {});
}

export function useSocial(kind: SocialKind, id: string): { on: boolean; toggle: () => void } {
  const { user, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const uid = isGuest ? null : (user?.id ?? null);
  useEffect(() => open(uid), [uid]);
  const list = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => EMPTY,
  )[kind];
  const run = useCallback(() => requireAuth(kind === 'likes' ? 'like' : 'follow', () => void toggle(kind, id)), [requireAuth, kind, id]);
  return { on: list.includes(id), toggle: run };
}
