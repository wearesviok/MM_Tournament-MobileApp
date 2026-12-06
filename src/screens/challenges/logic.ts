import { USE_MOCKS } from '@/api/config';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import type { Challenge, ChallengeStatus, OpponentState, RankedTeam } from '@/services/challenges';

/** Pure helpers for the Challenges page (unit-tested in __tests__/challenges.test.ts). */

export type DateRange = 'any' | 'next7' | 'month' | 'past30';
/** `sports` undefined = the player's own sports (default); set only when they change it. */
export type ChallengeQuery = { q?: string; sports?: string[]; level?: SkillLevel; date?: DateRange; status?: Exclude<ChallengeStatus, 'pending'> };

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dateBounds(r: DateRange | undefined, now = new Date()): { from?: string; to?: string } {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = (n: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n);
  switch (r) {
    case 'next7':
      return { from: day(t), to: day(add(6)) };
    case 'month':
      return { from: day(new Date(t.getFullYear(), t.getMonth(), 1)), to: day(new Date(t.getFullYear(), t.getMonth() + 1, 0)) };
    case 'past30':
      return { from: day(add(-30)), to: day(t) };
    default:
      return {};
  }
}

/** "Upcoming" covers accepted and still-pending challenges. */
const statusMatches = (c: Challenge, s?: ChallengeQuery['status']) => !s || (s === 'upcoming' ? c.status === 'upcoming' || c.status === 'pending' : c.status === s);

/** Search by title, sport, team name, opponent name and location; then filters (AND). */
export function filterChallenges(list: Challenge[], query: ChallengeQuery, sportName: (id: string) => string = (id) => id, now = new Date()): Challenge[] {
  const q = query.q?.trim().toLowerCase();
  const { from, to } = dateBounds(query.date, now);
  return list.filter((c) => {
    if (q) {
      const hay = [c.title, c.sport, sportName(c.sport), c.challenger.name, c.opponent?.name ?? '', c.venue.name, c.venue.area].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (query.sports && !query.sports.includes(c.sport)) return false;
    if (query.level && c.level !== query.level) return false;
    if (from && c.date < from) return false;
    if (to && c.date > to) return false;
    return statusMatches(c, query.status);
  });
}

/** Text, level, date or status switch the page to results. The sport choice only narrows what's shown. */
export const isSearching = (q: ChallengeQuery) => !!(q.q?.trim() || q.level || (q.date && q.date !== 'any') || q.status);

export type RematchState = 'available' | 'pending' | 'hidden';

/**
 * Rematch is hidden when the opponent no longer exists or has blocked the
 * player; "pending" when a challenge against that opponent is already waiting.
 */
export function rematchState(c: Challenge, all: Challenge[], opponents: Record<string, OpponentState>): RematchState {
  const target = opponentOf(c);
  if (!target) return 'hidden';
  const st = opponents[target.id];
  if (st && (!st.exists || st.blockedMe)) return 'hidden';
  const pending = all.some((x) => x.mine && x.status === 'pending' && opponentOf(x)?.id === target.id);
  return pending ? 'pending' : 'available';
}

/** The player's own sides (their teams + themselves). Phase 2: from the session. */
export const MY_SIDE_IDS = new Set(['me', 'team-strikers', 'team-vyttila-fc', 'team-infopark-xi']);

/**
 * The other side of one of my challenges. The server's `mySide` wins. Without it, mock data uses
 * MY_SIDE_IDS; API data (where those ids mean nothing) treats the challenger as me only when it's mine.
 */
export function opponentOf(c: Challenge) {
  if (c.mySide) return c.mySide === 'challenger' ? c.opponent : c.challenger;
  if (USE_MOCKS) return MY_SIDE_IDS.has(c.challenger.id) ? c.opponent : c.challenger;
  return c.mine ? c.opponent : c.challenger;
}

export type ChallengeAction = 'respond' | 'report' | 'awaiting' | 'disputed';

/** What the My Challenges row under a card offers: respond > disputed > awaiting > report > nothing. */
export function challengeActions(c: Challenge): ChallengeAction | null {
  if (c.canRespond) return 'respond';
  if (c.resultState === 'disputed') return 'disputed';
  if (c.resultState === 'awaiting-opponent') return 'awaiting';
  if (c.canReport) return 'report';
  return null;
}

/**
 * Recommended teams in the selected sports (default: the player's sports), never
 * their own teams; ranked by skill closeness (same level first; sports without a
 * level of theirs come after), then distance, then name.
 */
export function rankTeams(teams: RankedTeam[], skills: { sport: string; level: SkillLevel }[], myTeamIds: Set<string>, sports?: string[]): RankedTeam[] {
  const lvl = (l: SkillLevel) => SKILL_LEVELS.findIndex((x) => x.id === l);
  const mine = new Map(skills.map((s) => [s.sport, s.level]));
  const wanted = new Set(sports ?? [...mine.keys()]);
  const gap = (t: RankedTeam) => (mine.has(t.sport) ? Math.abs(lvl(t.level) - lvl(mine.get(t.sport)!)) : 9);
  return teams
    .filter((t) => wanted.has(t.sport) && !myTeamIds.has(t.id))
    .map((t) => ({ t, gap: gap(t) }))
    .sort((a, b) => a.gap - b.gap || (a.t.distanceKm ?? 0) - (b.t.distanceKm ?? 0) || a.t.name.localeCompare(b.t.name))
    .map((x) => x.t);
}

/** Read / write the search state from the URL query. */
export function queryFromParams(p: Record<string, string | string[] | undefined>): ChallengeQuery {
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]![0] : (p[k] as string | undefined)) || undefined;
  const level = one('level');
  const date = one('date');
  const status = one('status');
  const sports = one('sports');
  return {
    q: one('q'),
    sports: sports !== undefined ? sports.split(',').filter(Boolean) : undefined,
    level: SKILL_LEVELS.some((l) => l.id === level) ? (level as SkillLevel) : undefined,
    date: ['any', 'next7', 'month', 'past30'].includes(date ?? '') ? (date as DateRange) : undefined,
    status: ['open', 'upcoming', 'completed'].includes(status ?? '') ? (status as ChallengeQuery['status']) : undefined,
  };
}
