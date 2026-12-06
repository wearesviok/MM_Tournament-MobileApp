import Constants from 'expo-constants';

export type ApiConfig = { usersBaseUrl: string; apiBaseUrl: string; useMocks: boolean };

let tunnelWarned = false;

/** Host part of Expo's `hostUri` ("192.168.1.20:8081"), or `localhost` when absent or a tunnel host. */
export function devHostFrom(hostUri: string | null | undefined): string {
  if (!hostUri) return 'localhost';
  const host = hostUri.split(':')[0] ?? '';
  if (!host) return 'localhost';
  if (host.endsWith('.exp.direct')) {
    if (!tunnelWarned) {
      tunnelWarned = true;
      console.warn('Tunnel mode: set EXPO_PUBLIC_USERS_API_URL / EXPO_PUBLIC_API_URL');
    }
    return 'localhost';
  }
  return host;
}

const stripSlash = (url: string) => url.replace(/\/+$/, '');

export function resolveApiConfig(input: {
  usersUrl?: string;
  apiUrl?: string;
  useMocks?: string;
  hostUri?: string | null;
}): ApiConfig {
  const host = devHostFrom(input.hostUri);
  return {
    usersBaseUrl: stripSlash(input.usersUrl || `http://${host}:8001/v1`),
    apiBaseUrl: stripSlash(input.apiUrl || `http://${host}:8000/v1`),
    useMocks: input.useMocks === '1',
  };
}

// Literal process.env.EXPO_PUBLIC_* accesses so Expo inlines them at build time.
export const apiConfig: ApiConfig = resolveApiConfig({
  usersUrl: process.env.EXPO_PUBLIC_USERS_API_URL,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  useMocks: process.env.EXPO_PUBLIC_USE_MOCKS,
  hostUri: Constants.expoConfig?.hostUri,
});

export const USE_MOCKS: boolean = apiConfig.useMocks;
