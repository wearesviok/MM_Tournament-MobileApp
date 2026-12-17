import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { AppNotification } from '@/organise/types';

/**
 * Push notifications (expo-notifications). Phones only: on the web the in-app list is used.
 * Permission is asked once, after the first submit (organisation, identity or tournament), never on app start.
 * In-app mode shows each new notification as a local notification; with a real backend the server sends them.
 */
const SUPPORTED = Platform.OS === 'ios' || Platform.OS === 'android';
const ASKED_KEY = 'mm.push.asked.v1';

export function configurePush() {
  if (!SUPPORTED) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Ask for push permission the first time something is submitted for verification. */
export async function askPushAfterSubmit(): Promise<void> {
  if (!SUPPORTED) return;
  try {
    if (await AsyncStorage.getItem(ASKED_KEY)) return;
    await AsyncStorage.setItem(ASKED_KEY, '1');
    const now = await Notifications.getPermissionsAsync();
    if (!now.granted && now.canAskAgain) await Notifications.requestPermissionsAsync();
  } catch {
    // No push: the in-app list still has everything.
  }
}

/** Show one notification now (in-app mode), carrying its deep link. */
export async function presentPush(n: AppNotification): Promise<void> {
  if (!SUPPORTED) return;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return;
    await Notifications.scheduleNotificationAsync({ content: { title: n.title, body: n.body, data: { id: n.id, url: n.link } }, trigger: null });
  } catch {
    // Ignore: shown in the in-app list.
  }
}

/** Tapping a push notification: its id (to mark read) and deep link. */
export function onPushTap(fn: (d: { id?: string; url?: string | null }) => void): () => void {
  if (!SUPPORTED) return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((r) => fn(r.notification.request.content.data as { id?: string; url?: string | null }));
  return () => sub.remove();
}
