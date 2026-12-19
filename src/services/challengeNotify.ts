import { pushAppNotification } from '@/organise/server';
import type { NotificationTone } from '@/organise/types';

/**
 * Challenge notifications, through the app's one notification centre (bell, list and push).
 * Kept on this phone until the challenges server sends them, to both players' phones.
 * TODO(api): server-side sending for every event below.
 */
export function notifyChallenge(userIds: string[], title: string, body: string, link: string, tone: NotificationTone = 'info') {
  pushAppNotification([...new Set(userIds)], { title, body, link, event: 'challenge_update', tone }).catch(() => {});
}
