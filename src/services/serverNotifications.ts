import { tournamentApi } from '@/api/client';
import type { AppNotification } from '@/organise/types';

/** Notifications the tournament server keeps: registrations, waitlist places, partner invites, challenges, venues. */
type Row = { id: string; title: string; body: string; data: { tournamentId?: string } | null; isRead: boolean; createdAt: string };

export async function listServerNotifications(): Promise<AppNotification[]> {
  const page = await tournamentApi.get<{ items: Row[] }>('/me/notifications', { query: { limit: 50 } });
  return page.items.map((n) => ({
    id: n.id,
    userId: '',
    at: n.createdAt,
    title: n.title,
    body: n.body,
    link: n.data?.tournamentId ? `/tournament/${n.data.tournamentId}` : null,
    read: n.isRead,
  }));
}

/** Without ids, everything is read. Ids made on the phone or by Organise are left out. */
export async function markServerRead(ids?: string[]): Promise<void> {
  const mine = ids?.filter((i) => i.startsWith('ntf_'));
  if (mine && !mine.length) return;
  await tournamentApi.post('/me/notifications/read', mine ? { ids: mine } : {});
}
