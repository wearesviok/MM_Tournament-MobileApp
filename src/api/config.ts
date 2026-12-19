import Constants from 'expo-constants';

/** `organiseBaseUrl` is null when Organise runs on the phone itself (tests, or a build without its server). */
export type ApiConfig = { usersBaseUrl: string; apiBaseUrl: string; organiseBaseUrl: string | null };

let tunnelWarned = false;

/** Host part of Expo's `hostUri` ("192.168.1.20:8081"), or `localhost` when absent or a tunnel host. */
export function devHostFrom(hostUri: string | null | undefined): string {
  if (!hostUri) return 'localhost';
  const host = hostUri.split(':')[0] ?? '';
  if (!host) return 'localhost';
  if (host.endsWith('.exp.direct')) {
    if (!tunnelWarned) {
      tunnelWarned = true;
      console.warn('Tunnel mode: set EXPO_PUBLIC_USERS_API_URL / EXPO_PUBLIC_API_URL / EXPO_PUBLIC_ORGANISE_API_URL');
    }
    return 'localhost';
  }
  return host;
}

const stripSlash = (url: string) => url.replace(/\/+$/, '');

export function resolveApiConfig(input: {
  usersUrl?: string;
  apiUrl?: string;
  organiseUrl?: string;
  hostUri?: string | null;
}): ApiConfig {
  const host = devHostFrom(input.hostUri);
  return {
    usersBaseUrl: stripSlash(input.usersUrl || `http://${host}:8001/v1`),
    apiBaseUrl: stripSlash(input.apiUrl || `http://${host}:8000/v1`),
    organiseBaseUrl: input.organiseUrl === 'device' ? null : stripSlash(input.organiseUrl || `http://${host}:8002/v1`),
  };
}

// Literal process.env.EXPO_PUBLIC_* accesses so Expo inlines them at build time.
export const apiConfig: ApiConfig = resolveApiConfig({
  usersUrl: process.env.EXPO_PUBLIC_USERS_API_URL,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  // Sample-data branch: Organise runs on the phone, with its sample organisations, unless a server is set.
  organiseUrl: process.env.EXPO_PUBLIC_ORGANISE_API_URL || 'device',
  hostUri: Constants.expoConfig?.hostUri,
});
