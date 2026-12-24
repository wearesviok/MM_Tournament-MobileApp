import { useEffect, useSyncExternalStore } from 'react';
import { onOrganiseChange, organiseServer, organiseServerReady } from '@/organise/server';
import type { AppNotification } from '@/organise/types';
import { organise, organiseIsRemote } from '@/services/organise';
import { listServerNotifications, markServerRead } from '@/services/serverNotifications';

/**
 * The notification centre: the signed-in user's notifications, the unread count, and an event for each new arrival
 * (Profile refreshes its organiser accounts on it; phones show it as a push). Organise ones come from its server, asked
 * once a minute, and so are the tournament server's. Challenge ones are still made on the phone (see challengeNotify),
 * and are mixed in here.
 */
/** Challenge notifications made on this phone. */
const onPhone = async (userId: string): Promise<AppNotification[]> => {
  if (!organiseIsRemote) return []; // Organise itself runs here: they are in its list.
  await organiseServerReady();
  return (await organiseServer.myNotifications({ userId })).filter((n) => n.id.startsWith('ntf-c-'));
};
type CenterState = { list: AppNotification[] | null; unread: number };
let state: CenterState = { list: null, unread: 0 };
let known: Set<string> | null = null;
let user: string | null = null;
let stop: (() => void) | null = null;
let pending: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();
const arrivals = new Set<(fresh: AppNotification[]) => void>();

const set = (next: CenterState) => {
  state = next;
  for (const fn of subs) fn();
};

export async function refreshNotifications(): Promise<void> {
  const who = user;
  if (!who) return;
  try {
    const [organised, phone, server] = await Promise.all([organise.myNotifications(), onPhone(who), listServerNotifications().catch(() => [])]);
    const list = [...organised, ...phone, ...server].sort((a, b) => b.at.localeCompare(a.at));
    if (who !== user) return;
    const fresh = known ? list.filter((n) => !known!.has(n.id) && !n.read) : [];
    known = new Set(list.map((n) => n.id));
    set({ list, unread: list.filter((n) => !n.read).length });
    if (fresh.length) for (const fn of arrivals) fn(fresh);
  } catch {
    // Keep the last list.
  }
}
const soon = () => {
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    refreshNotifications();
  }, 300);
};

/** Start (or switch) the centre for the signed-in user; null stops it. */
export function startNotificationCenter(userId: string | null) {
  if (userId === user) return;
  stop?.();
  stop = null;
  user = userId;
  known = null;
  set({ list: null, unread: 0 });
  if (!userId) return;
  refreshNotifications();
  const off = onOrganiseChange(soon);
  const timer = setInterval(refreshNotifications, 60_000);
  stop = () => {
    off();
    clearInterval(timer);
  };
}

export async function markRead(ids?: string[]) {
  if (organiseIsRemote && user) {
    await organiseServerReady();
    await organiseServer.markNotificationsRead({ userId: user }, ids);
  }
  await organise.markNotificationsRead(ids);
  await markServerRead(ids).catch(() => {});
  await refreshNotifications();
}

const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
export function useNotificationCenter(): CenterState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

/** Run `fn` whenever new notifications arrive. */
export function useOnNotification(fn: (fresh: AppNotification[]) => void) {
  useEffect(() => {
    arrivals.add(fn);
    return () => {
      arrivals.delete(fn);
    };
  }, [fn]);
}
