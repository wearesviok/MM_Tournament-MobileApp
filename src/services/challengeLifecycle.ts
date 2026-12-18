import { lowerWins, matchMins, scoreUnit } from '@/config/challengeSports';

/**
 * Team challenge lifecycle (owner spec, Dec 2026):
 *   pending → accepted → match_day → result_pending → completed (won | lost | draw)
 * Side states: awaiting_confirm (we entered, their captain to confirm) · disputed (admin reviews) ·
 * withdrawn (removed by the sender) · declined · cancelled (both agreed) · expired · forfeit.
 * Only `completed` (both captains, or auto-confirmed) counts for points and the Sports Passport.
 * Pure functions so the server can run the same rules (TODO(api): server-side scheduler).
 */
export type TeamStatus =
  | 'pending'
  | 'accepted'
  | 'match_day'
  | 'live'
  | 'result_pending'
  | 'awaiting_confirm'
  | 'disputed'
  | 'completed'
  | 'withdrawn'
  | 'removed'
  | 'declined'
  | 'cancelled'
  | 'expired'
  | 'forfeit';
export type Outcome = 'won' | 'lost' | 'draw';
/** Always from the player's side: `us` = the player's team. */
export type Score = { us: number; them: number };

/** Timers. Change here. */
export const LIFECYCLE = {
  /** A pending challenge not answered within this many hours (or before match time) expires. */
  pendingExpiryHours: 48,
  /** No reply to an entered result within this many hours = confirmed automatically. */
  confirmWindowHours: 24,
};
/** Challenge points per verified result. Change here. */
export const POINTS: Record<Outcome, number> = { won: 30, draw: 10, lost: -10 };

export type LifeRow = {
  status: TeamStatus;
  sport: string;
  date: string; // yyyy-mm-dd
  time: string; // "07:00"
  createdAt: number;
  score?: Score;
  /** Who entered the result: our captain or theirs. */
  enteredBy?: 'us' | 'them';
  resultAt?: number;
  outcome?: Outcome;
  points?: number;
  verified?: 'both' | 'auto';
  /** Challenge points at stake (shown on Challenge details): +win / −loss. Defaults: POINTS. */
  pointsWin?: number;
  pointsLoss?: number;
  closedAt?: number;
  /** Player challenge: accepted, but this side still has to confirm the match is on. */
  needsConfirm?: 'us' | 'them';
};

const HOUR = 3600000;
export const matchStart = (r: Pick<LifeRow, 'date' | 'time'>) => {
  const [y, m, d] = r.date.split('-').map(Number);
  const [hh, mm] = r.time.split(':').map(Number);
  return new Date(y!, m! - 1, d!, hh, mm).getTime();
};
const midnightOf = (r: Pick<LifeRow, 'date'>) => {
  const [y, m, d] = r.date.split('-').map(Number);
  return new Date(y!, m! - 1, d!).getTime();
};

export function outcomeOf(score: Score, sport: string): Outcome {
  if (score.us === score.them) return 'draw';
  const usAhead = lowerWins(sport) ? score.us < score.them : score.us > score.them;
  return usAhead ? 'won' : 'lost';
}
const UNIT_WORD: Record<string, [string, string]> = { runs: ['run', 'runs'], goals: ['goal', 'goals'], sets: ['set', 'sets'], time: ['min', 'min'] };
/** "won by 7 runs" / "lost by 1 goal" / "Draw" (the subject is added by the caller). */
export function marginText(score: Score, sport: string): string {
  const o = outcomeOf(score, sport);
  if (o === 'draw') return 'Draw';
  const n = Math.abs(score.us - score.them);
  const [one, many] = UNIT_WORD[scoreUnit(sport)] ?? ['', ''];
  return `${o} by ${n} ${n === 1 ? one : many}`.trim();
}

/** Completes a row from its score (confirmed by both captains, or automatically). */
export function complete<R extends LifeRow>(r: R, verified: 'both' | 'auto', at = Date.now()): R {
  if (!r.score) return r;
  const outcome = outcomeOf(r.score, r.sport);
  const points = outcome === 'won' ? (r.pointsWin ?? POINTS.won) : outcome === 'lost' ? -(r.pointsLoss ?? -POINTS.lost) : POINTS.draw;
  return { ...r, status: 'completed', outcome, points, verified, closedAt: at };
}

/**
 * Time-based changes, applied until nothing changes:
 *  pending → expired (48 h unanswered, or match time reached) · accepted → match_day (00:00 on
 *  the match date) · accepted / match_day → result_pending (start + match length passed) ·
 *  an entered result with no reply in 24 h → completed (auto-confirmed).
 */
export function advance<R extends LifeRow>(r: R, now = Date.now()): R {
  let cur = r;
  for (let i = 0; i < 4; i++) {
    const next = step(cur, now);
    if (next === cur) return cur;
    cur = next;
  }
  return cur;
}
function step<R extends LifeRow>(r: R, now: number): R {
  // Fitness: accepted → Live from 00:00 on the start day (ends with the challenge; TODO(api): end + verify).
  if (r.sport === 'fitness') {
    if (r.status === 'pending') return now - r.createdAt > LIFECYCLE.pendingExpiryHours * HOUR ? { ...r, status: 'expired', closedAt: now } : r;
    return r.status === 'accepted' && now >= midnightOf(r) ? { ...r, status: 'live' } : r;
  }
  const start = matchStart(r);
  const end = start + matchMins(r.sport) * 60000;
  switch (r.status) {
    case 'pending':
      return now >= start || now - r.createdAt > LIFECYCLE.pendingExpiryHours * HOUR ? { ...r, status: 'expired', closedAt: Math.min(now, start) } : r;
    case 'accepted':
      // Never confirmed by the start: the match was not on, so no result is asked for.
      if (r.needsConfirm) return now >= start ? { ...r, status: 'expired', closedAt: start } : r;
      if (now >= end) return { ...r, status: 'result_pending' };
      return now >= midnightOf(r) ? { ...r, status: 'match_day' } : r;
    case 'match_day':
      return now >= end ? { ...r, status: 'result_pending' } : r;
    case 'awaiting_confirm':
    case 'result_pending':
      return r.score && r.resultAt && now - r.resultAt > LIFECYCLE.confirmWindowHours * HOUR ? complete(r, 'auto', now) : r;
    default:
      return r;
  }
}

/** Team challenge page filters. Closed states (withdrawn … forfeit) never show there. */
export type PageBucket = 'pending' | 'upcoming' | 'results' | 'completed';
export function pageBucket(s: TeamStatus): PageBucket | null {
  if (s === 'pending') return 'pending';
  if (s === 'accepted' || s === 'match_day' || s === 'live') return 'upcoming';
  if (s === 'result_pending' || s === 'awaiting_confirm' || s === 'disputed') return 'results';
  if (s === 'completed') return 'completed';
  return null;
}
/** Profile → Challenge history filters ("active" = pending / results: shown under All only). */
export type HistoryBucket = 'upcoming' | 'completed' | 'withdrawn' | 'cancelled' | 'expired' | 'forfeit' | 'active';
export function historyBucket(s: TeamStatus): HistoryBucket {
  if (s === 'accepted' || s === 'match_day' || s === 'live') return 'upcoming';
  if (s === 'completed') return 'completed';
  if (s === 'withdrawn' || s === 'removed' || s === 'declined') return 'withdrawn';
  if (s === 'cancelled' || s === 'expired' || s === 'forfeit') return s;
  return 'active';
}

/**
 * Challenges page → My challenges card (owner spec, Dec 2026): Pending · Matchday (today, or a
 * live fitness challenge) · Upcoming (accepted, a later day). Everything else: History only
 * (results that need the player show in the "Results need you" banner).
 */
export type CardBucket = 'pending' | 'matchday' | 'upcoming';
export function cardBucket(r: Pick<LifeRow, 'status' | 'date'>, today: string): CardBucket | null {
  if (r.status === 'pending') return 'pending';
  if (r.status === 'match_day' || r.status === 'live') return 'matchday';
  if (r.status === 'accepted') return r.date <= today ? 'matchday' : 'upcoming';
  return null;
}
