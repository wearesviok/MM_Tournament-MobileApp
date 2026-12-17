import type { TournamentEntry } from './lists';
import { inOrder, winStreaks } from './performance';
import type { AccountRecord, DatedItem, DayKey } from './report';

/**
 * Achievements & Awards, all worked out from official tournament finishes and verified results. Nothing is stored, so a
 * corrected result can add or remove one. The Awards card on My Account counts exactly the awards listed here.
 */

export type AwardKind = 'trophy' | 'silver' | 'bronze' | 'mvp';
export type Award = DatedItem & {
  kind: AwardKind;
  sport: string;
  /** Tournament name, or the opponent for a Player of the Match award. */
  name: string;
  tournamentId?: string;
  challengeId?: string;
};

/** Winner → trophy, second → silver, third → bronze. Other finishes are no award. */
export const tournamentAwards = (entries: TournamentEntry[]): Award[] =>
  entries
    .filter((e) => e.status === 'completed' && (e.place === 1 || e.place === 2 || e.place === 3))
    .map((e) => ({
      id: `t-${e.id}`,
      date: e.endDate,
      kind: e.place === 1 ? ('trophy' as const) : e.place === 2 ? ('silver' as const) : ('bronze' as const),
      sport: e.sport,
      name: e.name,
      tournamentId: e.tournamentId,
    }));
export const mvpAwards = (rec: Pick<AccountRecord, 'matches'>): Award[] =>
  inOrder({ matches: rec.matches, upcoming: [], tournaments: [], awards: [] })
    .filter((m) => m.playerOfMatch)
    .map((m) => ({ id: `m-${m.id}`, date: m.date, kind: 'mvp' as const, sport: m.sport, name: m.opponent, challengeId: m.challengeId }));

/** Newest first. */
export const allAwards = (rec: Pick<AccountRecord, 'matches'>, entries: TournamentEntry[]): Award[] =>
  [...tournamentAwards(entries), ...mvpAwards(rec)].sort((a, b) => b.date.localeCompare(a.date));
export const awardCounts = (list: Award[], upTo?: DayKey) => {
  const a = upTo ? list.filter((x) => x.date <= upTo) : list;
  return { trophies: a.filter((x) => x.kind === 'trophy').length, medals: a.filter((x) => x.kind === 'silver' || x.kind === 'bronze').length, mvp: a.filter((x) => x.kind === 'mvp').length };
};

// ---------- badges ----------
export const ON_FIRE_WINS = 6;
export const HALF_CENTURY = 50;
export type BadgeId = 'onFire' | 'captain' | 'halfCentury';
export type PlayerBadge = { id: BadgeId; earned: boolean; /** How far along, for the badges that count something. */ have: number; need: number };
/** `leads`: the player is captain or admin of at least one team. */
export function playerBadges(rec: AccountRecord, leads: boolean): PlayerBadge[] {
  const played = inOrder(rec).length;
  const { best } = winStreaks(rec);
  return [
    { id: 'onFire', earned: best >= ON_FIRE_WINS, have: Math.min(best, ON_FIRE_WINS), need: ON_FIRE_WINS },
    { id: 'captain', earned: leads, have: leads ? 1 : 0, need: 1 },
    { id: 'halfCentury', earned: played >= HALF_CENTURY, have: Math.min(played, HALF_CENTURY), need: HALF_CENTURY },
  ];
}

// ---------- milestones ----------
export const MILESTONE_STEPS = [10, 25, 50, 100, 250] as const;
/** The step being worked towards; past the last one it stays at the last, complete. */
export const nextStep = (n: number) => MILESTONE_STEPS.find((x) => x > n) ?? MILESTONE_STEPS.at(-1)!;
export type Milestone = { id: 'played' | 'won'; have: number; step: number };
export function milestones(rec: AccountRecord): Milestone[] {
  const ms = inOrder(rec);
  const won = ms.filter((m) => m.outcome === 'won').length;
  return [
    { id: 'played', have: ms.length, step: nextStep(ms.length) },
    { id: 'won', have: won, step: nextStep(won) },
  ];
}
