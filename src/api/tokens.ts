import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type StoredTokens = { accessToken: string; refreshToken: string };

export type KeyValueBackend = {
  get(k: string): Promise<string | null>;
  set(k: string, v: string): Promise<void>;
  remove(k: string): Promise<void>;
};

export type TokenStore = {
  load(): Promise<StoredTokens | null>;
  save(t: StoredTokens): Promise<void>;
  clear(): Promise<void>;
  peekAccess(): string | null;
};

export function createTokenStore(backend: KeyValueBackend, name = 'mm.auth'): TokenStore {
  const ACCESS_KEY = `${name}.access`;
  const REFRESH_KEY = `${name}.refresh`;
  let mem: StoredTokens | null = null;
  return {
    async load() {
      const [accessToken, refreshToken] = await Promise.all([backend.get(ACCESS_KEY), backend.get(REFRESH_KEY)]);
      if (accessToken && refreshToken) mem = { accessToken, refreshToken };
      return mem;
    },
    async save(t) {
      mem = { accessToken: t.accessToken, refreshToken: t.refreshToken };
      await Promise.all([backend.set(ACCESS_KEY, t.accessToken), backend.set(REFRESH_KEY, t.refreshToken)]);
    },
    async clear() {
      mem = null;
      await Promise.all([backend.remove(ACCESS_KEY), backend.remove(REFRESH_KEY)]);
    },
    peekAccess() {
      return mem?.accessToken ?? null;
    },
  };
}

/** Tokens held only while they are used: nothing is written to the phone. */
export function memoryTokenStore(t: StoredTokens): TokenStore {
  const m = new Map<string, string>();
  const store = createTokenStore({ get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v), remove: async (k) => void m.delete(k) });
  store.save(t);
  return store;
}

export const secureStoreBackend: KeyValueBackend = {
  get: async (k) => {
    try {
      return await SecureStore.getItemAsync(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => SecureStore.setItemAsync(k, v),
  remove: (k) => SecureStore.deleteItemAsync(k),
};

function session(): Storage | null {
  try {
    return typeof window !== 'undefined' ? (window.sessionStorage ?? null) : null;
  } catch {
    return null;
  }
}

export const webSessionBackend: KeyValueBackend = {
  async get(k) {
    try {
      return session()?.getItem(k) ?? null;
    } catch {
      return null;
    }
  },
  async set(k, v) {
    try {
      session()?.setItem(k, v);
    } catch {
      /* unavailable: memory copy still works */
    }
  },
  async remove(k) {
    try {
      session()?.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

const backend = Platform.OS === 'web' ? webSessionBackend : secureStoreBackend;
export const tokenStore: TokenStore = createTokenStore(backend);
/** The login of a player who chose "Save and log out": never sent with a request until they continue as themselves. */
export const savedTokenStore: TokenStore = createTokenStore(backend, 'mm.saved');
