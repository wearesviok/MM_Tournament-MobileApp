import type { ChatRow } from '@/squad/types';

/** Today "6:42 PM" · yesterday "Yesterday" · this week "Mon" · older "14 Dec". */
export function chatTime(iso: string, now = new Date()) {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86_400_000);
  if (days <= 0) return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** The line under the name: "You: …", in a team chat "Jithin: …", else just the words. */
export function lastLine(r: ChatRow) {
  if (!r.last) return 'No messages yet';
  const who = r.last.mine ? 'You: ' : r.group === 'team' ? `${r.last.senderName.split(' ')[0]}: ` : '';
  return who + r.last.text;
}

/** The buttons at the top of Messages. */
export type ChatTab = 'all' | ChatRow['group'];

export const inGroup = (rows: ChatRow[], group: ChatTab, q = '') => {
  const s = q.trim().toLowerCase();
  return rows.filter((r) => (group === 'all' || r.group === group) && (!s || r.title.toLowerCase().includes(s)));
};
export const unreadIn = (rows: ChatRow[], group: ChatTab) => inGroup(rows, group).reduce((n, r) => n + r.unread, 0);
