import type { CardBucket } from '@/services/challengeLifecycle';
import { ch } from '@/theme';

/**
 * The one status → colour map for My challenges: the card's status filters (off / on), the status
 * words on each card, and the matching pills and filter chips on the My challenges page.
 */
export type StatusTone = { tint: string; edge: string; text: string; fill: string; onFill: string };
export const TONES: Record<CardBucket, StatusTone> = {
  pending: { tint: ch.yellowTint, edge: ch.yellowEdge, text: ch.yellowText, fill: ch.yellowFill, onFill: ch.navy },
  matchday: { tint: ch.navyTint, edge: ch.navyEdge, text: ch.navy, fill: ch.navy, onFill: ch.neon },
  upcoming: { tint: ch.greenTint, edge: ch.greenEdge, text: ch.greenText, fill: ch.greenText, onFill: ch.white },
};

/** Status word on a card (plain coloured text). */
export type StatusWord = 'Reply needed' | 'Waiting' | 'Today' | 'Live' | 'Accepted';
export const WORD_COLOR: Record<StatusWord, string> = {
  'Reply needed': ch.wordReply,
  Waiting: ch.wordWaiting,
  Today: ch.navy,
  Live: ch.navy,
  Accepted: ch.wordAccepted,
};
