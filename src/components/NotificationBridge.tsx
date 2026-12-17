import { router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import type { AppNotification } from '@/organise/types';
import { useOrganiseSession } from '@/screens/organise/kit';
import { markRead, startNotificationCenter, useOnNotification } from '@/services/notifyCenter';
import { configurePush, onPushTap, presentPush } from '@/services/push';

/**
 * Mounted once in the root layout: starts the notification centre for the signed-in user, shows new notifications
 * as push notifications on phones, and opens a tapped one (marking it read).
 */
export function NotificationBridge() {
  const { me } = useOrganiseSession();
  const meId = me?.id ?? null;
  useEffect(() => {
    configurePush();
    return onPushTap((d) => {
      if (d.id) markRead([d.id]).catch(() => {});
      if (d.url) router.push(d.url as never);
    });
  }, []);
  useEffect(() => {
    startNotificationCenter(meId);
  }, [meId]);
  useOnNotification(
    useCallback((fresh: AppNotification[]) => {
      for (const n of fresh) presentPush(n);
    }, []),
  );
  return null;
}
