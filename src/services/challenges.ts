import type { SkillLevel } from '@/components/ui/SkillLevel';
import { tournamentApi } from '@/api/client';
import { CORE_SPORTS } from '@/data/types';
import { NotConnectedError } from './notConnected';
import { getMyTeams, type LatLng, type MyTeam } from './tournaments';

/**
 * Challenges service (friendlies between teams / players), from the tournament server.
 * The one-tap sheet actions at the bottom have no screen yet and still throw `NotConnectedError`.
 */

export type ChallengeStatus = 'open' | 'upcoming' | 'pending' | 'completed';
export type Side = { id: string; name: string; initials: string; color: string; kind: 'team' | 'player' };
export type Challenge = {
  id: string;
  title: string;
  sport: string;
  format: string;
  level: SkillLevel;
  status: ChallengeStatus;
  date: string; // yyyy-mm-dd
  time: string; // "17:30"
  venue: { name: string; area: string; lat: number; lng: number };
  /** Who issued it. */
  challenger: Side;
  /** Who it's against (open challenges have none yet). */
  opponent?: Side;
  /** True when the signed-in player's team is one of the two sides. */
  mine: boolean;
  /** Completed only, from the player's side. */
  result?: { outcome: 'win' | 'loss' | 'draw'; score?: string };
  /** Set on a challenge created as a rematch. */
  rematchOf?: string;
};

export type ExploreTeam = {
  id: string;
  name: string;
  initials: string;
  color: string;
  sport: string;
  level: SkillLevel;
  members: number;
  area: string;
  lat: number;
  lng: number;
  /** Logo URL; without one the app draws an initials badge. */
  logo?: string;
};
export type RankedTeam = ExploreTeam & { distanceKm?: number };

/** Opponent state used for rematch eligibility (exists / has blocked me). */
export type OpponentState = { exists: boolean; blockedMe: boolean };

/** A list that is empty when signed out or offline. */
const list = <T>(path: string, query?: Record<string, string | number | undefined>): Promise<T[]> => tournamentApi.get<T[]>(path, { query }).catch(() => []);

/** All challenges the player can see (open ones + their own). */
export const listChallenges = () => list<Challenge>('/challenges');

/** Completed, newest first. */
export const myHistory = (limit?: number) => list<Challenge>('/me/challenges/recent', { limit });

/** Active: accepted (upcoming) + sent / received (pending). */
export const myActive = () => list<Challenge>('/me/challenges', { status: 'upcoming,pending' });

/** The server has no list of who has blocked whom: a rematch it refuses says why. */
export async function opponentStates(): Promise<Record<string, OpponentState>> {
  return {};
}

/** Teams directory near the player (recommendations are ranked client-side by `rankTeams`). */
export const teamDirectory = (centre?: LatLng) => list<RankedTeam>('/teams/recommended', { lat: centre?.lat, lng: centre?.lng });

/** Grounds to pick from. */
export const listGrounds = () => list<Ground>('/grounds');

/** The player's teams (excluded from recommendations; used as "Challenge as"). */
export async function myTeams(sport?: string): Promise<MyTeam[]> {
  const sports = sport ? [sport] : [...CORE_SPORTS];
  return (await Promise.all(sports.map((s) => getMyTeams(s)))).flat();
}

export type NewChallenge = {
  sport: string;
  format: string;
  level: SkillLevel;
  date: string;
  time: string;
  venue: Challenge['venue'];
  asTeamId?: string;
  opponent: Side;
  note?: string;
  rematchOf?: string;
};

/** Sends a challenge (pending until the opponent accepts). */
export async function createChallenge({ opponent, venue, ...rest }: NewChallenge): Promise<Challenge> {
  return tournamentApi.post<Challenge>('/challenges', {
    ...rest,
    venue: { name: venue.name, area: venue.area, lat: venue.lat, lng: venue.lng },
    opponent: { kind: opponent.kind, id: opponent.id },
  });
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  return tournamentApi.get<Challenge>(`/challenges/${encodeURIComponent(id)}`).catch(() => null);
}

// ── Challenges hub (owner spec, Dec 2026) ─────────────────────────────────
// TODO(api): GET /me/challenges/hub?lat&lng  ·  POST /challenges/:id/accept
//            POST /challenges/:id/result/confirm  ·  POST /challenges/open/:id/take
//            DELETE /challenges/:id (undo within 5 s)

/** What is played. "Open" is NOT a type: it is `visibility: 'open'` on a Team or Player challenge. */
export type ChallengeKind = 'team' | 'player' | 'fitness';
/** direct = sent to one opponent · open = posted publicly, the first to accept gets it. */
export type Visibility = 'direct' | 'open';
/** The four choices on the sheet's type switch (Open maps to visibility). */
export type SheetType = 'team' | 'player' | 'open' | 'fitness';

/** Fitness: Solo, Couple (two partners share one goal) or Group, with a leaderboard. */
export type FitnessFormat = 'solo' | 'couple' | 'group';
/** Couple: one combined total, or both partners must hit the goal every day. */
export type CoupleMode = 'combined' | 'both-daily';
/** How progress is proved: a connected fitness app, a photo, or the partner confirming. */
export type ProofSource = 'app' | 'photo' | 'partner';
export type FitnessGoal = { id: string; label: string; metric: 'steps' | 'km' | 'minutes'; target: number; per: 'day' | 'total'; days: number };
export type FitnessSpec = { format: FitnessFormat; goal: FitnessGoal; coupleMode?: CoupleMode; proof: ProofSource[] };
export type LeaderboardRow = { id: string; name: string; initials: string; progress: number; me?: boolean };

/**
 * Team and Player results need both sides to sign off (the two captains for Team).
 * Only then does the result go to both players' verified Sports Passports.
 */
export type SignOff = { mine: boolean; theirs: boolean };
export const resultIsVerified = (s: SignOff) => s.mine && s.theirs;

export type Ground = Challenge['venue'] & { id: string };
/** Grounds seen so far, to look one up by id. */
export const GROUNDS: Ground[] = [];

export type LastMatch = { outcome: 'win' | 'loss' | 'draw'; score?: string; date: string; time: string; groundId: string; format: string };
/** Someone the player has played (team or player), with the last match's settings for a 2-tap rematch. */
export type RecentOpponent = {
  id: string;
  name: string;
  /** Short name under the badge. */
  short: string;
  initials: string;
  kind: 'team' | 'player';
  sport: string;
  /** Player challenges show each player's rating and record. */
  rating?: number;
  record?: string;
  /** Missing for someone the player hasn't played yet (picked via "+ Find"). */
  last?: LastMatch;
};
export type NeedsYouItem = { id: string; kind: 'incoming' | 'confirm-result'; text: string; action: 'Accept' | 'Confirm'; opponentId: string };
export type OpenNearby = {
  id: string;
  kind: 'team' | 'player';
  sport: string;
  title: string;
  date: string;
  time: string;
  place: string;
  area: string;
  lat: number;
  lng: number;
  byName: string;
  distanceKm?: number;
};
export type ChallengeHub = { needsYou: NeedsYouItem[]; opponents: RecentOpponent[]; openNearby: OpenNearby[]; openTotal: number };

export type ChallengeDraft = {
  type: SheetType;
  /** Open only: is it a Team or a Player challenge. */
  openKind?: 'team' | 'player';
  opponentId?: string;
  sport: string;
  date: string;
  time: string;
  groundId: string;
  /** Team only: invite the squad from the last match against this opponent. */
  inviteLastSquad: boolean;
  fitness?: FitnessSpec;
  rematchOf?: string;
};
/** Draft → stored shape: kind + visibility (Open is a flag, not a type). */
export const draftKind = (d: Pick<ChallengeDraft, 'type' | 'openKind'>): { kind: ChallengeKind; visibility: Visibility } =>
  d.type === 'open' ? { kind: d.openKind ?? 'team', visibility: 'open' } : { kind: d.type, visibility: 'direct' };

export const FITNESS_GOALS: FitnessGoal[] = [
  { id: 'steps-10k', label: '10k steps a day · 7 days', metric: 'steps', target: 10000, per: 'day', days: 7 },
  { id: 'run-50', label: 'Run 50 km · 14 days', metric: 'km', target: 50, per: 'total', days: 14 },
  { id: 'move-30', label: '30 min workout a day · 21 days', metric: 'minutes', target: 30, per: 'day', days: 21 },
];

/** Everything the Challenges page needs in one call; open challenges nearest first. */
export async function getChallengeHub(centre?: LatLng): Promise<ChallengeHub> {
  void centre;
  return { needsYou: [], opponents: [], openNearby: [], openTotal: 0 };
}

/** One tap books the player into an open challenge (first to accept gets it). */
export async function takeOpen(id: string): Promise<OpenNearby | undefined> {
  void id;
  throw new NotConnectedError();
}
export async function releaseOpen(o: OpenNearby): Promise<void> {
  void o;
  throw new NotConnectedError();
}

/** Sends (or posts, when Open) a challenge. Undo within the toast calls `cancelChallenge`. */
export async function sendChallenge(d: ChallengeDraft): Promise<string> {
  void d;
  throw new NotConnectedError();
}
export async function cancelChallenge(id: string): Promise<void> {
  void id;
  throw new NotConnectedError();
}

/** Nearby teams + players to pick as a new opponent (the "+ Find" circle). */
export async function findOpponents(): Promise<RecentOpponent[]> {
  return [];
}
