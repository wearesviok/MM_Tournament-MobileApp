import { pushAppNotification } from '@/organise/server';
import type { NotificationTone } from '@/organise/types';
import { organiseIsRemote } from './organise';

/**
 * Challenge notifications, through the app's one notification centre (bell, list and push).
 * In-app mode only: with a real server it sends these itself, to both players' phones.
 * TODO(api): server-side sending for every event below.
 */
export function notifyChallenge(userIds: string[], title: string, body: string, link: string, tone: NotificationTone = 'info') {
  if (organiseIsRemote) return;
  pushAppNotification([...new Set(userIds)], { title, body, link, event: 'challenge_update', tone }).catch(() => {});
}
