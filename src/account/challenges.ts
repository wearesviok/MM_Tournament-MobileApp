import type { TeamStatus } from '@/services/challengeLifecycle';
import type { AccountRecord, PlayerMatch } from './report';
import { counts } from './report';

/** My Challenges: how the player's challenges fall into the page's sections. Same states as the Challenge tab. Pure. */
export type ChallengeLike = { id: string; status: TeamStatus; direction: 'sent' | 'received'; createdAt: number; date: string; time: string };

/** Received and not answered yet. */
export const toAnswer = (r: Pick<ChallengeLike, 'status' | 'direction'>) => r.status === 'pending' && r.direction === 'received';

const COMING: TeamStatus[] = ['accepted', 'match_day', 'live'];
const CHECKING: TeamStatus[] = ['result_pending', 'awaiting_confirm', 'disputed'];
const CLOSED: TeamStatus[] = ['withdrawn', 'removed', 'cancelled', 'forfeit', 'expired', 'declined'];
/**
 * One page, every challenge in one section; finished matches come from the record instead.
 * Answer and results: this player can act. Waiting: someone else has to answer, or a result is being settled.
 * `mayAct`: captain or admin of the team (or the player's own challenge).
 */
export function challengeSections<R extends ChallengeLike>(rows: R[], mayAct: (r: R) => boolean) {
  const soonest = (a: R, b: R) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
  const newest = (a: R, b: R) => b.createdAt - a.createdAt;
  const answer = rows.filter((r) => toAnswer(r) && mayAct(r)).sort(newest);
  const results = rows.filter((r) => r.status === 'result_pending' && mayAct(r)).sort(soonest);
  return {
    coming: rows.filter((r) => COMING.includes(r.status)).sort(soonest),
    answer,
    results,
    waiting: rows.filter((r) => (r.status === 'pending' && !answer.includes(r)) || (CHECKING.includes(r.status) && !results.includes(r))).sort(soonest),
    closed: rows.filter((r) => CLOSED.includes(r.status)).sort((a, b) => soonest(b, a)),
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
