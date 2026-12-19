/**
 * SQUAD API contracts, shared by the backend (src/squad/server) and the app (src/services/squads.ts).
 * Every type here is PUBLIC-SAFE: no phone numbers, emails or exact addresses. Keep in step with docs/squad/API.md.
 */
import type { Availability, SquadCategory, SquadRole, SquadSkill } from '@/config/squad';

export type SquadLocation = { state: string; district: string; city: string };
export type SquadVisibility = 'public' | 'private';
export type Recruitment = 'open' | 'closed';
export type SquadStatus = 'active' | 'archived';
export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type FriendStatus = 'none' | 'requested' | 'incoming' | 'friends' | 'self';
/** Who can open a player's full profile (stats, history, squads). */
export type ProfileVisibility = 'public' | 'members' | 'private';
/** Who can start a direct conversation with the player. */
export type MessagePermission = 'everyone' | 'friends' | 'nobody';

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; nextPage: number | null };
export type PageQuery = { page?: number; pageSize?: number };

/**
 * A person's badge (avatar). What shows, in order: the uploaded photo (stored at 256 px), else the picked built-in icon,
 * else the initials on the name colour. The name colour is always kept: it is the fallback when an image can't load
 * and is used where only a colour fits (chat names, scorecard lines).
 */
export type UserAvatar = { photoUrl: string | null; iconId: string | null; nameColor: string };
/** Change my badge. Setting a photo clears the icon and picking an icon clears the photo. `photo: null` removes it. */
export type AvatarUpdate = {
  photo?: { uri: string; mimeType: string; sizeBytes: number } | null;
  iconId?: string | null;
  nameColor?: string;
};

export type UserLite = { id: string; name: string; initials: string; avatar: UserAvatar };

/** One row of the Messages page: a chat with a player, with a team (my squad's group chat, or one I wrote to), or a group players made. */
export type ChatRow = {
  conversationId: string;
  group: 'player' | 'team' | 'group';
  title: string;
  user: UserLite | null;
  squad: { id: string; name: string; initials: string; color: string; logo: string | null } | null;
  /** A team I play against that is not one of the squads here. */
  opponent: { id: string; name: string; initials: string } | null;
  last: { text: string; senderName: string; mine: boolean; sentAt: string } | null;
  unread: number;
  /** A group's picture: two of its other members. Empty for the rest. */
  faces: UserLite[];
};

/** Someone in (or who can be added to) a group chat. `sport` and `city` are null when their profile is not open to me. */
export type GroupPlayer = UserLite & { sport: string | null; city: string | null };
/** A group chat players made themselves. Only the admin (who made it) adds, removes and renames. */
export type ChatGroup = { conversationId: string; name: string; isAdmin: boolean; adminId: string; members: GroupPlayer[] };

// ---------- Players ----------
export type PlayerSportStats = {
  sport: string;
  position: string;
  skill: SquadSkill;
  /** From VERIFIED results only. */
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  /** Verified matches in the last 90 days: decides the gold / silver / bronze tier (see src/squad/tiers.ts). Never stored. */
  recentMatches90d: number;
  /** Date of the latest verified match in this sport (tie-break for tiers); null with none. */
  lastMatchAt: string | null;
  /** Rank among players of this sport (wins → points → recently active); null with 0 verified matches. */
  rank: number | null;
};

export type PlayerCard = UserLite & {
  location: SquadLocation;
  availability: Availability;
  lastActiveAt: string;
  /** The row's sport (the active sport filter). */
  sport: PlayerSportStats;
  /** All of the player's sports (max 3), the row's sport included, so the card can show every badge. */
  sports: PlayerSportStats[];
  friend: FriendStatus;
  canMessage: boolean;
  /** At least one of the viewer's squads could invite this player (viewer manages it, it has room). */
  canInvite: boolean;
};

/** A player in My Squads → Players: the card plus the squads they play for (ones the viewer may see). */
export type FriendCard = PlayerCard & { squads: { id: string; name: string; sport: string }[] };
/** My Squads → Players. `incoming`: asked the viewer to connect. `sent`: the viewer asked them. `friends`: connected. */
export type FriendLists = { incoming: FriendCard[]; sent: FriendCard[]; friends: FriendCard[] };

export type MatchHistoryItem = {
  id: string;
  sport: string;
  playedAt: string;
  squadName: string | null;
  opponent: string;
  outcome: 'won' | 'lost' | 'draw';
  score: string;
  points: number;
};

/** One of the caller's own results, verified or not: the single source for every My Account number. */
export type MyResult = {
  id: string;
  /** The source's id (a challenge id when it came from Challenges). */
  externalId: string;
  sport: string;
  playedAt: string;
  status: ResultStatus;
  source: 'challenge' | 'tournament';
  squadName: string | null;
  tournamentName: string | null;
  venue: string | null;
  opponent: string;
  outcome: 'won' | 'lost' | 'draw';
  score: string;
  playerOfMatch: boolean;
};
export type RankArea = 'city' | 'district';
/** The caller's rank among players of a sport in their area, with the change over the last week. */
export type MyRanking = {
  sport: string;
  scope: RankArea;
  area: string;
  /** null until the player has RANKING.minMatches verified matches in the sport. */
  rank: number | null;
  /** Places gained (+) or dropped (−) in RANKING.changeDays; 'new' when not ranked then. */
  change: number | 'new' | null;
  matchesNeeded: number;
};

export type ReportReason = 'harassment' | 'fake' | 'cheating' | 'photo' | 'other';
/** Followers (they follow the caller) and following (the caller follows them). One way, separate from friends. */
export type FollowLists = { followers: (PlayerCard & { iFollow: boolean })[]; following: PlayerCard[] };

export type Achievement = { id: string; title: string; sport: string; earnedAt: string };

export type PlayerProfile = UserLite & {
  isSelf: boolean;
  location: SquadLocation;
  availability: Availability;
  lastActiveAt: string;
  friend: FriendStatus;
  canMessage: boolean;
  canInvite: boolean;
  /** False when privacy settings hide the details from this viewer (name, location and availability still show). */
  detailsVisible: boolean;
  sports: PlayerSportStats[];
  history: MatchHistoryItem[];
  achievements: Achievement[];
  squads: { id: string; name: string; sport: string; role: SquadRole; position: string | null }[];
  /** The viewer follows this player. */
  iFollow: boolean;
  /** The viewer may follow them (never adults a player under 18 is not connected to, nor the other way round). */
  canFollow: boolean;
  /** Only for the player themself. */
  privacy?: { profile: ProfileVisibility; messages: MessagePermission; showStats: boolean };
};

export type PlayerQuery = PageQuery & {
  sport: string;
  state?: string;
  district?: string;
  city?: string;
  position?: string;
  availability?: Availability;
  skill?: SquadSkill;
  q?: string;
};

// ---------- Squads ----------
export type SquadCard = {
  id: string;
  name: string;
  logo: string | null;
  initials: string;
  color: string;
  sport: string;
  category: SquadCategory;
  location: SquadLocation;
  visibility: SquadVisibility;
  status: SquadStatus;
  captain: UserLite | null;
  members: number;
  maxMembers: number;
  /** maxMembers − accepted members (pending invitations never count). 0 when full. */
  slots: number;
  /** Team points/matches/wins from VERIFIED results; never mixed with player points. */
  points: number;
  matches: number;
  wins: number;
  /** Rank among squads of this sport; null with 0 verified matches. */
  rank: number | null;
  recruitment: Recruitment;
  lookingForPlayers: boolean;
  /** Positions the admin is recruiting for (with how many). */
  requiredPositions: { position: string; count: number }[];
  /** The viewer's relation to this squad. */
  my: { status: 'member' | 'requested' | 'invited' | 'none'; role: SquadRole | null };
};

export type SquadMember = UserLite & {
  role: SquadRole;
  position: string | null;
  joinedAt: string;
  /** The member's sports (max 3) for their badges; stats follow the member's privacy setting. */
  sports: PlayerSportStats[];
};

export type SquadDetail = SquadCard & {
  description: string;
  /** Public squads: join requests need admin approval (otherwise direct join). Private squads always need an invitation. */
  requiresApproval: boolean;
  createdAt: string;
  /** Hidden (null) for non-members of a private squad. */
  memberList: SquadMember[] | null;
  /** Positions still open = required − members already playing them. */
  openPositions: { position: string; needed: number }[];
  /** Set for active members only: the squad's group conversation in the Messages module. */
  conversationId: string | null;
  can: { manage: boolean; invite: boolean; requestToJoin: boolean; leave: boolean; message: boolean };
};

export type SquadQuery = PageQuery & {
  sport?: string;
  state?: string;
  district?: string;
  city?: string;
  category?: SquadCategory;
  visibility?: SquadVisibility;
  lookingForPlayers?: boolean;
  /** Minimum free slots. */
  minSlots?: number;
  q?: string;
};

export type CreateSquadInput = {
  name: string;
  logo?: string | null;
  /** One of the 8 name colours (NAME_COLORS): the crest colour when there is no logo. Default: picked from the id. */
  color?: string;
  sport: string;
  location: SquadLocation;
  category?: SquadCategory;
  description?: string;
  maxMembers?: number;
  visibility?: SquadVisibility;
  lookingForPlayers?: boolean;
  recruitment?: Recruitment;
  requiresApproval?: boolean;
  /** The creator's own playing position in this sport. */
  position?: string;
  requiredPositions?: { position: string; count: number }[];
};
export type UpdateSquadInput = Partial<Omit<CreateSquadInput, 'sport' | 'position'>>;

export type Invitation = {
  id: string;
  squad: Pick<SquadCard, 'id' | 'name' | 'initials' | 'color' | 'logo' | 'sport' | 'location' | 'members' | 'maxMembers'>;
  invitee: UserLite;
  invitedBy: UserLite;
  position: string | null;
  message: string | null;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
};

export type JoinRequest = {
  id: string;
  squadId: string;
  squadName: string;
  user: UserLite;
  position: string | null;
  via: 'request' | 'link';
  status: JoinRequestStatus;
  createdAt: string;
};

export type InviteLink = {
  id: string;
  squadId: string;
  token: string;
  url: string;
  expiresAt: string | null;
  maxUses: number | null;
  requiresApproval: boolean;
  revokedAt: string | null;
  createdAt: string;
  usage: { opens: number; joins: number; requests: number; rejected: number };
};

/** What anyone holding a link may see. Never member lists or contact details. */
export type InviteLinkPreview =
  | { valid: false; reason: 'not_found' | 'expired' | 'revoked' | 'used_up' | 'archived'; squadName: string | null }
  | {
      valid: true;
      squad: Pick<SquadCard, 'id' | 'name' | 'initials' | 'color' | 'logo' | 'sport' | 'category' | 'location' | 'visibility' | 'members' | 'maxMembers' | 'slots'>;
      invitedBy: UserLite;
      /** True when redeeming creates a join request for the admin instead of joining. */
      requiresApproval: boolean;
      my: SquadCard['my'];
    };

export type RedeemResult = { outcome: 'joined' | 'requested' | 'already_member' | 'already_requested'; squadId: string };

export type MySquadsOverview = {
  squads: (SquadCard & { position: string | null })[];
  invitations: Invitation[];
  /** Pending join requests on squads the viewer manages. */
  requests: JoinRequest[];
  /** My own outgoing join requests. */
  outgoing: JoinRequest[];
  limits: { squads: number; maxSquads: number; sports: number; maxSports: number };
  mySports: { sport: string; position: string; skill: SquadSkill }[];
  friendRequests: UserLite[];
};

// ---------- Results (integration with verified match results) ----------
export type ResultStatus = 'pending' | 'verified' | 'disputed' | 'cancelled';
export type MatchResultInput = {
  /** Source id (e.g. the Challenges module's challenge id). Idempotency key. */
  externalId: string;
  sport: string;
  playedAt: string;
  squadId: string | null;
  opponent: string;
  outcome: 'won' | 'lost' | 'draw';
  score: string;
  /** Players credited (verified line-up). For individual matches: the player. */
  lineup: string[];
  status: ResultStatus;
  /** Default 'challenge'. */
  source?: 'challenge' | 'tournament';
  tournamentName?: string;
  venue?: string;
  /** Our side's name when it isn't one of the squads here. */
  us?: string;
  /** The Player of the Match's id, when one was picked. */
  playerOfMatch?: string;
};
