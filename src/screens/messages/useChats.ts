import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { squadErrorText, squads } from '@/services/squads';
import type { ChatRow } from '@/squad/types';
import { useSquadSession } from '../squad/kit';

/** Every chat of the signed-in player; loaded again each time the page comes back into view, and every 10 s on it. */
export function useChats() {
  const { me } = useSquadSession();
  const id = me?.id ?? null;
  const [state, setState] = useState<{ id: string; rows: ChatRow[] | null; error: string | null } | null>(null);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const rows = await squads.listChats();
      setState({ id, rows, error: null });
    } catch (e) {
      setState((x) => ({ id, rows: x?.id === id ? x.rows : null, error: squadErrorText(e) }));
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      load();
      // The in-app adapter has no push; the real Messages service would.
      const t = setInterval(load, 10_000);
      return () => clearInterval(t);
    }, [load]),
  );
  // Never another account's chats.
  const mine = state && state.id === id ? state : null;
  return { rows: mine?.rows ?? null, error: mine?.error ?? null, reload: load, isGuest: !id };
}

/** Unread messages over all chats, for the header icon. */
export const useUnreadChats = () => (useChats().rows ?? []).reduce((n, r) => n + r.unread, 0);
