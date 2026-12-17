import { SQUAD_LIMITS, type Availability, type SquadCategory, type SquadRole, type SquadSkill } from '@/config/squad';
import type {
  InvitationStatus,
  JoinRequestStatus,
  MatchResultInput,
  MessagePermission,
  ProfileVisibility,
  Recruitment,
  ReportReason,
  SquadLocation,
  SquadStatus,
  SquadVisibility,
  UserAvatar,
} from '../types';
import { SquadError } from './errors';

/**
 * The Squad backend's tables, in memory. Mirrors docs/squad/migrations/0001_squad.sql one-to-one, including the
 * constraints the database enforces (unique keys, the 5-squad limit, the 3-sport limit and capacity), so the rules
 * hold even if a service method forgets a check. Writes go through the guarded `insert*` / `activate*` helpers.
 */

export type UserRow = {
  id: string;
  name: string;
  location: SquadLocation;
  availability: Availability;
  lastActiveAt: number;
  privacy: { profile: ProfileVisibility; messages: MessagePermission; showStats: boolean };
  /** Badge: photo (256 px) → built-in icon → initials on the name colour. See config NAME_COLORS / AVATAR_ICONS. */
  avatar: UserAvatar;
  /** Under 18 (from the account's date of birth, which never reaches this module). */
  minor: boolean;
  createdAt: number;
};
export type PlayerSportRow = { userId: string; sport: string; position: string; skill: SquadSkill; createdAt: number };
export type SquadRow = {
  id: string;
  name: string;
  logo: string | null;
  color: string;
  sport: string;
  category: SquadCategory;
  location: SquadLocation;
  description: string;
  maxMembers: number;
  visibility: SquadVisibility;
  /** Admin's preference; the effective value is off while the squad is full. */
  lookingForPlayers: boolean;
  recruitment: Recruitment;
  requiresApproval: boolean;
  requiredPositions: { position: string; count: number }[];
  status: SquadStatus;
  createdBy: string;
  conversationId: string | null;
  createdAt: number;
  updatedAt: number;
  archivedAt: number | null;
};
/** One row per (squad, user) — UNIQUE (squad_id, user_id). Leaving keeps the row with status left/removed. */
export type MemberRow = {
  squadId: string;
  userId: string;
  role: SquadRole;
  position: string | null;
  status: 'active' | 'left' | 'removed';
  source: 'creator' | 'invitation' | 'request' | 'link';
  joinedAt: number;
  leftAt: number | null;
};
export type InvitationRow = {
  id: string;
  squadId: string;
  userId: string;
  invitedBy: string;
  position: string | null;
  message: string | null;
  status: InvitationStatus;
  createdAt: number;
  expiresAt: number;
  respondedAt: number | null;
};
export type JoinRequestRow = {
  id: string;
  squadId: string;
  userId: string;
  position: string | null;
  via: 'request' | 'link';
  linkId: string | null;
  status: JoinRequestStatus;
  createdAt: number;
  decidedBy: string | null;
  decidedAt: number | null;
};
export type LinkRow = {
  id: string;
  squadId: string;
  token: string;
  createdBy: string;
  expiresAt: number | null;
  maxUses: number | null;
  requiresApproval: boolean;
  revokedAt: number | null;
  createdAt: number;
};
export type LinkUseRow = {
  linkId: string;
  userId: string | null;
  action: 'open' | 'join' | 'request' | 'rejected';
  reason: string | null;
  at: number;
};
/** One row per unordered pair: UNIQUE (user_low, user_high). */
export type FriendRow = { low: string; high: string; requestedBy: string; status: 'pending' | 'accepted'; createdAt: number };
/** One way: `follower` follows `target`. UNIQUE (follower, target). */
export type FollowRow = { follower: string; target: string; createdAt: number };
/** UNIQUE (by, target). Hides both people from each other while it exists. */
export type BlockRow = { by: string; target: string; createdAt: number };
export type ReportRow = { id: string; by: string; target: string; reason: ReportReason; note: string; createdAt: number };
export type ResultRow = MatchResultInput & { id: string; recordedAt: number };

export type Clock = { now: () => number };

export function createStore(clock: Clock = { now: () => Date.now() }) {
  const s = {
    clock,
    users: new Map<string, UserRow>(),
    playerSports: [] as PlayerSportRow[],
    squads: new Map<string, SquadRow>(),
    members: [] as MemberRow[],
    invitations: new Map<string, InvitationRow>(),
    joinRequests: new Map<string, JoinRequestRow>(),
    links: new Map<string, LinkRow>(),
    linkUses: [] as LinkUseRow[],
    friends: [] as FriendRow[],
    follows: [] as FollowRow[],
    blocks: [] as BlockRow[],
    reports: [] as ReportRow[],
    results: new Map<string, ResultRow>(),
    seq: 0,
  };
  return s;
}
export type Store = ReturnType<typeof createStore>;

export const newId = (s: Store, prefix: string) => `${prefix}_${(++s.seq).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

// ---------- reads ----------
export const activeMembers = (s: Store, squadId: string) => s.members.filter((m) => m.squadId === squadId && m.status === 'active');
export const memberRow = (s: Store, squadId: string, userId: string) => s.members.find((m) => m.squadId === squadId && m.userId === userId);
export const activeMember = (s: Store, squadId: string, userId: string) => {
  const m = memberRow(s, squadId, userId);
  return m?.status === 'active' ? m : undefined;
};
/** Accepted memberships across all roles, in active squads (archived squads release their members). */
export const activeMembershipCount = (s: Store, userId: string) =>
  s.members.filter((m) => m.userId === userId && m.status === 'active' && s.squads.get(m.squadId)?.status === 'active').length;
export const sportsOf = (s: Store, userId: string) => s.playerSports.filter((p) => p.userId === userId);

// ---------- guarded writes (database constraints) ----------

/** CHECK: ≤ maxSportsPerPlayer rows per user; UNIQUE (user_id, sport). */
export function insertPlayerSport(s: Store, row: PlayerSportRow) {
  const mine = sportsOf(s, row.userId);
  if (mine.some((p) => p.sport === row.sport)) throw new SquadError('CONFLICT', 'This sport is already on your profile.');
  if (mine.length >= SQUAD_LIMITS.maxSportsPerPlayer)
    throw new SquadError('SPORT_LIMIT', `A player can have at most ${SQUAD_LIMITS.maxSportsPerPlayer} sports. Remove one first.`);
  s.playerSports.push(row);
}

/**
 * Adds or re-activates a membership. Enforces, like the database trigger:
 * UNIQUE (squad_id, user_id) among active rows · accepted members ≤ max_members · ≤ 5 active memberships per user.
 */
export function activateMember(s: Store, row: Omit<MemberRow, 'status' | 'leftAt'>) {
  const squad = s.squads.get(row.squadId);
  if (!squad || squad.status !== 'active') throw new SquadError('SQUAD_ARCHIVED', 'This squad is no longer active.');
  const existing = memberRow(s, row.squadId, row.userId);
  if (existing?.status === 'active') throw new SquadError('DUPLICATE_MEMBER', 'Already a member of this squad.');
  if (activeMembers(s, row.squadId).length >= squad.maxMembers) throw new SquadError('SQUAD_FULL', 'This squad just filled up.');
  if (activeMembershipCount(s, row.userId) >= SQUAD_LIMITS.maxSquadsPerUser)
    throw new SquadError('SQUAD_LIMIT', `You're already in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to join another.`);
  if (existing) Object.assign(existing, row, { status: 'active', leftAt: null });
  else s.members.push({ ...row, status: 'active', leftAt: null });
}

/**
 * Keyed async locks: the in-memory stand-in for `SELECT … FOR UPDATE` on the squad and user rows. A transaction takes
 * every key it touches (sorted, so two transactions can never deadlock) and the next one waits until it commits.
 */
export function createLocks() {
  const tails = new Map<string, Promise<void>>();
  return async function withLocks<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
    const sorted = [...new Set(keys)].sort();
    const prev = sorted.map((k) => tails.get(k) ?? Promise.resolve());
    let release!: () => void;
    const done = new Promise<void>((r) => (release = r));
    const mine = Promise.all(prev).then(() => done);
    sorted.forEach((k) => tails.set(k, mine));
    await Promise.all(prev);
    try {
      return await fn();
    } finally {
      release();
      sorted.forEach((k) => {
        if (tails.get(k) === mine) tails.delete(k);
      });
    }
  };
}
