import type { TeamStatus } from '@/services/challengeLifecycle';
import type { AccountRecord, PlayerMatch } from './report';
import { counts } from './report';

/** My Challenges: how the player's challenges fall into the four tabs. Same states as the Challenge tab. Pure. */
export type ChallengeLike = { id: string; status: TeamStatus; direction: 'sent' | 'received'; createdAt: number; date: string; time: string };

export type ChallengeTab = 'pending' | 'created' | 'accepted' | 'history';
export const CHALLENGE_TABS: ChallengeTab[] = ['pending', 'created', 'accepted', 'history'];

/** Received and not answered yet. */
export const toAnswer = (r: Pick<ChallengeLike, 'status' | 'direction'>) => r.status === 'pending' && r.direction === 'received';

const CLOSED: TeamStatus[] = ['withdrawn', 'removed', 'cancelled', 'forfeit'];
/**
 * Pending: received ones to answer, then results waiting for the player. Created: sent ones (waiting, expired, declined).
 * Accepted: agreed and not finished. History `closed`: ended without a result (finished matches come from the record).
 */
export function challengeTabs<R extends ChallengeLike>(rows: R[], resultNeedsMe: (r: R) => boolean) {
  const soonest = (a: R, b: R) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
  const newest = (a: R, b: R) => b.createdAt - a.createdAt;
  const results = rows.filter((r) => r.status === 'result_pending' && resultNeedsMe(r)).sort(soonest);
  return {
    answer: rows.filter(toAnswer).sort(newest),
    results,
    created: rows.filter((r) => r.direction === 'sent' && (r.status === 'pending' || r.status === 'expired' || r.status === 'declined')).sort(newest),
    accepted: rows.filter((r) => ['accepted', 'match_day', 'live', 'result_pending', 'awaiting_confirm', 'disputed'].includes(r.status) && !results.includes(r)).sort(soonest),
    closed: rows.filter((r) => CLOSED.includes(r.status) || (r.direction === 'received' && (r.status === 'expired' || r.status === 'declined'))).sort((a, b) => soonest(b, a)),
  };
}

/** Finished challenge matches, newest first: the very matches the My Challenges card counts. */
export const challengeResults = (rec: AccountRecord): PlayerMatch[] =>
  rec.matches.filter((m) => counts(m) && m.source === 'challenge').sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));

/** The row above mine, mine, and the one below. Empty when I'm not ranked. */
export function aroundMe<T extends { mine: boolean }>(rows: T[]): T[] {
  const i = rows.findIndex((r) => r.mine);
  return i < 0 ? [] : rows.slice(Math.max(0, i - 1), i + 2);
}
