import {
  AVAILABILITY,
  AVATAR_PHOTO,
  defaultNameColor,
  isAvatarIconId,
  isNameColor,
  NAME_COLORS,
  TIER_WINDOW_DAYS,
  isPosition,
  isSquadSport,
  isValidLocation,
  positionsFor,
  RANKING,
  REPORT_REASONS,
  SKILL_LEVELS,
  WIN_MILESTONES,
  SQUAD_CATEGORIES,
  SQUAD_LIMITS,
  SQUAD_POINTS,
  squadSport,
  INVITE_LINK_BASE,
  type Availability,
  type SquadRole,
  type SquadSkill,
} from '@/config/squad';
import type { MessagingPort } from '@/messaging/port';
import type {
  ChatGroup,
  ChatRow,
  GroupPlayer,
  Achievement,
  AvatarUpdate,
  CreateSquadInput,
  FriendCard,
  FollowLists,
  FriendLists,
  FriendStatus,
  Invitation,
  InviteLink,
  InviteLinkPreview,
  JoinRequest,
  MatchHistoryItem,
  MatchResultInput,
  MessagePermission,
  MyRanking,
  MyResult,
  MySquadsOverview,
  Page,
  PageQuery,
  PlayerCard,
  PlayerProfile,
  PlayerQuery,
  PlayerSportStats,
  ProfileVisibility,
  RedeemResult,
  ReportReason,
  SquadCard,
  SquadDetail,
  SquadLocation,
  SquadMember,
  SquadQuery,
  UpdateSquadInput,
  UserAvatar,
  UserLite,
} from '../types';
import { SquadError } from './errors';
import {
  activateMember,
  activeMember,
  activeMembers,
  activeMembershipCount,
  createLocks,
  createStore,
  insertPlayerSport,
  memberRow,
  newId,
  sportsOf,
  type Clock,
  type FriendRow,
  type InvitationRow,
  type JoinRequestRow,
  type LinkRow,
  type SquadRow,
  type Store,
  type UserRow,
} from './store';

/** The caller, from the verified access token (mock: the app session). `userId: null` = guest. */
export type Ctx = { userId: string | null };

const DAY = 86_400_000;
/** Group chats players make: the name, how many others it starts with, and the most members. */
const GROUP_NAME = { min: 2, max: 40 };
const GROUP_MIN_OTHERS = 2;
const GROUP_MAX = 50;
const MANAGE_ROLES: readonly SquadRole[] = ['admin', 'captain'];
/** Under-18 profiles start private: only connections and squadmates see the details. */
const MINOR_PRIVACY = { profile: 'members', messages: 'friends', showStats: false } as const;
const INVITE_ROLES: readonly SquadRole[] = ['admin', 'captain', 'vice_captain'];

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .slice(0, 3) || '?';
/** Squad crest colour: one of the same 8 name colours; default stable per id (never Lime). */
const colorFor = (id: string) => defaultNameColor(id);
const nameColorOrThrow = (v: unknown, field: string) => {
  if (!isNameColor(v)) throw new SquadError('VALIDATION', `Pick one of the ${NAME_COLORS.length} colours.`, { [field]: 'invalid' });
  return NAME_COLORS.find((c) => c.hex.toUpperCase() === v.toUpperCase())!.hex;
};
/** A tick of real async time: makes concurrent requests interleave exactly where a real DB round trip would. */
const roundTrip = () => new Promise<void>((r) => setTimeout(r, 0));

function randomToken(): string {
  const bytes = new Uint8Array(24);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256); // dev fallback only; the backend uses a CSPRNG
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return [...bytes].map((b) => alphabet[b & 63]).join('');
}

function paginate<T>(items: T[], q: PageQuery = {}): Page<T> {
  const pageSize = Math.min(SQUAD_LIMITS.pageSizeMax, Math.max(1, Math.floor(q.pageSize ?? 20)));
  const page = Math.max(1, Math.floor(q.page ?? 1));
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize, nextPage: start + pageSize < items.length ? page + 1 : null };
}

const str = (v: unknown, field: string, { min = 0, max = 200 } = {}) => {
  if (typeof v !== 'string') throw new SquadError('VALIDATION', `${field} is required.`, { [field]: 'required' });
  const t = v.trim();
  if (t.length < min || t.length > max) throw new SquadError('VALIDATION', `${field} must be ${min}–${max} characters.`, { [field]: 'length' });
  return t;
};
const intIn = (v: unknown, field: string, min: number, max: number) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    throw new SquadError('VALIDATION', `${field} must be a whole number from ${min} to ${max}.`, { [field]: 'range' });
  return v;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], field: string): T => {
  if (!list.includes(v as T)) throw new SquadError('VALIDATION', `${field} is not valid.`, { [field]: 'invalid' });
  return v as T;
};
const locationOrThrow = (l: unknown): SquadLocation => {
  const loc = l as SquadLocation | undefined;
  if (!isValidLocation(loc)) throw new SquadError('VALIDATION', 'Pick a state, district and city.', { location: 'invalid' });
  return { state: loc!.state, district: loc!.district, city: loc!.city };
};
const inLocation = (l: SquadLocation, q: { state?: string; district?: string; city?: string }) =>
  (!q.state || l.state === q.state) && (!q.district || l.district === q.district) && (!q.city || l.city === q.city);

export type SquadServerOptions = { store?: Store; messaging: MessagingPort; clock?: Clock };

/**
 * The Squad backend. Each method is one API endpoint (see docs/squad/API.md): it authenticates the caller, authorises
 * the action, validates the input, and runs membership changes inside a locked transaction. In the app it runs
 * in-process behind src/services/squads.ts (mock mode, like every other service here); the Django backend
 * implements the same rules over the SQL schema in docs/squad/migrations.
 */
export function createSquadServer(opts: SquadServerOptions) {
  const s = opts.store ?? createStore(opts.clock);
  /** Chats with a captain that were opened from their squad ("user|conversation" → squad): listed under that team. */
  const teamChats = new Map<string, string>();
  /** Chats with a challenge's opposing team (conversation → team). */
  const opponentChats = new Map<string, { id: string; name: string; initials: string }>();
  /** Group chats players made (conversation → admin, and members in the order they joined). */
  const groups = new Map<string, { adminId: string; members: string[] }>();
  const messaging = opts.messaging;
  const withLocks = createLocks();
  const now = () => s.clock.now();

  // ---------- auth ----------
  const requireUser = (ctx: Ctx): UserRow => {
    if (!ctx.userId) throw new SquadError('UNAUTHORIZED', 'Log in to continue.');
    const u = s.users.get(ctx.userId);
    if (!u) throw new SquadError('UNAUTHORIZED', 'Your session has expired. Log in again.');
    u.lastActiveAt = now();
    return u;
  };
  const userOr404 = (id: string) => {
    const u = s.users.get(id);
    if (!u) throw new SquadError('NOT_FOUND', 'This player no longer exists.');
    return u;
  };
  const squadOr404 = (id: string) => {
    const sq = s.squads.get(id);
    if (!sq) throw new SquadError('NOT_FOUND', 'This squad no longer exists.');
    return sq;
  };
  const activeSquadOr = (id: string) => {
    const sq = squadOr404(id);
    if (sq.status !== 'active') throw new SquadError('SQUAD_ARCHIVED', 'This squad is no longer active.');
    return sq;
  };
  /** Under 18: everyone else sees the first name only and no photo. */
  const lite = (u: UserRow, viewer: string | null = null): UserLite => {
    const guarded = u.minor && viewer !== u.id;
    const name = guarded ? (u.name.trim().split(/\s+/)[0] ?? u.name) : u.name;
    return { id: u.id, name, initials: initialsOf(name), avatar: guarded ? { ...u.avatar, photoUrl: null } : { ...u.avatar } };
  };
  /** Either one blocked the other: both disappear from each other. */
  const isBlocked = (a: string | null, b: string) => !!a && s.blocks.some((x) => (x.by === a && x.target === b) || (x.by === b && x.target === a));
  const visibleUserOr404 = (viewer: string | null, id: string) => {
    const u = userOr404(id);
    if (isBlocked(viewer, u.id)) throw new SquadError('NOT_FOUND', 'This player is not available.');
    return u;
  };
  const roleIn = (squadId: string, userId: string | null) => (userId ? (activeMember(s, squadId, userId)?.role ?? null) : null);
  const requireRole = (squadId: string, userId: string, roles: readonly SquadRole[], what: string) => {
    const r = roleIn(squadId, userId);
    if (!r || !roles.includes(r)) throw new SquadError('FORBIDDEN', `Only the squad's ${roles.map((x) => x.replace('_', ' ')).join(' or ')} can ${what}.`);
    return r;
  };

  // ---------- derived squad state ----------
  const memberCount = (sq: SquadRow) => activeMembers(s, sq.id).length;
  const isFull = (sq: SquadRow) => memberCount(sq) >= sq.maxMembers;
  /** At capacity, recruitment and "looking for players" are off and slots are 0; they come back when someone leaves. */
  const effective = (sq: SquadRow) => {
    const full = isFull(sq);
    return { slots: Math.max(0, sq.maxMembers - memberCount(sq)), recruitment: full ? ('closed' as const) : sq.recruitment, looking: !full && sq.lookingForPlayers };
  };
  const captainOf = (sq: SquadRow) => {
    const ms = activeMembers(s, sq.id);
    const m = ms.find((x) => x.role === 'captain') ?? ms.find((x) => x.role === 'admin');
    return m ? s.users.get(m.userId) : undefined;
  };

  // ---------- stats (VERIFIED results only) ----------
  const verified = () => [...s.results.values()].filter((r) => r.status === 'verified');
  const points = SQUAD_POINTS;
  /** `asOf`: only results played up to that moment (for "up 3 since last week"). */
  function playerStats(userId: string, sport: string, asOf = Infinity) {
    const rs = verified().filter((r) => r.sport === sport && r.lineup.includes(userId) && Date.parse(r.playedAt) <= asOf);
    const wins = rs.filter((r) => r.outcome === 'won').length;
    const draws = rs.filter((r) => r.outcome === 'draw').length;
    const losses = rs.filter((r) => r.outcome === 'lost').length;
    // Tier inputs, computed on every read (never stored): matches in the last 90 days and the latest match date.
    const since = now() - TIER_WINDOW_DAYS * DAY;
    const recentMatches90d = rs.filter((r) => Date.parse(r.playedAt) >= since).length;
    const last = rs.reduce<string | null>((a, r) => (!a || r.playedAt > a ? r.playedAt : a), null);
    return {
      matches: rs.length,
      wins,
      draws,
      losses,
      points: wins * points.player.won + draws * points.player.draw + losses * points.player.lost,
      recentMatches90d,
      lastMatchAt: last,
    };
  }
  function squadStats(squadId: string) {
    const rs = verified().filter((r) => r.squadId === squadId);
    const wins = rs.filter((r) => r.outcome === 'won').length;
    const draws = rs.filter((r) => r.outcome === 'draw').length;
    return { matches: rs.length, wins, points: wins * points.team.won + draws * points.team.draw + (rs.length - wins - draws) * points.team.lost };
  }
  const squadLastActive = (sq: SquadRow) =>
    Math.max(
      sq.updatedAt,
      ...s.members.filter((m) => m.squadId === sq.id).map((m) => m.joinedAt),
      ...verified()
        .filter((r) => r.squadId === sq.id)
        .map((r) => Date.parse(r.playedAt)),
    );
  /** Default order everywhere: most wins → highest points → recently active (stable by id). */
  const byStanding = <T extends { wins: number; points: number; active: number; id: string }>(a: T, b: T) =>
    b.wins - a.wins || b.points - a.points || b.active - a.active || a.id.localeCompare(b.id);
  /** Ranks inside one sport (never mixed). Entities with 0 verified matches are unranked. */
  function rankMap<T extends { wins: number; points: number; active: number; id: string; matches: number }>(rows: T[]) {
    const ranks = new Map<string, number>();
    let n = 0;
    [...rows].sort(byStanding).forEach((r) => r.matches > 0 && ranks.set(r.id, ++n));
    return ranks;
  }

  // ---------- relations & privacy ----------
  const friendRow = (a: string, b: string) => {
    const [low, high] = [a, b].sort() as [string, string];
    return s.friends.find((f) => f.low === low && f.high === high);
  };
  const friendStatus = (viewer: string | null, target: string): FriendStatus => {
    if (!viewer) return 'none';
    if (viewer === target) return 'self';
    const f = friendRow(viewer, target);
    if (!f) return 'none';
    if (f.status === 'accepted') return 'friends';
    return f.requestedBy === viewer ? 'requested' : 'incoming';
  };
  const shareSquad = (a: string, b: string) =>
    s.members.some((m) => m.userId === a && m.status === 'active' && !!activeMember(s, m.squadId, b) && s.squads.get(m.squadId)?.status === 'active');
  const related = (viewer: string | null, target: string) => !!viewer && (friendStatus(viewer, target) === 'friends' || shareSquad(viewer, target));
  const detailsVisible = (viewer: string | null, t: UserRow) =>
    viewer === t.id || t.privacy.profile === 'public' || (t.privacy.profile === 'members' && related(viewer, t.id));
  /** Under 18: adults (and guests) they are not connected to can't find, follow, ask, invite or message them. */
  const ageBlocked = (viewer: string | null, t: UserRow) =>
    t.minor && viewer !== t.id && !(viewer && s.users.get(viewer)?.minor) && friendStatus(viewer, t.id) !== 'friends';
  const follows = (a: string | null, b: string) => !!a && s.follows.some((f) => f.follower === a && f.target === b);
  const canFollowUser = (viewer: string | null, t: UserRow) => !!viewer && viewer !== t.id && !isBlocked(viewer, t.id) && !ageBlocked(viewer, t) && t.privacy.profile !== 'private';
  const canMessageUser = (viewer: string | null, t: UserRow) =>
    !!viewer && viewer !== t.id && !isBlocked(viewer, t.id) && !ageBlocked(viewer, t) && (t.privacy.messages === 'everyone' || (t.privacy.messages === 'friends' && friendStatus(viewer, t.id) === 'friends'));
  const groupPlayer = (viewer: string, id: string): GroupPlayer => {
    const t = userOr404(id);
    const open = detailsVisible(viewer, t);
    return { ...lite(t, viewer), sport: open ? (sportsOf(s, id)[0]?.sport ?? null) : null, city: (open && locationFor(viewer, t).city) || null };
  };
  /** Could `a` and `b` share a group: not blocked, and no adult with a player under 18 they are not connected to. */
  const canShareGroup = (a: string, b: string) => a === b || (!isBlocked(a, b) && !ageBlocked(a, userOr404(b)) && !ageBlocked(b, userOr404(a)));
  /** Only connections who take messages from me, and who can share a group with everyone already in it. */
  const canAddToGroup = (by: string, id: string, members: string[]) =>
    s.users.has(id) && friendStatus(by, id) === 'friends' && canMessageUser(by, userOr404(id)) && members.every((m) => canShareGroup(m, id));
  const groupOr404 = (userId: string, conversationId: string) => {
    const g = groups.get(conversationId);
    if (!g?.members.includes(userId)) throw new SquadError('NOT_FOUND', 'You are not in this group.');
    return g;
  };
  const adminGroup = (userId: string, conversationId: string) => {
    const g = groupOr404(userId, conversationId);
    if (g.adminId !== userId) throw new SquadError('FORBIDDEN', 'Only the group admin can do this.');
    return g;
  };
  const groupView = (userId: string, conversationId: string): ChatGroup => {
    const g = groupOr404(userId, conversationId);
    return {
      conversationId,
      name: messaging.getConversation(conversationId, userId).title,
      isAdmin: g.adminId === userId,
      adminId: g.adminId,
      members: [...g.members].sort((a, b) => Number(b === userId) - Number(a === userId)).map((id) => groupPlayer(userId, id)),
    };
  };
  const cannotAdd = (by: string, id: string) => new SquadError('FORBIDDEN', `${s.users.has(id) ? lite(userOr404(id), by).name : 'This player'} can't be added to this group.`);

  /** Squads the viewer may invite `target` into right now (role, room, not already in it, sport fits). */
  const invitableSquads = (viewer: string | null, t: UserRow) => {
    if (!viewer || viewer === t.id || t.availability === 'not_available' || isBlocked(viewer, t.id) || ageBlocked(viewer, t)) return [];
    const tSports = sportsOf(s, t.id).map((p) => p.sport);
    return s.members
      .filter((m) => m.userId === viewer && m.status === 'active' && INVITE_ROLES.includes(m.role))
      .map((m) => s.squads.get(m.squadId)!)
      .filter((sq) => sq.status === 'active' && !isFull(sq) && !activeMember(s, sq.id, t.id))
      .filter((sq) => tSports.includes(sq.sport) || tSports.length < SQUAD_LIMITS.maxSportsPerPlayer);
  };

  function sportStatsFor(viewer: string | null, t: UserRow, sport: string, rank: number | null): PlayerSportStats {
    const ps = sportsOf(s, t.id).find((p) => p.sport === sport)!;
    const hide = viewer !== t.id && !t.privacy.showStats;
    const st = hide ? { matches: 0, wins: 0, draws: 0, losses: 0, points: 0, recentMatches90d: 0, lastMatchAt: null } : playerStats(t.id, sport);
    return { sport, position: ps.position, skill: ps.skill, ...st, rank: hide ? null : rank };
  }
  const playerRanks = (sport: string, loc: { state?: string; district?: string; city?: string } = {}, asOf = Infinity) =>
    rankMap(
      s.playerSports
        .filter((p) => p.sport === sport)
        .map((p) => s.users.get(p.userId)!)
        .filter((u) => u && inLocation(u.location, loc) && u.privacy.showStats)
        .map((u) => ({ id: u.id, active: u.lastActiveAt, ...playerStats(u.id, sport, asOf) })),
    );

  /** Every sport of a player (max 3), ranked within each sport; for the badges on cards. */
  const allSportStats = (viewer: string | null, t: UserRow, ranks?: Map<string, Map<string, number>>) =>
    sportsOf(s, t.id).map((p) => sportStatsFor(viewer, t, p.sport, (ranks?.get(p.sport) ?? playerRanks(p.sport)).get(t.id) ?? null));

  const locationFor = (viewer: string | null, u: UserRow): SquadLocation => (ageBlocked(viewer, u) ? { state: u.location.state, district: '', city: '' } : u.location);
  /** A player row: `sport` is the row's sport (first in `sports`); every other sport follows for the badges. */
  function playerCard(viewer: string | null, u: UserRow, sport: string, rankOf: (sport: string) => number | null): PlayerCard {
    const all = sportsOf(s, u.id).map((p) => sportStatsFor(viewer, u, p.sport, rankOf(p.sport)));
    const row: PlayerSportStats = all.find((p) => p.sport === sport) ??
      all[0] ?? { sport, position: '', skill: 'beginner', matches: 0, wins: 0, draws: 0, losses: 0, points: 0, recentMatches90d: 0, lastMatchAt: null, rank: null };
    return {
      ...lite(u, viewer),
      location: locationFor(viewer, u),
      availability: u.availability,
      lastActiveAt: new Date(u.lastActiveAt).toISOString(),
      sport: row,
      sports: [row, ...all.filter((p) => p !== row)],
      friend: friendStatus(viewer, u.id),
      canMessage: canMessageUser(viewer, u),
      canInvite: invitableSquads(viewer, u).length > 0,
    };
  }

  // ---------- squad views ----------
  function squadRanks(sport: string, loc: { state?: string; district?: string; city?: string } = {}) {
    return rankMap(
      [...s.squads.values()]
        .filter((sq) => sq.status === 'active' && sq.sport === sport && inLocation(sq.location, loc))
        .map((sq) => ({ id: sq.id, active: squadLastActive(sq), ...squadStats(sq.id) })),
    );
  }
  function myRelation(sq: SquadRow, viewer: string | null): SquadCard['my'] {
    if (!viewer) return { status: 'none', role: null };
    const role = roleIn(sq.id, viewer);
    if (role) return { status: 'member', role };
    if ([...s.invitations.values()].some((i) => i.squadId === sq.id && i.userId === viewer && i.status === 'pending' && i.expiresAt > now()))
      return { status: 'invited', role: null };
    if ([...s.joinRequests.values()].some((r) => r.squadId === sq.id && r.userId === viewer && r.status === 'pending')) return { status: 'requested', role: null };
    return { status: 'none', role: null };
  }
  function card(sq: SquadRow, viewer: string | null, rank: number | null): SquadCard {
    const e = effective(sq);
    const cap = captainOf(sq);
    return {
      id: sq.id,
      name: sq.name,
      logo: sq.logo,
      initials: initialsOf(sq.name),
      color: sq.color,
      sport: sq.sport,
      category: sq.category,
      location: sq.location,
      visibility: sq.visibility,
      status: sq.status,
      captain: cap ? lite(cap, viewer) : null,
      members: memberCount(sq),
      maxMembers: sq.maxMembers,
      slots: e.slots,
      ...squadStats(sq.id),
      rank,
      recruitment: e.recruitment,
      lookingForPlayers: e.looking,
      requiredPositions: sq.requiredPositions,
      my: myRelation(sq, viewer),
    };
  }
  function detail(sq: SquadRow, viewer: string | null): SquadDetail {
    const rank = squadRanks(sq.sport).get(sq.id) ?? null;
    const c = card(sq, viewer, rank);
    const role = c.my.role;
    const isMember = !!role;
    const ms = activeMembers(s, sq.id);
    const roleOrder: SquadRole[] = ['admin', 'captain', 'vice_captain', 'player'];
    const list: SquadMember[] = ms
      .map((m) => {
        const mu = s.users.get(m.userId)!;
        return { ...lite(mu, viewer), role: m.role, position: m.position, joinedAt: new Date(m.joinedAt).toISOString(), sports: allSportStats(viewer, mu) };
      })
      .sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role) || a.joinedAt.localeCompare(b.joinedAt));
    const openPositions = sq.requiredPositions
      .map((rp) => ({ position: rp.position, needed: Math.max(0, rp.count - ms.filter((m) => m.position === rp.position).length) }))
      .filter((p) => p.needed > 0 && c.slots > 0);
    const active = sq.status === 'active';
    return {
      ...c,
      description: sq.description,
      requiresApproval: sq.requiresApproval,
      createdAt: new Date(sq.createdAt).toISOString(),
      memberList: sq.visibility === 'public' || isMember ? list : null,
      openPositions,
      conversationId: isMember ? sq.conversationId : null,
      can: {
        manage: active && !!role && MANAGE_ROLES.includes(role),
        invite: active && !!role && INVITE_ROLES.includes(role) && c.slots > 0,
        requestToJoin: active && !!viewer && !isMember && sq.visibility === 'public' && c.recruitment === 'open' && c.my.status === 'none',
        leave: active && isMember,
        message: active && (isMember || sq.visibility === 'public'),
      },
    };
  }

  // ---------- the one membership transaction ----------
  /**
   * Adds `userId` to the squad as an accepted member. Caller must hold the squad + user locks. Re-checks everything
   * at commit time (5-squad limit, capacity, duplicates, sport limit), then writes, then grants chat access.
   */
  async function commitJoin(sq: SquadRow, userId: string, source: 'creator' | 'invitation' | 'request' | 'link', position: string | null, role: SquadRole = 'player') {
    if (sq.status !== 'active') throw new SquadError('SQUAD_ARCHIVED', 'This squad is no longer active.');
    if (activeMember(s, sq.id, userId)) throw new SquadError('DUPLICATE_MEMBER', "You're already in this squad.");
    if (activeMembershipCount(s, userId) >= SQUAD_LIMITS.maxSquadsPerUser)
      throw new SquadError('SQUAD_LIMIT', `You're already in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to join another.`);
    if (isFull(sq)) throw new SquadError('SQUAD_FULL', `This squad is full (${memberCount(sq)}/${sq.maxMembers}).`);
    const sportRow = sportsOf(s, userId).find((p) => p.sport === sq.sport);
    if (!sportRow && sportsOf(s, userId).length >= SQUAD_LIMITS.maxSportsPerPlayer)
      throw new SquadError('SPORT_LIMIT', `You already play ${SQUAD_LIMITS.maxSportsPerPlayer} sports. Remove one from your profile to join a ${squadSport(sq.sport)?.name} squad.`);
    const pos = position && isPosition(sq.sport, position) ? position : (sportRow?.position ?? positionsFor(sq.sport)[0] ?? null);
    await roundTrip(); // the INSERT's round trip: without the locks, another request could commit in between
    // ---- writes (no awaits below: atomic). activateMember re-checks capacity / limits like the DB trigger. ----
    activateMember(s, { squadId: sq.id, userId, role, position: pos, source, joinedAt: now() });
    if (!sportRow) insertPlayerSport(s, { userId, sport: sq.sport, position: pos ?? positionsFor(sq.sport)[0]!, skill: 'intermediate', createdAt: now() });
    s.invitations.forEach((i) => {
      if (i.squadId === sq.id && i.userId === userId && i.status === 'pending') Object.assign(i, { status: 'accepted', respondedAt: now() });
    });
    s.joinRequests.forEach((r) => {
      if (r.squadId === sq.id && r.userId === userId && r.status === 'pending') Object.assign(r, { status: 'approved', decidedAt: now() });
    });
    sq.updatedAt = now();
    if (sq.conversationId) messaging.addMember(sq.conversationId, userId);
  }

  function release(sq: SquadRow, userId: string, status: 'left' | 'removed') {
    const m = memberRow(s, sq.id, userId)!;
    Object.assign(m, { status, leftAt: now() });
    sq.updatedAt = now();
    if (sq.conversationId) messaging.removeMember(sq.conversationId, userId);
  }

  function archive(sq: SquadRow) {
    sq.status = 'archived';
    sq.archivedAt = now();
    sq.updatedAt = now();
    activeMembers(s, sq.id).forEach((m) => release(sq, m.userId, 'left'));
    s.links.forEach((l) => l.squadId === sq.id && !l.revokedAt && (l.revokedAt = now()));
    s.invitations.forEach((i) => i.squadId === sq.id && i.status === 'pending' && Object.assign(i, { status: 'cancelled', respondedAt: now() }));
    s.joinRequests.forEach((r) => r.squadId === sq.id && r.status === 'pending' && Object.assign(r, { status: 'cancelled', decidedAt: now() }));
    if (sq.conversationId) messaging.archive(sq.conversationId);
  }

  const expireIfDue = (i: InvitationRow) => {
    if (i.status === 'pending' && i.expiresAt <= now()) Object.assign(i, { status: 'expired', respondedAt: now() });
    return i;
  };
  const invitationView = (i: InvitationRow): Invitation => {
    const sq = s.squads.get(i.squadId)!;
    return {
      id: i.id,
      squad: { id: sq.id, name: sq.name, initials: initialsOf(sq.name), color: sq.color, logo: sq.logo, sport: sq.sport, location: sq.location, members: memberCount(sq), maxMembers: sq.maxMembers },
      invitee: lite(s.users.get(i.userId)!, i.userId),
      invitedBy: lite(s.users.get(i.invitedBy)!),
      position: i.position,
      message: i.message,
      status: expireIfDue(i).status,
      createdAt: new Date(i.createdAt).toISOString(),
      expiresAt: new Date(i.expiresAt).toISOString(),
    };
  };
  const requestView = (r: JoinRequestRow): JoinRequest => ({
    id: r.id,
    squadId: r.squadId,
    squadName: s.squads.get(r.squadId)!.name,
    user: lite(s.users.get(r.userId)!),
    position: r.position,
    via: r.via,
    status: r.status,
    createdAt: new Date(r.createdAt).toISOString(),
  });
  const linkUsage = (l: LinkRow) => {
    const uses = s.linkUses.filter((u) => u.linkId === l.id);
    const count = (a: string) => uses.filter((u) => u.action === a).length;
    return { opens: count('open'), joins: count('join'), requests: count('request'), rejected: count('rejected') };
  };
  const linkView = (l: LinkRow): InviteLink => ({
    id: l.id,
    squadId: l.squadId,
    token: l.token,
    url: `${INVITE_LINK_BASE}${l.token}`,
    expiresAt: l.expiresAt ? new Date(l.expiresAt).toISOString() : null,
    maxUses: l.maxUses,
    requiresApproval: l.requiresApproval || needsApproval(s.squads.get(l.squadId)!),
    revokedAt: l.revokedAt ? new Date(l.revokedAt).toISOString() : null,
    createdAt: new Date(l.createdAt).toISOString(),
    usage: linkUsage(l),
  });
  /** A private squad's link can never add someone without the admin: a leaked link only creates requests. */
  const needsApproval = (sq: SquadRow) => sq.visibility === 'private' || sq.requiresApproval;
  const linkState = (l: LinkRow | undefined): { ok: true; link: LinkRow; squad: SquadRow } | { ok: false; reason: 'not_found' | 'expired' | 'revoked' | 'used_up' | 'archived'; squad?: SquadRow } => {
    if (!l) return { ok: false, reason: 'not_found' };
    const sq = s.squads.get(l.squadId);
    if (!sq) return { ok: false, reason: 'not_found' };
    if (sq.status !== 'active') return { ok: false, reason: 'archived', squad: sq };
    if (l.revokedAt) return { ok: false, reason: 'revoked', squad: sq };
    if (l.expiresAt !== null && l.expiresAt <= now()) return { ok: false, reason: 'expired', squad: sq };
    if (l.maxUses !== null) {
      const u = linkUsage(l);
      if (u.joins + u.requests >= l.maxUses) return { ok: false, reason: 'used_up', squad: sq };
    }
    return { ok: true, link: l, squad: sq };
  };
  const linkByToken = (token: string) => (typeof token === 'string' && token.length >= 16 ? [...s.links.values()].find((l) => l.token === token) : undefined);
  const LINK_REASON: Record<string, string> = {
    not_found: 'This invite link is not valid.',
    expired: 'This invite has expired. Ask the squad admin for a new link.',
    revoked: 'This invite link was turned off by the squad admin.',
    used_up: 'This invite link has been used the maximum number of times.',
    archived: 'This squad is no longer active.',
  };

  // ======================================================================
  // Endpoints
  // ======================================================================
  const api = {
    store: s,

    /** Identity sync: the backend creates/updates the local user from the token's claims (mock: from the session). */
    async syncUser(input: { id: string; name: string; minor?: boolean; /** The app's own profile photo, for a badge that has no photo or icon yet. */ photo?: string; location?: SquadLocation; sports?: { sport: string; position?: string; skill?: SquadSkill }[] }) {
      const id = str(input.id, 'id', { min: 1, max: 64 });
      const name = str(input.name || 'Player', 'name', { min: 1, max: 60 });
      const existing = s.users.get(id);
      if (existing) {
        existing.name = name;
        if (input.minor !== undefined && input.minor !== existing.minor) {
          existing.minor = input.minor;
          if (input.minor) existing.privacy = { ...MINOR_PRIVACY };
        }
        if (input.photo && !existing.avatar.photoUrl && !existing.avatar.iconId) existing.avatar = { ...existing.avatar, photoUrl: input.photo };
        return lite(existing, id);
      }
      const u: UserRow = {
        id,
        name,
        location: isValidLocation(input.location) ? input.location! : { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' },
        availability: 'open_to_invitations',
        lastActiveAt: now(),
        privacy: input.minor ? { ...MINOR_PRIVACY } : { profile: 'public', messages: 'everyone', showStats: true },
        avatar: { photoUrl: input.photo ?? null, iconId: null, nameColor: defaultNameColor(id) },
        minor: !!input.minor,
        createdAt: now(),
      };
      s.users.set(id, u);
      for (const sp of input.sports ?? []) {
        if (!isSquadSport(sp.sport) || sportsOf(s, id).length >= SQUAD_LIMITS.maxSportsPerPlayer || sportsOf(s, id).some((p) => p.sport === sp.sport)) continue;
        insertPlayerSport(s, {
          userId: id,
          sport: sp.sport,
          position: isPosition(sp.sport, sp.position) ? sp.position! : positionsFor(sp.sport)[0]!,
          skill: SKILL_LEVELS.includes(sp.skill as SquadSkill) ? sp.skill! : 'intermediate',
          createdAt: now(),
        });
      }
      return lite(u, id);
    },

    // ---------------- Find Players ----------------
    async listPlayers(ctx: Ctx, q: PlayerQuery): Promise<Page<PlayerCard>> {
      if (!isSquadSport(q?.sport)) throw new SquadError('VALIDATION', 'Pick a sport.', { sport: 'invalid' });
      if (q.position && !isPosition(q.sport, q.position)) throw new SquadError('VALIDATION', 'Unknown position for this sport.', { position: 'invalid' });
      if (q.availability) oneOf(q.availability, AVAILABILITY, 'availability');
      if (q.skill) oneOf(q.skill, SKILL_LEVELS, 'skill');
      const viewer = ctx.userId && s.users.has(ctx.userId) ? ctx.userId : null;
      const loc = { state: q.state, district: q.district, city: q.city };
      const ranks = playerRanks(q.sport, loc);
      const allRanks = new Map<string, Map<string, number>>();
      const rankFor = (sport: string) => allRanks.get(sport) ?? allRanks.set(sport, playerRanks(sport)).get(sport)!;
      const text = q.q?.trim().toLowerCase();
      const rows = s.playerSports
        .filter((p) => p.sport === q.sport)
        .map((p) => ({ p, u: s.users.get(p.userId)! }))
        .filter(({ u }) => u && !isBlocked(viewer, u.id) && !ageBlocked(viewer, u) && detailsVisible(viewer, u) && inLocation(u.location, loc))
        .filter(({ p, u }) => (!q.position || p.position === q.position) && (!q.availability || u.availability === q.availability) && (!q.skill || p.skill === q.skill))
        .filter(({ u }) => !text || lite(u, viewer).name.toLowerCase().includes(text) || u.id.toLowerCase().includes(text))
        .map(({ u }) => playerCard(viewer, u, q.sport, (sport) => (sport === q.sport ? ranks : rankFor(sport)).get(u.id) ?? null))
        .sort((a, b) => byStanding({ id: a.id, wins: a.sport.wins, points: a.sport.points, active: Date.parse(a.lastActiveAt) }, { id: b.id, wins: b.sport.wins, points: b.sport.points, active: Date.parse(b.lastActiveAt) }));
      return paginate(rows, q);
    },

    async getPlayer(ctx: Ctx, id: string): Promise<PlayerProfile> {
      const viewer = ctx.userId && s.users.has(ctx.userId) ? ctx.userId : null;
      const u = visibleUserOr404(viewer, id);
      const isSelf = viewer === u.id;
      if (!isSelf && u.privacy.profile === 'private') throw new SquadError('NOT_FOUND', 'This profile is private.');
      const visible = detailsVisible(viewer, u);
      const showStats = isSelf || u.privacy.showStats;
      const sports = sportsOf(s, u.id).map((p) => sportStatsFor(viewer, u, p.sport, playerRanks(p.sport).get(u.id) ?? null));
      const mine = verified()
        .filter((r) => r.lineup.includes(u.id))
        .sort((a, b) => b.playedAt.localeCompare(a.playedAt));
      const history: MatchHistoryItem[] = mine.slice(0, 20).map((r) => ({
        id: r.id,
        sport: r.sport,
        playedAt: r.playedAt,
        squadName: r.squadId ? (s.squads.get(r.squadId)?.name ?? null) : null,
        opponent: r.opponent,
        outcome: r.outcome,
        score: r.score,
        points: points.player[r.outcome],
      }));
      // Achievements are derived from verified results only (never entered by hand).
      const achievements: Achievement[] = [];
      for (const p of sports) {
        const wins = mine.filter((r) => r.sport === p.sport && r.outcome === 'won').sort((a, b) => a.playedAt.localeCompare(b.playedAt));
        const milestone = (n: number, title: string) => wins[n - 1] && achievements.push({ id: `${p.sport}-${n}`, title, sport: p.sport, earnedAt: wins[n - 1]!.playedAt });
        for (const n of WIN_MILESTONES) milestone(n, n === 1 ? 'First verified win' : `${n} verified wins`);
        if (p.rank === 1) achievements.push({ id: `${p.sport}-top`, title: `#1 ${squadSport(p.sport)?.name} player`, sport: p.sport, earnedAt: new Date(now()).toISOString() });
      }
      return {
        ...lite(u, viewer),
        isSelf,
        location: locationFor(viewer, u),
        availability: u.availability,
        lastActiveAt: new Date(u.lastActiveAt).toISOString(),
        friend: friendStatus(viewer, u.id),
        canMessage: canMessageUser(viewer, u),
        canInvite: invitableSquads(viewer, u).length > 0,
        detailsVisible: visible,
        iFollow: follows(viewer, u.id),
        canFollow: canFollowUser(viewer, u),
        sports: visible ? sports : [],
        history: visible && showStats ? history : [],
        achievements: visible && showStats ? achievements : [],
        squads: visible
          ? s.members
              .filter((m) => m.userId === u.id && m.status === 'active' && s.squads.get(m.squadId)?.status === 'active')
              .map((m) => s.squads.get(m.squadId)!)
              .filter((sq) => sq.visibility === 'public' || isSelf || (viewer && activeMember(s, sq.id, viewer)))
              .map((sq) => ({ id: sq.id, name: sq.name, sport: sq.sport, role: activeMember(s, sq.id, u.id)!.role, position: activeMember(s, sq.id, u.id)!.position }))
          : [],
        privacy: isSelf ? { ...u.privacy } : undefined,
      };
    },

    /** Availability, location and privacy are set by the player only. */
    async updateMyProfile(ctx: Ctx, patch: { availability?: Availability; location?: SquadLocation; privacy?: Partial<{ profile: ProfileVisibility; messages: MessagePermission; showStats: boolean }> }) {
      const u = requireUser(ctx);
      if (patch.availability !== undefined) u.availability = oneOf(patch.availability, AVAILABILITY, 'availability');
      if (patch.location !== undefined) u.location = locationOrThrow(patch.location);
      if (patch.privacy) {
        const p = patch.privacy;
        if (p.profile !== undefined) u.privacy.profile = oneOf(p.profile, ['public', 'members', 'private'] as const, 'profile');
        if (p.messages !== undefined) {
          const messages = oneOf(p.messages, ['everyone', 'friends', 'nobody'] as const, 'messages');
          if (u.minor && messages === 'everyone') throw new SquadError('FORBIDDEN', 'Under 18, only your connections can message you.');
          u.privacy.messages = messages;
        }
        if (p.showStats !== undefined) u.privacy.showStats = !!p.showStats;
      }
      return api.getPlayer(ctx, u.id);
    },

    /**
     * My badge: photo, built-in icon and name colour. Photo and icon replace each other; the name colour always stays.
     * A photo must be an image under 5 MB (the HTTP backend crops it to a 256 px square when it stores it).
     */
    async updateMyAvatar(ctx: Ctx, patch: AvatarUpdate): Promise<UserAvatar> {
      const u = requireUser(ctx);
      const next: UserAvatar = { ...u.avatar };
      if (patch.nameColor !== undefined) next.nameColor = nameColorOrThrow(patch.nameColor, 'nameColor');
      if (patch.iconId !== undefined) {
        if (patch.iconId !== null && !isAvatarIconId(patch.iconId)) throw new SquadError('VALIDATION', 'Pick one of the built-in icons.', { iconId: 'invalid' });
        next.iconId = patch.iconId;
        if (patch.iconId) next.photoUrl = null;
      }
      if (patch.photo !== undefined) {
        const ph = patch.photo;
        if (ph === null) next.photoUrl = null;
        else {
          if (!ph || typeof ph.uri !== 'string' || !ph.uri) throw new SquadError('VALIDATION', 'Choose a photo to upload.', { photo: 'required' });
          const mime = String(ph.mimeType ?? '').toLowerCase();
          const isImage = (AVATAR_PHOTO.mimeTypes as readonly string[]).includes(mime) || (ph.uri.startsWith('data:image/') && mime === '');
          if (!isImage) throw new SquadError('VALIDATION', 'The photo must be a JPEG, PNG, WebP or HEIC image.', { photo: 'type' });
          if (typeof ph.sizeBytes !== 'number' || !(ph.sizeBytes > 0) || ph.sizeBytes >= AVATAR_PHOTO.maxBytes)
            throw new SquadError('VALIDATION', 'The photo must be smaller than 5 MB.', { photo: 'size' });
          next.photoUrl = ph.uri;
          next.iconId = null;
        }
      }
      u.avatar = next;
      return { ...next };
    },

    async addSport(ctx: Ctx, input: { sport: string; position: string; skill: SquadSkill }) {
      const u = requireUser(ctx);
      if (!isSquadSport(input?.sport)) throw new SquadError('VALIDATION', 'Pick a sport.', { sport: 'invalid' });
      if (!isPosition(input.sport, input.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
      const skill = oneOf(input.skill, SKILL_LEVELS, 'skill');
      return withLocks([`user:${u.id}`], async () => {
        await roundTrip();
        insertPlayerSport(s, { userId: u.id, sport: input.sport, position: input.position, skill, createdAt: now() });
        return api.getPlayer(ctx, u.id);
      });
    },

    async updateSport(ctx: Ctx, sport: string, patch: { position?: string; skill?: SquadSkill }) {
      const u = requireUser(ctx);
      const row = sportsOf(s, u.id).find((p) => p.sport === sport);
      if (!row) throw new SquadError('NOT_FOUND', 'This sport is not on your profile.');
      if (patch.position !== undefined) {
        if (!isPosition(sport, patch.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
        row.position = patch.position;
      }
      if (patch.skill !== undefined) row.skill = oneOf(patch.skill, SKILL_LEVELS, 'skill');
      return api.getPlayer(ctx, u.id);
    },

    async removeSport(ctx: Ctx, sport: string) {
      const u = requireUser(ctx);
      return withLocks([`user:${u.id}`], async () => {
        await roundTrip();
        const inSquad = s.members.some((m) => m.userId === u.id && m.status === 'active' && s.squads.get(m.squadId)?.status === 'active' && s.squads.get(m.squadId)?.sport === sport);
        if (inSquad) throw new SquadError('CONFLICT', `Leave your ${squadSport(sport)?.name ?? sport} squads before removing this sport.`);
        const i = s.playerSports.findIndex((p) => p.userId === u.id && p.sport === sport);
        if (i < 0) throw new SquadError('NOT_FOUND', 'This sport is not on your profile.');
        s.playerSports.splice(i, 1);
        return api.getPlayer(ctx, u.id);
      });
    },

    // ---------------- Friends (request, never instant) ----------------
    /** My Squads → Players: requests to me, requests I sent, and connected players (most recently active first). */
    async listFriends(ctx: Ctx): Promise<FriendLists> {
      const u = requireUser(ctx);
      const mySports = sportsOf(s, u.id).map((p) => p.sport);
      const ranks = new Map<string, Map<string, number>>();
      const rankFor = (sport: string) => ranks.get(sport) ?? ranks.set(sport, playerRanks(sport)).get(sport)!;
      const view = (f: FriendRow): FriendCard => {
        const t = s.users.get(f.low === u.id ? f.high : f.low)!;
        const theirs = sportsOf(s, t.id).map((p) => p.sport);
        // The row's sport: one we share, else their first.
        const sport = theirs.find((x) => mySports.includes(x)) ?? theirs[0] ?? '';
        const squads = s.members
          .filter((m) => m.userId === t.id && m.status === 'active' && s.squads.get(m.squadId)?.status === 'active')
          .map((m) => s.squads.get(m.squadId)!)
          .filter((sq) => sq.visibility === 'public' || activeMember(s, sq.id, u.id))
          .map((sq) => ({ id: sq.id, name: sq.name, sport: sq.sport }));
        return { ...playerCard(u.id, t, sport, (x) => rankFor(x).get(t.id) ?? null), squads };
      };
      const rows = s.friends.filter((f) => (f.low === u.id || f.high === u.id) && s.users.has(f.low) && s.users.has(f.high));
      const newest = (a: FriendRow, b: FriendRow) => b.createdAt - a.createdAt;
      return {
        incoming: rows.filter((f) => f.status === 'pending' && f.requestedBy !== u.id).sort(newest).map(view),
        sent: rows.filter((f) => f.status === 'pending' && f.requestedBy === u.id).sort(newest).map(view),
        friends: rows
          .filter((f) => f.status === 'accepted')
          .map(view)
          .sort((a, b) => Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt) || a.id.localeCompare(b.id)),
      };
    },
    async sendFriendRequest(ctx: Ctx, targetId: string): Promise<FriendStatus> {
      const u = requireUser(ctx);
      const t = visibleUserOr404(u.id, targetId);
      if (t.id === u.id) throw new SquadError('VALIDATION', "You can't add yourself.");
      if (ageBlocked(u.id, t) && friendStatus(u.id, t.id) !== 'incoming') throw new SquadError('FORBIDDEN', 'This player is under 18 and only takes requests from other young players.');
      if (t.privacy.profile === 'private') throw new SquadError('NOT_FOUND', 'This profile is private.');
      return withLocks([`friend:${[u.id, t.id].sort().join(':')}`], async () => {
        await roundTrip();
        const f = friendRow(u.id, t.id);
        if (f?.status === 'accepted') return 'friends';
        if (f && f.requestedBy === u.id) return 'requested'; // idempotent double tap
        if (f) {
          f.status = 'accepted'; // they had already asked us: mutual = friends
          return 'friends';
        }
        const today = s.friends.filter((x) => x.requestedBy === u.id && x.createdAt > now() - DAY).length;
        if (today >= 30) throw new SquadError('RATE_LIMITED', 'You have sent a lot of requests today. Try again tomorrow.');
        const [low, high] = [u.id, t.id].sort() as [string, string];
        s.friends.push({ low, high, requestedBy: u.id, status: 'pending', createdAt: now() });
        return 'requested';
      });
    },
    async respondFriendRequest(ctx: Ctx, fromId: string, accept: boolean): Promise<FriendStatus> {
      const u = requireUser(ctx);
      const f = friendRow(u.id, fromId);
      if (!f || f.status !== 'pending' || f.requestedBy === u.id) throw new SquadError('NOT_FOUND', 'No friend request from this player.');
      if (accept) {
        f.status = 'accepted';
        return 'friends';
      }
      s.friends.splice(s.friends.indexOf(f), 1);
      return 'none';
    },
    async cancelFriendRequest(ctx: Ctx, targetId: string): Promise<FriendStatus> {
      const u = requireUser(ctx);
      const f = friendRow(u.id, targetId);
      if (f) s.friends.splice(s.friends.indexOf(f), 1);
      return 'none';
    },

    /** Ends an accepted connection, for both. Following is separate and stays. */
    async removeFriend(ctx: Ctx, targetId: string): Promise<FriendStatus> {
      const u = requireUser(ctx);
      const f = friendRow(u.id, targetId);
      if (!f || f.status !== 'accepted') throw new SquadError('NOT_FOUND', "You're not connected to this player.");
      s.friends.splice(s.friends.indexOf(f), 1);
      return 'none';
    },

    // ---------------- Following (one way, no approval) ----------------
    async listFollows(ctx: Ctx): Promise<FollowLists> {
      const u = requireUser(ctx);
      const ranks = new Map<string, Map<string, number>>();
      const rankFor = (sport: string) => ranks.get(sport) ?? ranks.set(sport, playerRanks(sport)).get(sport)!;
      const view = (id: string) => {
        const t = s.users.get(id)!;
        return playerCard(u.id, t, sportsOf(s, id)[0]?.sport ?? '', (x) => rankFor(x).get(id) ?? null);
      };
      const rows = s.follows.filter((f) => s.users.has(f.follower) && s.users.has(f.target)).sort((a, b) => b.createdAt - a.createdAt);
      return {
        followers: rows.filter((f) => f.target === u.id).map((f) => ({ ...view(f.follower), iFollow: follows(u.id, f.follower) })),
        following: rows.filter((f) => f.follower === u.id).map((f) => view(f.target)),
      };
    },
    async followPlayer(ctx: Ctx, targetId: string): Promise<{ following: boolean }> {
      const u = requireUser(ctx);
      const t = visibleUserOr404(u.id, targetId);
      if (t.id === u.id) throw new SquadError('VALIDATION', "You can't follow yourself.");
      if (follows(u.id, t.id)) return { following: true };
      if (!canFollowUser(u.id, t)) throw new SquadError('FORBIDDEN', "You can't follow this player.");
      if (s.follows.filter((f) => f.follower === u.id && f.createdAt > now() - DAY).length >= 100)
        throw new SquadError('RATE_LIMITED', 'You have followed a lot of players today. Try again tomorrow.');
      s.follows.push({ follower: u.id, target: t.id, createdAt: now() });
      return { following: true };
    },
    async unfollowPlayer(ctx: Ctx, targetId: string): Promise<{ following: boolean }> {
      const u = requireUser(ctx);
      s.follows = s.follows.filter((f) => !(f.follower === u.id && f.target === targetId));
      return { following: false };
    },

    // ---------------- Block and report ----------------
    async listBlocked(ctx: Ctx): Promise<{ id: string; name: string }[]> {
      const u = requireUser(ctx);
      return s.blocks
        .filter((b) => b.by === u.id && s.users.has(b.target))
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => ({ id: b.target, name: lite(s.users.get(b.target)!, u.id).name }));
    },
    /** Ends the connection, follows and pending invitations both ways. Neither can find, message or follow the other. */
    async blockPlayer(ctx: Ctx, targetId: string): Promise<{ blocked: boolean }> {
      const u = requireUser(ctx);
      const t = userOr404(targetId);
      if (t.id === u.id) throw new SquadError('VALIDATION', "You can't block yourself.");
      if (!s.blocks.some((b) => b.by === u.id && b.target === t.id)) s.blocks.push({ by: u.id, target: t.id, createdAt: now() });
      const pair = (a: string, b: string) => (a === u.id && b === t.id) || (a === t.id && b === u.id);
      s.friends = s.friends.filter((f) => !pair(f.low, f.high));
      s.follows = s.follows.filter((f) => !pair(f.follower, f.target));
      s.invitations.forEach((i) => i.status === 'pending' && pair(i.invitedBy, i.userId) && Object.assign(i, { status: 'cancelled', respondedAt: now() }));
      return { blocked: true };
    },
    async unblockPlayer(ctx: Ctx, targetId: string): Promise<{ blocked: boolean }> {
      const u = requireUser(ctx);
      s.blocks = s.blocks.filter((b) => !(b.by === u.id && b.target === targetId));
      return { blocked: false };
    },
    /** Private: the reported player is never told. Goes to the Mera Maidaan team. */
    async reportPlayer(ctx: Ctx, targetId: string, input: { reason: ReportReason; note?: string }): Promise<{ id: string }> {
      const u = requireUser(ctx);
      const t = userOr404(targetId);
      if (t.id === u.id) throw new SquadError('VALIDATION', "You can't report yourself.");
      const reason = oneOf(input?.reason, REPORT_REASONS, 'reason');
      const note = input.note ? str(input.note, 'note', { max: 500 }) : '';
      if (s.reports.filter((r) => r.by === u.id && r.createdAt > now() - DAY).length >= 10) throw new SquadError('RATE_LIMITED', 'You have sent a lot of reports today. Try again tomorrow.');
      const id = newId(s, 'rep');
      s.reports.push({ id, by: u.id, target: t.id, reason, note, createdAt: now() });
      return { id };
    },

    // ---------------- My Account ----------------
    /** Every result the caller played in, newest first. Verified ones count; the rest only show as waiting. */
    async myResults(ctx: Ctx): Promise<MyResult[]> {
      const u = requireUser(ctx);
      return [...s.results.values()]
        .filter((r) => r.lineup.includes(u.id) && r.status !== 'cancelled')
        .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
        .map((r) => ({
          id: r.id,
          externalId: r.externalId,
          sport: r.sport,
          playedAt: r.playedAt,
          status: r.status,
          source: r.source ?? 'challenge',
          squadName: r.squadId ? (s.squads.get(r.squadId)?.name ?? null) : (r.us ?? null),
          tournamentName: r.tournamentName ?? null,
          venue: r.venue ?? null,
          opponent: r.opponent,
          outcome: r.outcome,
          score: r.score,
          playerOfMatch: r.playerOfMatch === u.id,
        }));
    },
    /** The caller's rank per sport, in their city and district. Hidden players ("Show my ranking" off) are not ranked. */
    async myRankings(ctx: Ctx): Promise<MyRanking[]> {
      const u = requireUser(ctx);
      const before = now() - RANKING.changeDays * DAY;
      return sportsOf(s, u.id).flatMap((p) => {
        const played = playerStats(u.id, p.sport).matches;
        const matchesNeeded = Math.max(0, RANKING.minMatches - played);
        const wasRanked = playerStats(u.id, p.sport, before).matches >= RANKING.minMatches;
        const areas: { scope: 'city' | 'district'; area: string; loc: { state: string; district: string; city?: string } }[] = [
          { scope: 'city', area: u.location.city, loc: u.location },
          { scope: 'district', area: u.location.district, loc: { state: u.location.state, district: u.location.district } },
        ];
        return areas.map(({ scope, area, loc }): MyRanking => {
          const rank = matchesNeeded ? null : (playerRanks(p.sport, loc).get(u.id) ?? null);
          const old = wasRanked ? playerRanks(p.sport, loc, before).get(u.id) : undefined;
          return { sport: p.sport, scope, area, rank, change: rank === null ? null : old === undefined ? 'new' : old - rank, matchesNeeded };
        });
      });
    },
    /** "See my profile as others do": exactly what someone who is not connected gets; null when they can't open it. */
    async myPublicProfile(ctx: Ctx): Promise<PlayerProfile | null> {
      const u = requireUser(ctx);
      return u.privacy.profile === 'private' ? null : api.getPlayer({ userId: null }, u.id);
    },

    // ---------------- Messaging (existing Messages module via the port) ----------------
    async openDirectMessage(ctx: Ctx, targetId: string) {
      const u = requireUser(ctx);
      const t = visibleUserOr404(u.id, targetId);
      if (!canMessageUser(u.id, t)) throw new SquadError('MESSAGING_FORBIDDEN', `${lite(t, u.id).name} isn't accepting messages from you.`);
      const conversationId = messaging.openDirect(u.id, t.id);
      teamChats.delete(`${u.id}|${conversationId}`);
      return { conversationId, title: lite(t, u.id).name };
    },
    /** Service-to-service: may `senderId` still write in their direct chat with `otherId`? (blocked, or under 18 and no longer connected) */
    chatAllowed(senderId: string, otherId: string) {
      const other = s.users.get(otherId);
      const me = s.users.get(senderId);
      return !other || !me || (!isBlocked(senderId, otherId) && !ageBlocked(senderId, other) && !ageBlocked(otherId, me));
    },
    /** Members: the squad's group chat. Non-members: a direct chat with the captain, public squads only. */
    async messageSquad(ctx: Ctx, squadId: string) {
      const u = requireUser(ctx);
      const sq = activeSquadOr(squadId);
      if (activeMember(s, sq.id, u.id) && sq.conversationId) return { conversationId: sq.conversationId, title: sq.name, kind: 'group' as const };
      if (sq.visibility === 'private') throw new SquadError('MESSAGING_FORBIDDEN', 'Only members can message a private squad.');
      const cap = captainOf(sq);
      if (!cap) throw new SquadError('NOT_FOUND', 'This squad has no captain to message.');
      if (cap.id === u.id) throw new SquadError('VALIDATION', "You're this squad's captain.");
      if (isBlocked(u.id, cap.id) || ageBlocked(u.id, cap)) throw new SquadError('MESSAGING_FORBIDDEN', "This squad's captain isn't accepting messages from you.");
      const conversationId = messaging.openDirect(u.id, cap.id);
      teamChats.set(`${u.id}|${conversationId}`, sq.id);
      return { conversationId, title: `${cap.name} · ${sq.name}`, kind: 'direct' as const };
    },
    /** Chat with the team I play against in a challenge: one per opponent, reused by later challenges. */
    async messageOpponent(ctx: Ctx, team: { id: string; name: string; initials: string }) {
      const u = requireUser(ctx);
      if (!team?.id || !team.name?.trim()) throw new SquadError('VALIDATION', 'Which team is this for?');
      const conversationId = messaging.createGroup({ key: `opponent:${u.id}:${team.id}`, title: team.name, memberIds: [u.id] });
      opponentChats.set(conversationId, { id: team.id, name: team.name, initials: team.initials });
      return { conversationId, title: team.name, kind: 'group' as const };
    },
    /** Connections I can add: to a new group, or to a group I run (`groupId`). */
    async listGroupPlayers(ctx: Ctx, q: { groupId?: string } = {}): Promise<GroupPlayer[]> {
      const u = requireUser(ctx);
      const inIt = q.groupId ? adminGroup(u.id, q.groupId).members : [u.id];
      return [...s.users.keys()]
        .filter((id) => !inIt.includes(id) && canAddToGroup(u.id, id, inIt))
        .map((id) => groupPlayer(u.id, id))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async createGroup(ctx: Ctx, input: { name: string; userIds: string[] }) {
      const u = requireUser(ctx);
      const name = str(input?.name, 'Group name', GROUP_NAME);
      const ids = [...new Set(Array.isArray(input.userIds) ? input.userIds : [])].filter((id) => id !== u.id);
      if (ids.length < GROUP_MIN_OTHERS) throw new SquadError('VALIDATION', `Add at least ${GROUP_MIN_OTHERS} players.`);
      if (ids.length >= GROUP_MAX) throw new SquadError('VALIDATION', `A group can have ${GROUP_MAX} members.`);
      const members = [u.id];
      for (const id of ids) {
        if (!canAddToGroup(u.id, id, members)) throw cannotAdd(u.id, id);
        members.push(id);
      }
      const conversationId = messaging.createGroup({ key: `group:${newId(s, 'grp')}`, title: name, memberIds: members });
      groups.set(conversationId, { adminId: u.id, members });
      return { conversationId, title: name };
    },
    async getGroup(ctx: Ctx, conversationId: string): Promise<ChatGroup> {
      return groupView(requireUser(ctx).id, conversationId);
    },
    async renameGroup(ctx: Ctx, conversationId: string, name: string): Promise<ChatGroup> {
      const u = requireUser(ctx);
      adminGroup(u.id, conversationId);
      messaging.renameGroup(conversationId, str(name, 'Group name', GROUP_NAME));
      return groupView(u.id, conversationId);
    },
    async addToGroup(ctx: Ctx, conversationId: string, userId: string): Promise<ChatGroup> {
      const u = requireUser(ctx);
      const g = adminGroup(u.id, conversationId);
      if (!g.members.includes(userId)) {
        if (g.members.length >= GROUP_MAX) throw new SquadError('VALIDATION', `A group can have ${GROUP_MAX} members.`);
        if (!canAddToGroup(u.id, userId, g.members)) throw cannotAdd(u.id, userId);
        g.members.push(userId);
        messaging.addMember(conversationId, userId);
      }
      return groupView(u.id, conversationId);
    },
    async removeFromGroup(ctx: Ctx, conversationId: string, userId: string): Promise<ChatGroup> {
      const u = requireUser(ctx);
      const g = adminGroup(u.id, conversationId);
      if (userId === u.id) throw new SquadError('VALIDATION', 'To go, leave the group.');
      g.members = g.members.filter((id) => id !== userId);
      messaging.removeMember(conversationId, userId);
      return groupView(u.id, conversationId);
    },
    /** The admin leaving hands the group to whoever joined first. */
    async leaveGroup(ctx: Ctx, conversationId: string): Promise<{ left: true }> {
      const u = requireUser(ctx);
      const g = groupOr404(u.id, conversationId);
      g.members = g.members.filter((id) => id !== u.id);
      messaging.removeMember(conversationId, u.id);
      if (g.adminId === u.id && g.members[0]) g.adminId = g.members[0];
      if (!g.members.length) groups.delete(conversationId);
      return { left: true };
    },
    /** The Messages page: every chat I am in, newest first. Chats nobody has written in yet are left out, except my squads' and groups. */
    async listChats(ctx: Ctx): Promise<ChatRow[]> {
      const u = requireUser(ctx);
      const rows = messaging.listForUser(u.id).flatMap((c): ChatRow[] => {
        const otherId = /^direct:(.+):(.+)$/.exec(c.key ?? '')?.slice(1).find((x) => x !== u.id);
        const other = otherId ? s.users.get(otherId) : undefined;
        const sq = s.squads.get(c.kind === 'group' ? (c.key ?? '').replace(/^squad:/, '') : (teamChats.get(`${u.id}|${c.id}`) ?? ''));
        if (c.kind === 'direct' && (!c.lastMessage || !other)) return [];
        const opponent = opponentChats.get(c.id) ?? null;
        if ((c.archived || opponent) && !c.lastMessage) return [];
        const user = other ? lite(other, u.id) : null;
        const last = c.lastMessage;
        const made = groups.get(c.id);
        return [
          {
            conversationId: c.id,
            group: made ? 'group' : c.kind === 'group' || sq ? 'team' : 'player',
            title: sq?.name ?? user?.name ?? c.title,
            user,
            squad: sq ? { id: sq.id, name: sq.name, initials: initialsOf(sq.name), color: sq.color, logo: sq.logo } : null,
            opponent,
            last: last && { text: last.text, senderName: last.senderName, mine: last.senderId === u.id, sentAt: last.sentAt },
            unread: c.unread,
            faces: (made?.members ?? []).filter((id) => id !== u.id).slice(0, 2).map((id) => lite(userOr404(id), u.id)),
          },
        ];
      });
      return rows.sort((a, b) => (b.last?.sentAt ?? '').localeCompare(a.last?.sentAt ?? '') || a.title.localeCompare(b.title));
    },

    // ---------------- Explore Teams ----------------
    async listSquads(ctx: Ctx, q: SquadQuery = {}): Promise<Page<SquadCard>> {
      if (q.sport !== undefined && !isSquadSport(q.sport)) throw new SquadError('VALIDATION', 'Unknown sport.', { sport: 'invalid' });
      if (q.category !== undefined) oneOf(q.category, SQUAD_CATEGORIES, 'category');
      if (q.visibility !== undefined) oneOf(q.visibility, ['public', 'private'] as const, 'visibility');
      const viewer = ctx.userId && s.users.has(ctx.userId) ? ctx.userId : null;
      const loc = { state: q.state, district: q.district, city: q.city };
      const rankCache = new Map<string, Map<string, number>>();
      const rankOf = (sq: SquadRow) => {
        if (!rankCache.has(sq.sport)) rankCache.set(sq.sport, squadRanks(sq.sport, loc));
        return rankCache.get(sq.sport)!.get(sq.id) ?? null;
      };
      const text = q.q?.trim().toLowerCase();
      const rows = [...s.squads.values()]
        .filter((sq) => sq.status === 'active' && memberCount(sq) > 0)
        .filter((sq) => (!q.sport || sq.sport === q.sport) && inLocation(sq.location, loc))
        .filter((sq) => (!q.category || sq.category === q.category) && (!q.visibility || sq.visibility === q.visibility))
        .filter((sq) => (q.lookingForPlayers === undefined || effective(sq).looking === q.lookingForPlayers) && (!q.minSlots || effective(sq).slots >= q.minSlots))
        .filter((sq) => !text || sq.name.toLowerCase().includes(text))
        .map((sq) => ({ c: card(sq, viewer, rankOf(sq)), active: squadLastActive(sq) }))
        .sort((a, b) => byStanding({ ...a.c, active: a.active }, { ...b.c, active: b.active }))
        .map((x) => x.c);
      return paginate(rows, q);
    },

    async getSquad(ctx: Ctx, id: string): Promise<SquadDetail> {
      const viewer = ctx.userId && s.users.has(ctx.userId) ? ctx.userId : null;
      return detail(squadOr404(id), viewer);
    },

    // ---------------- Create & manage ----------------
    async createSquad(ctx: Ctx, input: CreateSquadInput): Promise<SquadDetail> {
      const u = requireUser(ctx);
      const name = str(input?.name, 'name', { min: SQUAD_LIMITS.nameMin, max: SQUAD_LIMITS.nameMax });
      if (!isSquadSport(input.sport)) throw new SquadError('VALIDATION', 'Pick a sport.', { sport: 'required' });
      const cfg = squadSport(input.sport)!;
      const location = locationOrThrow(input.location);
      const category = input.category === undefined ? 'Open' : oneOf(input.category, SQUAD_CATEGORIES, 'category');
      const maxMembers = input.maxMembers === undefined ? cfg.capacity.default : intIn(input.maxMembers, 'maxMembers', cfg.capacity.min, cfg.capacity.max);
      const description = input.description === undefined ? '' : str(input.description, 'description', { max: SQUAD_LIMITS.descriptionMax });
      const visibility = input.visibility === undefined ? 'public' : oneOf(input.visibility, ['public', 'private'] as const, 'visibility');
      const recruitment = input.recruitment === undefined ? 'open' : oneOf(input.recruitment, ['open', 'closed'] as const, 'recruitment');
      if (input.position !== undefined && !isPosition(input.sport, input.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
      const requiredPositions = validatePositions(input.sport, input.requiredPositions ?? [], maxMembers);
      return withLocks([`user:${u.id}`, `squadname:${input.sport}:${location.city}:${name.toLowerCase()}`], async () => {
        await roundTrip();
        if (activeMembershipCount(s, u.id) >= SQUAD_LIMITS.maxSquadsPerUser)
          throw new SquadError('SQUAD_LIMIT', `You're already in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to create another.`);
        const hasSport = sportsOf(s, u.id).some((p) => p.sport === input.sport);
        if (!hasSport && sportsOf(s, u.id).length >= SQUAD_LIMITS.maxSportsPerPlayer)
          throw new SquadError('SPORT_LIMIT', `You already play ${SQUAD_LIMITS.maxSportsPerPlayer} sports. Remove one from your profile first.`);
        const taken = [...s.squads.values()].some((x) => x.status === 'active' && x.sport === input.sport && x.location.city === location.city && x.name.toLowerCase() === name.toLowerCase());
        if (taken) throw new SquadError('NAME_TAKEN', `A ${cfg.name} squad called "${name}" already exists in ${location.city}.`, { name: 'taken' });
        const id = newId(s, 'sq');
        const sq: SquadRow = {
          id,
          name,
          logo: typeof input.logo === 'string' && input.logo ? input.logo : null,
          color: input.color === undefined ? colorFor(id) : nameColorOrThrow(input.color, 'color'),
          sport: input.sport,
          category,
          location,
          description,
          maxMembers,
          visibility,
          lookingForPlayers: input.lookingForPlayers ?? true,
          recruitment,
          requiresApproval: visibility === 'private' ? true : (input.requiresApproval ?? true),
          requiredPositions,
          status: 'active',
          createdBy: u.id,
          conversationId: null,
          createdAt: now(),
          updatedAt: now(),
          archivedAt: null,
        };
        s.squads.set(id, sq);
        sq.conversationId = messaging.createGroup({ key: `squad:${id}`, title: name, memberIds: [] });
        await commitJoin(sq, u.id, 'creator', input.position ?? null, 'admin');
        return detail(sq, u.id);
      });
    },

    async updateSquad(ctx: Ctx, id: string, patch: UpdateSquadInput): Promise<SquadDetail> {
      const u = requireUser(ctx);
      return withLocks([`squad:${id}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(id);
        requireRole(sq.id, u.id, MANAGE_ROLES, 'edit the squad');
        const cfg = squadSport(sq.sport)!;
        const next: Partial<SquadRow> = {};
        if (patch.name !== undefined) {
          const name = str(patch.name, 'name', { min: SQUAD_LIMITS.nameMin, max: SQUAD_LIMITS.nameMax });
          const loc = patch.location ? locationOrThrow(patch.location) : sq.location;
          if ([...s.squads.values()].some((x) => x.id !== sq.id && x.status === 'active' && x.sport === sq.sport && x.location.city === loc.city && x.name.toLowerCase() === name.toLowerCase()))
            throw new SquadError('NAME_TAKEN', `A ${cfg.name} squad called "${name}" already exists in ${loc.city}.`, { name: 'taken' });
          next.name = name;
        }
        if (patch.location !== undefined) next.location = locationOrThrow(patch.location);
        if (patch.logo !== undefined) next.logo = patch.logo || null;
        if (patch.color !== undefined) next.color = nameColorOrThrow(patch.color, 'color');
        if (patch.category !== undefined) next.category = oneOf(patch.category, SQUAD_CATEGORIES, 'category');
        if (patch.description !== undefined) next.description = str(patch.description, 'description', { max: SQUAD_LIMITS.descriptionMax });
        if (patch.maxMembers !== undefined) {
          const max = intIn(patch.maxMembers, 'maxMembers', cfg.capacity.min, cfg.capacity.max);
          if (max < memberCount(sq)) throw new SquadError('VALIDATION', `Max members can't be below the current ${memberCount(sq)} members.`, { maxMembers: 'below_members' });
          next.maxMembers = max;
        }
        if (patch.visibility !== undefined) next.visibility = oneOf(patch.visibility, ['public', 'private'] as const, 'visibility');
        if (patch.recruitment !== undefined) next.recruitment = oneOf(patch.recruitment, ['open', 'closed'] as const, 'recruitment');
        if (patch.lookingForPlayers !== undefined) next.lookingForPlayers = !!patch.lookingForPlayers;
        if (patch.requiresApproval !== undefined) next.requiresApproval = !!patch.requiresApproval;
        if (patch.requiredPositions !== undefined) next.requiredPositions = validatePositions(sq.sport, patch.requiredPositions, next.maxMembers ?? sq.maxMembers);
        Object.assign(sq, next, { updatedAt: now() });
        if ((next.visibility ?? sq.visibility) === 'private') sq.requiresApproval = true;
        if (next.name && sq.conversationId) messaging.renameGroup(sq.conversationId, next.name);
        return detail(sq, u.id);
      });
    },

    /** Admin only. Members are released, links stop working, chat becomes read-only. Stats stay. */
    async archiveSquad(ctx: Ctx, id: string) {
      const u = requireUser(ctx);
      return withLocks([`squad:${id}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(id);
        requireRole(sq.id, u.id, ['admin'], 'close the squad');
        archive(sq);
        return detail(sq, u.id);
      });
    },

    // ---------------- Invitations (consent) ----------------
    async invitePlayer(ctx: Ctx, squadId: string, input: { userId: string; position?: string | null; message?: string | null }): Promise<Invitation> {
      const u = requireUser(ctx);
      const t = userOr404(input?.userId);
      if (t.id === u.id) throw new SquadError('VALIDATION', "You can't invite yourself.");
      return withLocks([`squad:${squadId}`, `invite:${squadId}:${t.id}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        requireRole(sq.id, u.id, INVITE_ROLES, 'invite players');
        if (input.position != null && !isPosition(sq.sport, input.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
        const message = input.message ? str(input.message, 'message', { max: 200 }) : null;
        if (activeMember(s, sq.id, t.id)) throw new SquadError('DUPLICATE_MEMBER', `${t.name} is already in this squad.`);
        if (isFull(sq)) throw new SquadError('SQUAD_FULL', `This squad is full (${memberCount(sq)}/${sq.maxMembers}).`);
        if (t.availability === 'not_available') throw new SquadError('PLAYER_UNAVAILABLE', `${t.name} is not available for squads right now.`);
        const pending = [...s.invitations.values()].find((i) => i.squadId === sq.id && i.userId === t.id && expireIfDue(i).status === 'pending');
        if (pending) throw new SquadError('ALREADY_INVITED', `${t.name} already has a pending invitation to this squad.`);
        const tSports = sportsOf(s, t.id);
        if (!tSports.some((p) => p.sport === sq.sport) && tSports.length >= SQUAD_LIMITS.maxSportsPerPlayer)
          throw new SquadError('SPORT_LIMIT', `${t.name} already plays ${SQUAD_LIMITS.maxSportsPerPlayer} sports.`);
        const row: InvitationRow = {
          id: newId(s, 'inv'),
          squadId: sq.id,
          userId: t.id,
          invitedBy: u.id,
          position: input.position ?? null,
          message,
          status: 'pending',
          createdAt: now(),
          expiresAt: now() + SQUAD_LIMITS.inviteTtlDays * DAY,
          respondedAt: null,
        };
        s.invitations.set(row.id, row);
        return invitationView(row);
      });
    },

    async respondInvitation(ctx: Ctx, invitationId: string, accept: boolean, position?: string | null): Promise<Invitation> {
      const u = requireUser(ctx);
      const inv = s.invitations.get(invitationId);
      if (!inv || inv.userId !== u.id) throw new SquadError('NOT_FOUND', 'Invitation not found.');
      return withLocks([`squad:${inv.squadId}`, `user:${u.id}`], async () => {
        await roundTrip();
        expireIfDue(inv);
        if (inv.status === 'expired') throw new SquadError('INVITE_EXPIRED', 'This invitation has expired. Ask the squad for a new one.');
        if (inv.status !== 'pending') throw new SquadError('INVITE_NOT_PENDING', `This invitation was already ${inv.status}.`);
        if (!accept) {
          Object.assign(inv, { status: 'rejected', respondedAt: now() });
          return invitationView(inv);
        }
        const sq = squadOr404(inv.squadId);
        await commitJoin(sq, u.id, 'invitation', position ?? inv.position);
        return invitationView(inv);
      });
    },

    async cancelInvitation(ctx: Ctx, invitationId: string): Promise<Invitation> {
      const u = requireUser(ctx);
      const inv = s.invitations.get(invitationId);
      if (!inv) throw new SquadError('NOT_FOUND', 'Invitation not found.');
      return withLocks([`squad:${inv.squadId}`], async () => {
        await roundTrip();
        if (inv.invitedBy !== u.id) requireRole(inv.squadId, u.id, MANAGE_ROLES, 'cancel invitations');
        expireIfDue(inv);
        if (inv.status !== 'pending') throw new SquadError('INVITE_NOT_PENDING', `This invitation was already ${inv.status}.`);
        Object.assign(inv, { status: 'cancelled', respondedAt: now() });
        return invitationView(inv);
      });
    },

    async listSquadInvitations(ctx: Ctx, squadId: string, q: PageQuery = {}): Promise<Page<Invitation>> {
      const u = requireUser(ctx);
      requireRole(squadId, u.id, INVITE_ROLES, 'see invitations');
      const rows = [...s.invitations.values()].filter((i) => i.squadId === squadId).sort((a, b) => b.createdAt - a.createdAt).map(invitationView);
      return paginate(rows, q);
    },

    // ---------------- Join requests (public squads) ----------------
    async requestToJoin(ctx: Ctx, squadId: string, input: { position?: string | null } = {}): Promise<{ outcome: 'requested' | 'joined'; request: JoinRequest | null }> {
      const u = requireUser(ctx);
      return withLocks([`squad:${squadId}`, `user:${u.id}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        if (sq.visibility === 'private') throw new SquadError('PRIVATE_SQUAD', 'This squad is private. You can join only with an invitation.');
        if (input.position != null && !isPosition(sq.sport, input.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
        if (activeMember(s, sq.id, u.id)) throw new SquadError('DUPLICATE_MEMBER', "You're already in this squad.");
        const existing = [...s.joinRequests.values()].find((r) => r.squadId === sq.id && r.userId === u.id && r.status === 'pending');
        if (existing) return { outcome: 'requested' as const, request: requestView(existing) }; // idempotent
        if (isFull(sq)) throw new SquadError('SQUAD_FULL', `This squad is full (${memberCount(sq)}/${sq.maxMembers}).`);
        if (effective(sq).recruitment === 'closed') throw new SquadError('RECRUITMENT_CLOSED', 'This squad is not taking join requests right now.');
        if (activeMembershipCount(s, u.id) >= SQUAD_LIMITS.maxSquadsPerUser)
          throw new SquadError('SQUAD_LIMIT', `You're already in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to join another.`);
        if (!sportsOf(s, u.id).some((p) => p.sport === sq.sport) && sportsOf(s, u.id).length >= SQUAD_LIMITS.maxSportsPerPlayer)
          throw new SquadError('SPORT_LIMIT', `You already play ${SQUAD_LIMITS.maxSportsPerPlayer} sports. Remove one from your profile first.`);
        if (!sq.requiresApproval) {
          await commitJoin(sq, u.id, 'request', input.position ?? null);
          return { outcome: 'joined' as const, request: null };
        }
        await roundTrip(); // INSERT round trip (the lock keeps a double tap from creating two requests)
        const row: JoinRequestRow = { id: newId(s, 'jr'), squadId: sq.id, userId: u.id, position: input.position ?? null, via: 'request', linkId: null, status: 'pending', createdAt: now(), decidedBy: null, decidedAt: null };
        s.joinRequests.set(row.id, row);
        return { outcome: 'requested' as const, request: requestView(row) };
      });
    },

    async cancelJoinRequest(ctx: Ctx, requestId: string): Promise<JoinRequest> {
      const u = requireUser(ctx);
      const r = s.joinRequests.get(requestId);
      if (!r || r.userId !== u.id) throw new SquadError('NOT_FOUND', 'Request not found.');
      if (r.status !== 'pending') throw new SquadError('CONFLICT', `This request was already ${r.status}.`);
      Object.assign(r, { status: 'cancelled', decidedAt: now() });
      return requestView(r);
    },

    async decideJoinRequest(ctx: Ctx, requestId: string, approve: boolean): Promise<JoinRequest> {
      const u = requireUser(ctx);
      const r = s.joinRequests.get(requestId);
      if (!r) throw new SquadError('NOT_FOUND', 'Request not found.');
      return withLocks([`squad:${r.squadId}`, `user:${r.userId}`], async () => {
        await roundTrip();
        requireRole(r.squadId, u.id, MANAGE_ROLES, 'review join requests');
        if (r.status !== 'pending') throw new SquadError('CONFLICT', `This request was already ${r.status}.`);
        if (!approve) {
          Object.assign(r, { status: 'rejected', decidedBy: u.id, decidedAt: now() });
          return requestView(r);
        }
        // Full squad / requester at 5 squads: blocked, request stays pending.
        await commitJoin(activeSquadOr(r.squadId), r.userId, r.via === 'link' ? 'link' : 'request', r.position);
        Object.assign(r, { status: 'approved', decidedBy: u.id, decidedAt: now() });
        return requestView(r);
      });
    },

    async listJoinRequests(ctx: Ctx, squadId: string, q: PageQuery = {}): Promise<Page<JoinRequest>> {
      const u = requireUser(ctx);
      requireRole(squadId, u.id, MANAGE_ROLES, 'review join requests');
      const rows = [...s.joinRequests.values()].filter((r) => r.squadId === squadId && r.status === 'pending').sort((a, b) => a.createdAt - b.createdAt).map(requestView);
      return paginate(rows, q);
    },

    // ---------------- Members ----------------
    async leaveSquad(ctx: Ctx, squadId: string): Promise<{ archived: boolean }> {
      const u = requireUser(ctx);
      return withLocks([`squad:${squadId}`, `user:${u.id}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        const m = activeMember(s, sq.id, u.id);
        if (!m) throw new SquadError('NOT_FOUND', "You're not in this squad.");
        const others = activeMembers(s, sq.id).filter((x) => x.userId !== u.id);
        if (m.role === 'admin' && others.length > 0)
          throw new SquadError('ADMIN_MUST_TRANSFER', 'Hand over the admin role to another member before you leave.');
        if (others.length === 0) {
          archive(sq); // the last member leaving empties the squad: it is archived, never left ownerless
          return { archived: true };
        }
        release(sq, u.id, 'left');
        return { archived: false };
      });
    },

    async removeMember(ctx: Ctx, squadId: string, userId: string): Promise<SquadDetail> {
      const u = requireUser(ctx);
      return withLocks([`squad:${squadId}`, `user:${userId}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        const myRole = requireRole(sq.id, u.id, MANAGE_ROLES, 'remove members');
        const target = activeMember(s, sq.id, userId);
        if (!target) throw new SquadError('NOT_FOUND', 'This player is not in the squad.');
        if (userId === u.id) throw new SquadError('VALIDATION', 'Use Leave squad to leave.');
        if (target.role === 'admin' || (myRole === 'captain' && target.role === 'captain')) throw new SquadError('FORBIDDEN', 'You cannot remove this member.');
        release(sq, userId, 'removed');
        return detail(sq, u.id);
      });
    },

    /** Admin only. One captain at a time: naming a new captain makes the old one a player. */
    async setMemberRole(ctx: Ctx, squadId: string, userId: string, role: SquadRole): Promise<SquadDetail> {
      const u = requireUser(ctx);
      const next = oneOf(role, ['captain', 'vice_captain', 'player'] as const, 'role');
      return withLocks([`squad:${squadId}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        requireRole(sq.id, u.id, ['admin'], 'change roles');
        const target = activeMember(s, sq.id, userId);
        if (!target) throw new SquadError('NOT_FOUND', 'This player is not in the squad.');
        if (target.role === 'admin') throw new SquadError('VALIDATION', 'Transfer the admin role instead.');
        if (next === 'captain') activeMembers(s, sq.id).forEach((m) => m.role === 'captain' && (m.role = 'player'));
        target.role = next;
        sq.updatedAt = now();
        return detail(sq, u.id);
      });
    },

    async setMemberPosition(ctx: Ctx, squadId: string, userId: string, position: string | null): Promise<SquadDetail> {
      const u = requireUser(ctx);
      const sq = activeSquadOr(squadId);
      if (userId !== u.id) requireRole(sq.id, u.id, MANAGE_ROLES, "change other players' positions");
      const target = activeMember(s, sq.id, userId);
      if (!target) throw new SquadError('NOT_FOUND', 'This player is not in the squad.');
      if (position !== null && !isPosition(sq.sport, position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
      target.position = position;
      return detail(sq, u.id);
    },

    async transferAdmin(ctx: Ctx, squadId: string, userId: string): Promise<SquadDetail> {
      const u = requireUser(ctx);
      return withLocks([`squad:${squadId}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        const mine = activeMember(s, sq.id, u.id);
        if (mine?.role !== 'admin') throw new SquadError('FORBIDDEN', 'Only the admin can hand over the admin role.');
        const target = activeMember(s, sq.id, userId);
        if (!target || target.userId === u.id) throw new SquadError('NOT_FOUND', 'Pick another member of this squad.');
        target.role = 'admin';
        mine.role = 'player';
        sq.updatedAt = now();
        return detail(sq, u.id);
      });
    },

    // ---------------- Invite links ----------------
    /** One active link per squad: making a new one revokes the old one. */
    async createInviteLink(ctx: Ctx, squadId: string, input: { expiresInDays?: number | null; maxUses?: number | null; requiresApproval?: boolean } = {}): Promise<InviteLink> {
      const u = requireUser(ctx);
      if (input.expiresInDays != null) intIn(input.expiresInDays, 'expiresInDays', 1, 90);
      if (input.maxUses != null) intIn(input.maxUses, 'maxUses', 1, 500);
      return withLocks([`squad:${squadId}`], async () => {
        await roundTrip();
        const sq = activeSquadOr(squadId);
        requireRole(sq.id, u.id, MANAGE_ROLES, 'create invite links');
        s.links.forEach((l) => l.squadId === sq.id && !l.revokedAt && (l.revokedAt = now()));
        const row: LinkRow = {
          id: newId(s, 'lnk'),
          squadId: sq.id,
          token: randomToken(),
          createdBy: u.id,
          expiresAt: input.expiresInDays == null ? null : now() + input.expiresInDays * DAY,
          maxUses: input.maxUses ?? null,
          requiresApproval: needsApproval(sq) || !!input.requiresApproval,
          revokedAt: null,
          createdAt: now(),
        };
        s.links.set(row.id, row);
        return linkView(row);
      });
    },
    async getActiveInviteLink(ctx: Ctx, squadId: string): Promise<InviteLink | null> {
      const u = requireUser(ctx);
      requireRole(squadId, u.id, MANAGE_ROLES, 'see invite links');
      const l = [...s.links.values()].filter((x) => x.squadId === squadId && linkState(x).ok).sort((a, b) => b.createdAt - a.createdAt)[0];
      return l ? linkView(l) : null;
    },
    async listInviteLinks(ctx: Ctx, squadId: string): Promise<InviteLink[]> {
      const u = requireUser(ctx);
      requireRole(squadId, u.id, MANAGE_ROLES, 'see invite links');
      return [...s.links.values()].filter((x) => x.squadId === squadId).sort((a, b) => b.createdAt - a.createdAt).map(linkView);
    },
    async revokeInviteLink(ctx: Ctx, linkId: string): Promise<InviteLink> {
      const u = requireUser(ctx);
      const l = s.links.get(linkId);
      if (!l) throw new SquadError('NOT_FOUND', 'Link not found.');
      requireRole(l.squadId, u.id, MANAGE_ROLES, 'turn off invite links');
      if (!l.revokedAt) l.revokedAt = now();
      return linkView(l);
    },

    /** Guests may preview (to decide whether to sign up). Counts an open. Never returns members or contact details. */
    async previewInviteLink(ctx: Ctx, token: string): Promise<InviteLinkPreview> {
      const viewer = ctx.userId && s.users.has(ctx.userId) ? ctx.userId : null;
      const st = linkState(linkByToken(token));
      if (!st.ok) return { valid: false, reason: st.reason, squadName: st.reason === 'not_found' ? null : (st.squad?.name ?? null) };
      s.linkUses.push({ linkId: st.link.id, userId: viewer, action: 'open', reason: null, at: now() });
      const c = card(st.squad, viewer, null);
      return {
        valid: true,
        squad: { id: c.id, name: c.name, initials: c.initials, color: c.color, logo: c.logo, sport: c.sport, category: c.category, location: c.location, visibility: c.visibility, members: c.members, maxMembers: c.maxMembers, slots: c.slots },
        invitedBy: lite(s.users.get(st.link.createdBy)!),
        requiresApproval: st.link.requiresApproval || needsApproval(st.squad),
        my: c.my,
      };
    },

    /**
     * Redeem a link (signed in). Runs every check a normal join runs: 5-squad limit, capacity, sport limit,
     * duplicates, and admin approval when the squad needs it (always for private squads).
     */
    async redeemInviteLink(ctx: Ctx, token: string, input: { position?: string | null } = {}): Promise<RedeemResult> {
      const u = requireUser(ctx);
      const link = linkByToken(token);
      const st0 = linkState(link);
      if (!st0.ok) throw new SquadError('LINK_INVALID', LINK_REASON[st0.reason]!);
      return withLocks([`squad:${st0.squad.id}`, `user:${u.id}`], async () => {
        await roundTrip();
        const st = linkState(link); // re-check inside the lock (revoked / used up meanwhile)
        if (!st.ok) throw new SquadError('LINK_INVALID', LINK_REASON[st.reason]!);
        const { squad: sq, link: l } = st;
        const recordUse = (action: 'join' | 'request' | 'rejected', reason: string | null = null) => s.linkUses.push({ linkId: l.id, userId: u.id, action, reason, at: now() });
        if (activeMember(s, sq.id, u.id)) return { outcome: 'already_member', squadId: sq.id };
        const pendingReq = [...s.joinRequests.values()].find((r) => r.squadId === sq.id && r.userId === u.id && r.status === 'pending');
        if (pendingReq) return { outcome: 'already_requested', squadId: sq.id };
        try {
          if (input.position != null && !isPosition(sq.sport, input.position)) throw new SquadError('VALIDATION', 'Pick a position for this sport.', { position: 'invalid' });
          if (activeMembershipCount(s, u.id) >= SQUAD_LIMITS.maxSquadsPerUser)
            throw new SquadError('SQUAD_LIMIT', `You're already in ${SQUAD_LIMITS.maxSquadsPerUser} squads, the maximum. Leave one to join another.`);
          if (isFull(sq)) throw new SquadError('SQUAD_FULL', `This squad is full (${memberCount(sq)}/${sq.maxMembers}).`);
          if (!sportsOf(s, u.id).some((p) => p.sport === sq.sport) && sportsOf(s, u.id).length >= SQUAD_LIMITS.maxSportsPerPlayer)
            throw new SquadError('SPORT_LIMIT', `You already play ${SQUAD_LIMITS.maxSportsPerPlayer} sports. Remove one from your profile first.`);
          // A removed member can't come back through an old link without the admin.
          const wasRemoved = memberRow(s, sq.id, u.id)?.status === 'removed';
          if (l.requiresApproval || needsApproval(sq) || wasRemoved) {
            const row: JoinRequestRow = { id: newId(s, 'jr'), squadId: sq.id, userId: u.id, position: input.position ?? null, via: 'link', linkId: l.id, status: 'pending', createdAt: now(), decidedBy: null, decidedAt: null };
            s.joinRequests.set(row.id, row);
            recordUse('request');
            return { outcome: 'requested', squadId: sq.id };
          }
          await commitJoin(sq, u.id, 'link', input.position ?? null);
          recordUse('join');
          return { outcome: 'joined', squadId: sq.id };
        } catch (e) {
          if (e instanceof SquadError) recordUse('rejected', e.code);
          throw e;
        }
      });
    },

    // ---------------- My Squads ----------------
    async mySquads(ctx: Ctx): Promise<MySquadsOverview> {
      const u = requireUser(ctx);
      const mine = s.members.filter((m) => m.userId === u.id && m.status === 'active' && s.squads.get(m.squadId)?.status === 'active');
      const managed = mine.filter((m) => MANAGE_ROLES.includes(m.role)).map((m) => m.squadId);
      const rankCache = new Map<string, Map<string, number>>();
      return {
        squads: mine.map((m) => {
          const sq = s.squads.get(m.squadId)!;
          if (!rankCache.has(sq.sport)) rankCache.set(sq.sport, squadRanks(sq.sport));
          return { ...card(sq, u.id, rankCache.get(sq.sport)!.get(sq.id) ?? null), position: m.position };
        }),
        invitations: [...s.invitations.values()]
          .filter((i) => i.userId === u.id && expireIfDue(i).status === 'pending' && s.squads.get(i.squadId)?.status === 'active')
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(invitationView),
        requests: [...s.joinRequests.values()].filter((r) => managed.includes(r.squadId) && r.status === 'pending').sort((a, b) => a.createdAt - b.createdAt).map(requestView),
        outgoing: [...s.joinRequests.values()].filter((r) => r.userId === u.id && r.status === 'pending').map(requestView),
        limits: { squads: mine.length, maxSquads: SQUAD_LIMITS.maxSquadsPerUser, sports: sportsOf(s, u.id).length, maxSports: SQUAD_LIMITS.maxSportsPerPlayer },
        mySports: sportsOf(s, u.id).map((p) => ({ sport: p.sport, position: p.position, skill: p.skill })),
        friendRequests: s.friends.filter((f) => f.status === 'pending' && f.requestedBy !== u.id && (f.low === u.id || f.high === u.id)).map((f) => lite(s.users.get(f.requestedBy)!)),
      };
    },

    /** Squads the caller can invite `userId` into (for the Invite to Squad picker). */
    async invitableSquadsFor(ctx: Ctx, userId: string): Promise<SquadCard[]> {
      const u = requireUser(ctx);
      const t = userOr404(userId);
      return invitableSquads(u.id, t).map((sq) => card(sq, u.id, null));
    },

    // ---------------- Verified match results (integration) ----------------
    /**
     * Ingest a match result from the results source (the Challenges module / tournament engine). Idempotent by
     * `externalId`; a later status change (pending → verified, verified → disputed) replaces the row, and every stat
     * is recomputed from the verified rows, so nothing is ever edited by hand. Service-to-service only.
     */
    async recordMatchResult(input: MatchResultInput) {
      if (!isSquadSport(input?.sport)) throw new SquadError('VALIDATION', 'Unknown sport.');
      oneOf(input.outcome, ['won', 'lost', 'draw'] as const, 'outcome');
      oneOf(input.status, ['pending', 'verified', 'disputed', 'cancelled'] as const, 'status');
      if (input.squadId && s.squads.get(input.squadId)?.sport !== input.sport) throw new SquadError('VALIDATION', "The result's sport doesn't match the squad.");
      if (input.status === 'verified' && (!input.score || !input.opponent)) throw new SquadError('VALIDATION', 'A verified result needs a score and an opponent.');
      const existing = [...s.results.values()].find((r) => r.externalId === input.externalId);
      const row = { ...input, lineup: [...new Set(input.lineup)], id: existing?.id ?? newId(s, 'res'), recordedAt: now() };
      s.results.set(row.id, row);
      return { id: row.id, status: row.status };
    },
  };

  function validatePositions(sport: string, list: { position: string; count: number }[], max: number) {
    if (!Array.isArray(list)) throw new SquadError('VALIDATION', 'Required positions must be a list.', { requiredPositions: 'invalid' });
    const seen = new Set<string>();
    const out = list.map((rp) => {
      if (!isPosition(sport, rp?.position)) throw new SquadError('VALIDATION', `"${rp?.position}" is not a ${squadSport(sport)?.name} position.`, { requiredPositions: 'invalid' });
      if (seen.has(rp.position)) throw new SquadError('VALIDATION', `${rp.position} is listed twice.`, { requiredPositions: 'duplicate' });
      seen.add(rp.position);
      return { position: rp.position, count: intIn(rp.count, 'count', 1, max) };
    });
    if (out.reduce((a, b) => a + b.count, 0) > max) throw new SquadError('VALIDATION', 'Required positions add up to more than the squad size.', { requiredPositions: 'too_many' });
    return out;
  }

  return api;
}

export type SquadServer = ReturnType<typeof createSquadServer>;
