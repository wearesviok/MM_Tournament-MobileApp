import { useEffect, useSyncExternalStore } from 'react';
import { onOrganiseChange } from '@/organise/server';
import type { AppNotification } from '@/organise/types';
import { organise, organiseIsRemote } from '@/services/organise';

/**
 * The notification centre: the signed-in user's notifications, the unread count, and an event for each new arrival
 * (Profile refreshes its organiser accounts on it; phones show it as a push). In-app mode refreshes on every change
 * to the backend; with a real server it polls once a minute (pushes arrive on their own).
 */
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
    const list = await organise.myNotifications();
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
  if (organiseIsRemote) {
    const timer = setInterval(refreshNotifications, 60_000);
    stop = () => clearInterval(timer);
  } else stop = onOrganiseChange(soon);
}

export async function markRead(ids?: string[]) {
  await organise.markNotificationsRead(ids);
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
