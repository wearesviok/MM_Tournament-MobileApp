import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ApiClient } from '@/api/client';
import { isApiError } from '@/api/errors';
import { ORGANISE_STORAGE_KEY } from '@/organise/server';
import { minePart } from '@/organise/server/move';
import { STORE_VERSION, type StoreData } from '@/organise/server/store';

const done = (userId: string) => `mm.organise.moved:sample:${userId}` // main has its own data and mark;
const tried = new Map<string, Promise<void>>();

async function move(api: ApiClient, userId: string, upload: (x: unknown, lose: boolean) => Promise<unknown>) {
  if (await AsyncStorage.getItem(done(userId))) return;
  const raw = await AsyncStorage.getItem(ORGANISE_STORAGE_KEY);
  const data = raw ? (JSON.parse(raw) as StoreData) : null;
  const mine = data?.version === STORE_VERSION ? minePart(data, userId) : null;
  if (mine && Object.keys(mine.organisations).length + Object.keys(mine.individuals).length + Object.keys(mine.supportRequests ?? {}).length) {
    const ready = (await upload(mine, true)) as StoreData;
    // A paper whose picture is gone from the phone can't be sent.
    for (const o of Object.values(ready.organisations)) o.documents = o.documents.filter((x) => x.file);
    for (const v of Object.values(ready.venues)) v.photos = v.photos.filter(Boolean);
    for (const m of ready.supportMessages ?? []) m.attachments = m.attachments.filter(Boolean);
    await api.post('/organise/move', { data: ready });
  }
  await AsyncStorage.setItem(done(userId), '1');
}

/**
 * Tournaments saved on this phone before there was a server go to the server, once per player. The phone keeps its
 * copy. When it doesn't work (offline, or a server that doesn't take them) it is tried again at the next start.
 */
export const moveOnce = (api: ApiClient, userId: string, upload: (x: unknown, lose: boolean) => Promise<unknown>): Promise<void> => {
  let p = tried.get(userId);
  if (!p) {
    p = move(api, userId, upload).catch((e) => {
      if (!isApiError(e, 'NOT_FOUND')) console.warn('Saved tournaments were not moved to the server yet.', e);
    });
    tried.set(userId, p);
  }
  return p;
};
