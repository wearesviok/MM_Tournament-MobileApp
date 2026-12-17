import type Ionicons from '@expo/vector-icons/Ionicons';
import type { SupportStatus, SupportTopic } from '@/organise/types';

/** Shown under "Help & support". Change it here when the promise changes. */
export const SUPPORT_REPLY_TIME = 'We usually reply within 1 working day';

export const SUPPORT_LIMITS = {
  messageMax: 1000,
  photosMax: 3,
  photoBytes: 5 * 1024 * 1024,
  photoTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as readonly string[],
  /** New requests per user per hour. */
  perHour: 5,
} as const;

type Icon = keyof typeof Ionicons.glyphMap;
export const SUPPORT_TOPICS: readonly { id: SupportTopic; title: string; line: string; icon: Icon }[] = [
  { id: 'general', title: 'General inquiry', line: 'Ask us anything about Mera Maidaan', icon: 'chatbubble-ellipses-outline' },
  { id: 'problem', title: 'Report a problem', line: 'Something in the app isn’t working', icon: 'bug-outline' },
  { id: 'payment', title: 'Payments & refunds', line: 'Entry fees, prizes and payouts', icon: 'card-outline' },
  { id: 'tournament', title: 'Tournaments & matches', line: 'Registration, fixtures and results', icon: 'trophy-outline' },
  { id: 'account', title: 'Account & verification', line: 'Login, profile and organisation', icon: 'person-circle-outline' },
];
export const SUPPORT_TOPIC_IDS = SUPPORT_TOPICS.map((t) => t.id);
export const topicOf = (id: SupportTopic) => SUPPORT_TOPICS.find((t) => t.id === id) ?? SUPPORT_TOPICS[0]!;

/** Status pills: always a word, never colour alone. */
export const SUPPORT_STATUS: Record<SupportStatus, { label: string; bg: string; fg: string }> = {
  sent: { label: 'Sent', bg: '#FFF4DB', fg: '#9A5B00' },
  replied: { label: 'Replied', bg: '#E9EFFD', fg: '#2350B8' },
  closed: { label: 'Closed', bg: '#F1F4FA', fg: '#5B6A94' },
};

/** The first non-empty line of a message, for titles and notifications. */
export const firstLine = (body: string, max = 90) => {
  const line =
    body
      .split('\n')
      .find((l) => l.trim())
      ?.trim() ?? '';
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
};
