import AsyncStorage from '@react-native-async-storage/async-storage';

import { createOrganiseServer } from './server';
import { seedOrganise } from './seed';
import { createStore, STORE_VERSION, type StoreData } from './store';

/**
 * The in-app Organise backend (mock mode). Its data is saved on the device, so organisations, venues and drafts
 * survive a restart. Seeded only when nothing is saved yet or the saved shape is from an older version.
 */
export const ORGANISE_STORAGE_KEY = 'mm.organise.v1';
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

export { createOrganiseServer, type Ctx, type OrganiseServer } from './server';
export { OrganiseError, isOrganiseError, type OrganiseErrorCode } from './errors';
