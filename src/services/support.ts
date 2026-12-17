import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { FileRef, SupportAbout, SupportDiagnostics, SupportTopic } from '@/organise/types';
import { organise, OrganiseError } from '@/services/organise';

/**
 * Help & support on the device: the unread-replies count for Profile's pill, drafts of unsent messages, and the
 * diagnostics a problem report carries. Requests themselves live on the server (organise.supportRequests …).
 */

// ---------- unread replies (Profile pill) ----------
let unread = 0;
const subs = new Set<() => void>();
const setUnread = (n: number) => {
  if (n === unread) return;
  unread = n;
  for (const fn of subs) fn();
};
export async function refreshSupportUnread(): Promise<void> {
  try {
    setUnread(await organise.supportUnread());
  } catch {
    // Signed out or offline: keep the last count.
  }
}
export const clearSupportUnread = () => setUnread(0);
export function useSupportUnread() {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    () => unread,
  );
}

// ---------- drafts ----------
/** What was typed but not sent, per topic: kept when leaving the form, cleared when it is sent. */
export type SupportDraft = { body: string; about: SupportAbout | null; photos: FileRef[] };
const DRAFTS_KEY = 'mm.support.drafts.v1';
type Drafts = Partial<Record<SupportTopic, SupportDraft>>;
const readDrafts = async (): Promise<Drafts> => {
  const raw = await AsyncStorage.getItem(DRAFTS_KEY).catch(() => null);
  try {
    return raw ? (JSON.parse(raw) as Drafts) : {};
  } catch {
    return {};
  }
};
export const loadSupportDraft = async (topic: SupportTopic) => (await readDrafts())[topic] ?? null;
export async function saveSupportDraft(topic: SupportTopic, draft: SupportDraft | null) {
  const all = await readDrafts();
  // Web photos are temporary blob/data links (gone after a reload, and too big for storage): keep only phone files.
  const keep = draft ? { ...draft, photos: Platform.OS === 'web' ? [] : draft.photos } : null;
  if (keep && (keep.body.trim() || keep.photos.length)) all[topic] = keep;
  else delete all[topic];
  await AsyncStorage.setItem(DRAFTS_KEY, JSON.stringify(all)).catch(() => {});
}

// ---------- diagnostics (Report a problem only) ----------
let lastScreen = '';
let current = '';
/** Remembers the screen before Help & support, so a problem report says where it happened. Mounted once, in the root layout. */
export function useTrackLastScreen() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith('/support')) return;
    if (path !== current) {
      lastScreen = current || path;
      current = path;
    }
  }, [path]);
}
/** App version, OS, phone model and the last screen: nothing else is sent automatically. */
export function supportDiagnostics(): SupportDiagnostics {
  return {
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    os: Platform.OS === 'web' ? 'web' : `${Platform.OS} ${String(Platform.Version)}`,
    device: Device.modelName ?? (Platform.OS === 'web' ? 'Web browser' : 'Unknown'),
    lastScreen: current || lastScreen || 'unknown',
  };
}

// ---------- sending ----------
/** True when the device says it's offline (web reports it; native requests fail on their own). */
const offline = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
/** Runs a send, failing fast when offline so nothing typed is lost. */
export async function sendSupport<T>(fn: () => Promise<T>): Promise<T> {
  if (offline()) throw new OrganiseError('CONFLICT', 'You’re offline.');
  return fn();
}
