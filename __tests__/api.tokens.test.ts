jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    multiGet: jest.fn(),
    multiSet: jest.fn(),
    multiRemove: jest.fn(),
    clear: jest.fn(),
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createTokenStore, webSessionBackend, type KeyValueBackend } from '@/api/tokens';

function fakeBackend() {
  const m = new Map<string, string>();
  const b: KeyValueBackend = {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v) => void m.set(k, v),
    remove: async (k) => void m.delete(k),
  };
  return { b, m };
}

describe('token store', () => {
  it('save then load round-trips through the backend', async () => {
    const { b, m } = fakeBackend();
    await createTokenStore(b).save({ accessToken: 'a', refreshToken: 'r' });
    expect(m.get('mm.auth.access')).toBe('a');
    expect(m.get('mm.auth.refresh')).toBe('r');
    expect(await createTokenStore(b).load()).toEqual({ accessToken: 'a', refreshToken: 'r' });
  });

  it('peekAccess is null before load and the token after', async () => {
    const { b } = fakeBackend();
    await createTokenStore(b).save({ accessToken: 'a', refreshToken: 'r' });
    const s = createTokenStore(b);
    expect(s.peekAccess()).toBeNull();
    await s.load();
    expect(s.peekAccess()).toBe('a');
  });

  it('clear removes both keys and the memory copy', async () => {
    const { b, m } = fakeBackend();
    const s = createTokenStore(b);
    await s.save({ accessToken: 'a', refreshToken: 'r' });
    await s.clear();
    expect(m.size).toBe(0);
    expect(s.peekAccess()).toBeNull();
    expect(await s.load()).toBeNull();
  });

  it('webSessionBackend returns null when sessionStorage.getItem throws', async () => {
    const g = globalThis as any;
    const prev = g.window;
    g.window = {
      sessionStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
      },
    };
    try {
      expect(await webSessionBackend.get('x')).toBeNull();
    } finally {
      g.window = prev;
    }
  });

  it('never touches AsyncStorage', () => {
    const a = AsyncStorage as unknown as Record<string, jest.Mock>;
    for (const k of Object.keys(a)) expect(a[k]).not.toHaveBeenCalled();
  });
});

describe('token store resilience', () => {
  it('load keeps in-memory tokens when the backend returns nothing', async () => {
    const empty: KeyValueBackend = { get: async () => null, set: async () => {}, remove: async () => {} };
    const s = createTokenStore(empty);
    await s.save({ accessToken: 'a', refreshToken: 'r' });
    expect(await s.load()).toEqual({ accessToken: 'a', refreshToken: 'r' });
    expect(s.peekAccess()).toBe('a');
  });

  it('secureStoreBackend.get treats failures as null', async () => {
    const SecureStore = require('expo-secure-store');
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keystore'));
    const { secureStoreBackend } = require('@/api/tokens');
    expect(await secureStoreBackend.get('k')).toBeNull();
  });
});
