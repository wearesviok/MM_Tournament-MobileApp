import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppNotification } from '../types';
import { createOrganiseServer } from './server';
import { seedOrganise } from './seed';
import { createStore, STORE_VERSION, type StoreData } from './store';

/**
 * The in-app Organise backend (mock mode). Its data is saved on the device, so organisations, venues and drafts
 * survive a restart. Seeded only when nothing is saved yet or the saved shape is from an older version.
 */
// Its own key, so this branch and main don't read each other's data on the same phone.
export const ORGANISE_STORAGE_KEY = 'mm.organise.sample.v1';
const store = createStore();
let saving: ReturnType<typeof setTimeout> | null = null;
const save = () => {
  if (saving) clearTimeout(saving);
  saving = setTimeout(() => {
    saving = null;
    AsyncStorage.setItem(ORGANISE_STORAGE_KEY, JSON.stringify(store.data)).catch(() => {});
  }, 150);
};
/** Listeners told after every change (the app's notification centre refreshes from here in in-app mode). */
const listeners = new Set<() => void>();
export const onOrganiseChange = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const organiseServer = createOrganiseServer({
  store,
  onChange: () => {
    save();
    for (const fn of listeners) fn();
  },
});

let ready: Promise<void> | null = null;
export const organiseServerReady = () =>
  (ready ??= (async () => {
    const raw = await AsyncStorage.getItem(ORGANISE_STORAGE_KEY).catch(() => null);
    const saved = raw ? (JSON.parse(raw) as StoreData) : null;
    if (saved && saved.version === STORE_VERSION) {
      store.data = saved;
      return;
    }
    await seedOrganise(organiseServer);
    save();
  })());

/** In-app mode: other features (challenges) add a notification to the same centre. */
export async function pushAppNotification(userIds: string[], n: Pick<AppNotification, 'title' | 'body' | 'link' | 'event' | 'tone'>) {
  await organiseServerReady();
  for (const userId of userIds)
    store.data.notifications.push({ id: `ntf-c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, userId, at: new Date().toISOString(), read: false, ...n });
  save();
  for (const fn of listeners) fn();
}

export { createOrganiseServer, type Ctx, type OrganiseServer } from './server';
export { OrganiseError, isOrganiseError, type OrganiseErrorCode } from './errors';
