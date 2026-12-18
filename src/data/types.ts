/**
 * Domain types shared by mocks (phase 1) and the real backend (phase 2).
 * Everything here is PUBLIC-SAFE: no phone numbers, emails, home addresses or
 * medical info ever appear on public types. Private fields live only on
 * `PrivateProfile` (registered-user-only, never rendered for guests).
 */

export type Sport =
  | 'cricket'
  | 'football'
  | 'badminton'
  | 'pickleball'
  | 'basketball'
  | 'volleyball'
  | 'swimming'
  | 'athletics'
  | 'cycling';

/**
 * The sports the app runs today (owner, Dec 2026): the ONE list every picker, filter and feed reads.
 * Other sports stay in the types and mock data, hidden; add one here to switch it back on.
 */
export const CORE_SPORTS = ['football', 'cricket', 'badminton', 'volleyball', 'pickleball'] as const satisfies readonly Sport[];
export type CoreSport = (typeof CORE_SPORTS)[number];
export const isActiveSport = (id?: string): id is CoreSport => !!id && (CORE_SPORTS as readonly string[]).includes(id);
/** Keep only items whose `sport` is switched on. */
export const activeOnly = <T extends { sport: string }>(xs: readonly T[]): T[] => xs.filter((x) => isActiveSport(x.sport));
/** Keep only switched-on ids in a sports list (grounds, coaches, players). */
export const activeSports = <T extends string>(xs: readonly T[]): T[] => xs.filter((x) => isActiveSport(x));

export type Area =
  | 'Kakkanad'
  | 'Edappally'
  | 'Kaloor'
  | 'Vyttila'
  | 'Fort Kochi'
  | 'Panampilly Nagar'
  | 'Palarivattom'
  | 'Thrippunithura'
  | 'Aluva'
  | 'Marine Drive';

export type AgeGroup = 'U-11' | 'U-14' | 'U-17' | 'U-19' | 'Open' | '35+';
export type Participation = 'team' | 'solo' | 'doubles';
export type TournamentFormat = 'knockout' | 'league' | 'league-knockout' | 'round-robin';
export type TournamentStatus = 'registration-open' | 'registration-closed' | 'ongoing' | 'completed';

export type Ground = {
  id: string;
  name: string;
  area: Area;
  /** Public landmark-level location. Never a private address. */
  landmark: string;
  sports: Sport[];
  surface: string;
  pricePerHour: number; // INR
  rating: number; // 0–5
  distanceKm: number; // from selected area (mock)
  floodlit: boolean;
  /** Static map image key (phase 2: real tile URL). */
  mapKey: string;
  /**
   * Venue photo: a URL from the API (phase 2) or a bundled asset (mocks).
   * Shown behind live cards under a navy overlay.
   */
  photo?: string | number;
};

export type Team = {
  id: string;
  name: string;
  shortName: string;
  /** Kit colour for the team crest. */
  color: string;
  /** Individual sports: the entrant is one player, not a team. */
  solo?: boolean;
};

export type Tournament = {
  id: string;
  name: string;
  /** Shorter display name for one-line places (score cards). */
  shortName?: string;
  sport: Sport;
  format: TournamentFormat;
  startDate: string; // ISO date
  endDate: string;
  registrationCloses: string;
  groundId: string;
  /** Venue name when it is known directly (otherwise looked up from `groundId`). */
  venueName?: string;
  area: Area;
  entryFee: number; // INR per team/player, 0 = free
  feeUnit: 'team' | 'player' | 'pair';
  slotsTotal: number;
  slotsFilled: number;
  ageGroup: AgeGroup;
  participation: Participation;
  isMeraMaidaanRun: boolean;
  organiser: string;
  prizes: string[];
  rules: string[];
  status: TournamentStatus;
  teamIds: string[];
};

export type CricketInnings = { runs: number; wickets: number; overs: string };

/** Optional live-only details. Every field may be missing; the UI hides what's absent. */
export type MatchLiveDetail = {
  /** Side currently batting (cricket) or in possession / attacking. */
  activeSide?: 'home' | 'away';
  /** Match clock shown on the LIVE pill, e.g. "62'" (football). */
  clock?: string;
  /** Key status for the footer chip, e.g. "Need 27 off 15" / "2nd half". */
  keyStatus?: string;
  /** Secondary footer chip, e.g. "RRR 10.8". Defaults to "Match centre". */
  secondaryStatus?: string;
  /** Percent for home side (away = 100 - home). Cricket: win probability. Football: possession. */
  statPercentHome?: number;
  /** Cricket: balls of the current over ("0","1","4","6","W","wd"...). */
  thisOver?: string[];
};
export type MatchScore =
  | { kind: 'cricket'; home?: CricketInnings; away?: CricketInnings; target?: number; maxOvers?: number }
  | { kind: 'goals'; home: number; away: number }
  | { kind: 'sets'; home: number[]; away: number[] };

export type MatchStatus = 'live' | 'scheduled' | 'completed';

export type MatchEvent = {
  id: string;
  minute: string; // "67'" / "14.2" / "G2"
  type: 'goal' | 'wicket' | 'boundary' | 'card' | 'sub' | 'point' | 'milestone' | 'info';
  side?: 'home' | 'away';
  text: string;
  /** Public display name of the player involved (minors: first name + initial). */
  player?: string;
};

/** Line-up entry: public display name only (minors: first name + last initial). */
export type LineupEntry = { name: string; role?: string; number?: number; playerId?: string };

export type Match = {
  id: string;
  tournamentId?: string;
  sport: Sport;
  status: MatchStatus;
  homeTeamId: string;
  awayTeamId: string;
  score: MatchScore;
  /** "18.3 ov", "67'", "Game 2", "FT", "Starts 6:30 PM" */
  statusText: string;
  result?: string;
  groundId: string;
  startTime: string; // ISO
  stage?: string; // "Quarter-final", "Group A"
  events: MatchEvent[];
  lineups?: { home: LineupEntry[]; away: LineupEntry[] };
  lastUpdated: string; // ISO
  live?: MatchLiveDetail;
  /** Knockout games whose teams aren't known yet: shown instead of the team ("Winner of QF 2"), with an empty team id. */
  placeholder?: { home?: string; away?: string };
  /** Live video. Missing: the live scorecard is shown instead. */
  liveStreamUrl?: VideoSource;
  playerOfMatchId?: string;
};

export type HighlightTag = 'goal-of-the-week' | 'best-performance';

/** What a video shows. The order is the order of the category buttons. */
export const VIDEO_CATEGORIES = ['match', 'goals', 'batting', 'bowling', 'saves', 'rallies', 'winning', 'tournament', 'fans'] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];
/** Only `published` videos are shown; the rest are for the people who manage them. */
export type VideoStatus = 'draft' | 'pending' | 'published' | 'unpublished';
/** A URL from the API (phase 2) or a bundled file (mocks). */
export type VideoSource = string | number;

/** A highlight video. Everything it is about is linked by id, never by name. */
export type Highlight = {
  id: string;
  title: string;
  description?: string;
  sport: Sport;
  category: VideoCategory;
  tournamentId?: string;
  matchId?: string;
  teamIds: string[];
  playerIds: string[];
  /** Missing: the sport's venue photo is shown. */
  thumbnailUrl?: string;
  /** Missing: the page says the video isn't available. */
  videoUrl?: VideoSource;
  durationSec: number;
  views: number;
  likes: number;
  publishedAt: string;
  tag?: HighlightTag;
  /** Only `published` and `public` videos are ever returned to guests. */
  status: VideoStatus;
  visibility: 'public' | 'private';
};

export type Coach = {
  id: string;
  name: string;
  kind: 'coach' | 'academy';
  sports: Sport[];
  area: Area;
  rating: number;
  verified: boolean;
  experienceYears: number;
  ageGroups: AgeGroup[];
};

export type Role = 'athlete' | 'parent' | 'coach';

/** Season numbers; a missing one is simply not shown. */
export type PlayerPerformance = Partial<Record<'runs' | 'strikeRate' | 'wickets' | 'goals' | 'assists' | 'saves' | 'wins' | 'winRate', number>>;

/** What anyone (incl. guests) may see about a player. */
export type PublicPlayer = {
  id: string; // MM-XXXXXX
  /** Already privacy-reduced for minors ("Arjun M."). */
  displayName: string;
  isMinor: boolean;
  /** Minors: false unless a parent allowed a photo. */
  showPhoto: boolean;
  /** Profiles marked private are never returned to guests. */
  visibility: 'public' | 'private';
  area: Area;
  sports: { sport: Sport; position?: string }[];
  verified: boolean;
  stats: { matches: number; tournaments: number; awards: number };
  /** Team, pair or (individual sports) own entry the player competes as. */
  teamId?: string;
  /** Only with `showPhoto`. */
  photo?: string | number;
  performance?: PlayerPerformance;
};

/** A club or community group. */
export type Group = {
  id: string;
  name: string;
  sport: Sport;
  area: Area;
  members: number;
  /** `restricted` groups need approval (and login) to join. */
  membership: 'open' | 'restricted';
  /** True when the signed-in user already belongs (always false for guests). */
  isMember: boolean;
  /** Up to 3 member initials for the avatar stack (public display names only). */
  memberInitials?: string[];
  /** Next group session, e.g. { when: 'Mon 7 AM', spotsLeft: 7 }. */
  nextSession?: { when: string; spotsLeft: number };
  /** DEV-only sample record: shows a "Sample" tag and is never served in production. */
  isSample?: boolean;
};

/**
 * Counts shown on Home's action cards. Any field may be missing: the card
 * then hides its meta block. STUB: no endpoint yet.
 */
export type HomeStats = {
  /** Lowest entry fee among open tournaments (INR), from tournament data. */
  minEntryFee?: number;
  /** Tournaments open for registration, from tournament data. */
  openTournaments?: number;
  activeTeams?: number;
  playersNearby?: number;
  /** Grounds and turfs listed for booking (the Venues card). */
  availableVenues?: number;
  /** Unread notifications for the signed-in user (0/absent for guests). */
  unreadNotifications?: number;
  /** DEV-only sample counts: the UI shows a "Sample" tag. */
  isSample?: boolean;
};

/**
 * Home carousel promo: an upcoming tournament poster or a sponsored ad creative.
 * Ads bring their own brand colours (from the ad server), so they don't use the
 * app palette; the UI always marks them "Ad".
 */
export type HomePromo = {
  id: string;
  /** 'event' = tournament poster · 'product' = product ad with price · 'offer' = offer with a promo code. */
  kind: 'event' | 'product' | 'offer';
  /** Advertiser / organiser wordmark, e.g. "MAIDAAN GEAR". */
  brand: string;
  sponsored: boolean;
  title: string;
  subtitle: string;
  cta: string;
  photo: 'trophy' | 'football' | 'badminton' | 'pickleball' | 'cricket' | 'volleyball';
  colors: { bg: string; fg: string; accent: string; accentFg: string; badgeBg?: string; badgeFg?: string };
  /** product: "₹1,999" / "₹2,899" struck through. */
  price?: string;
  /** Price unit for rentals, e.g. "/day". */
  unit?: string;
  was?: string;
  /** Round badge on the photo, e.g. "31% OFF". */
  badge?: string;
  /** offer: promo code. */
  code?: string;
  /** event: date block, e.g. { day: '5–6', month: 'DEC' } + a key fact line. */
  date?: { day: string; month: string };
  fact?: string;
  tournamentId?: string;
  isSample?: boolean;
};

export type HomeFeed = {
  live: Match[];
  /** Promos mixed into the Home live carousel. */
  promos?: HomePromo[];
  upcomingTournaments: Tournament[];
  nearYou: Tournament[];
  highlights: Highlight[];
  grounds: Ground[];
};
