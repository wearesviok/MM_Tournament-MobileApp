import type { Message } from '@/messaging/port';
import type { ChatRow } from '@/squad/types';

/** "6:42 PM" */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
const dayOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
const daysAgo = (iso: string, now: Date) => Math.round((dayOf(now) - dayOf(new Date(iso))) / 86_400_000);

/** The line between two days in a chat: "Today", "Yesterday", "Mon, 14 Dec". */
export function dayLabel(iso: string, now = new Date()) {
  const days = daysAgo(iso, now);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/**
 * How each message of a chat is drawn: the day line above it, whether it starts a run by one person (name shows) or
 * ends it (face shows), and the "new messages" line above `newFrom`.
 */
export function layoutMessages(msgs: Message[], newFrom: string | null, now = new Date()) {
  const cut = (i: number) => {
    const m = msgs[i]!;
    const prev = msgs[i - 1];
    return !prev || m.id === newFrom || daysAgo(m.sentAt, now) !== daysAgo(prev.sentAt, now);
  };
  return msgs.map((m, i) => {
    const prev = msgs[i - 1];
    const next = msgs[i + 1];
    return {
      day: !prev || daysAgo(m.sentAt, now) !== daysAgo(prev.sentAt, now) ? dayLabel(m.sentAt, now) : null,
      isNew: m.id === newFrom,
      first: cut(i) || prev!.senderId !== m.senderId,
      last: !next || next.senderId !== m.senderId || cut(i + 1),
    };
  });
}

/** The oldest of my `unread` messages from others, or null. */
export const firstUnread = (msgs: Message[], meId: string | null, unread: number) => (unread ? (msgs.filter((m) => m.senderId !== meId).slice(-unread)[0]?.id ?? null) : null);

/** Today "6:42 PM" · yesterday "Yesterday" · this week "Mon" · older "14 Dec". */
export function chatTime(iso: string, now = new Date()) {
  const d = new Date(iso);
  const days = daysAgo(iso, now);
  if (days <= 0) return clock(iso);
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** The line under the name: "You: …", in a team or group chat "Jithin: …", else just the words. */
export function lastLine(r: ChatRow) {
  if (!r.last) return 'No messages yet';
  const who = r.last.mine ? 'You: ' : r.group !== 'player' ? `${r.last.senderName.split(' ')[0]}: ` : '';
  return who + r.last.text;
}

/** The buttons at the top of Messages. */
export type ChatTab = 'all' | ChatRow['group'];

export const inGroup = (rows: ChatRow[], group: ChatTab, q = '') => {
  const s = q.trim().toLowerCase();
  return rows.filter((r) => (group === 'all' || r.group === group) && (!s || r.title.toLowerCase().includes(s)));
};
export const unreadIn = (rows: ChatRow[], group: ChatTab) => inGroup(rows, group).reduce((n, r) => n + r.unread, 0);
