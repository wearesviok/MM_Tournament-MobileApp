import AsyncStorage from '@react-native-async-storage/async-storage';
import { tournamentApi } from '@/api/client';

/**
 * A player's own records (/v1/me/…), kept on the phone too so the page works offline. A change that could not be
 * sent is marked and sent before the next read, so the server's older copy never replaces it.
 */
export type RecordName = 'personal' | 'clubs' | 'sports-profile' | 'settings';
const unsent = (key: string) => `${key}:unsent`;

async function send(name: RecordName, key: string, value: unknown) {
  try {
    await tournamentApi.put(`/me/${name}`, { value });
    await AsyncStorage.removeItem(unsent(key));
  } catch {
    await AsyncStorage.setItem(unsent(key), '1');
  }
}

const local = async <T>(key: string): Promise<T | null> => {
  const raw = await AsyncStorage.getItem(key).catch(() => null);
  return raw ? (JSON.parse(raw) as T) : null;
};

export async function readRecord<T>(name: RecordName, key: string): Promise<T | null> {
  const mine = await local<T>(key);
  if (mine !== null && (await AsyncStorage.getItem(unsent(key)))) {
    await send(name, key, mine);
    return mine;
  }
  const server = await tournamentApi.get<T | null>(`/me/${name}`).catch(() => null);
  if (server === null || server === undefined) return mine;
  await AsyncStorage.setItem(key, JSON.stringify(server));
  return server;
}

export async function writeRecord(name: RecordName, key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
  await send(name, key, value);
}
