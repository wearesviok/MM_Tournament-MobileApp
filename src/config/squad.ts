/**
 * SQUAD module configuration: the ONE place sports, positions, capacities, categories, locations and limits live.
 * Data-driven: add a sport here (and to CORE_SPORTS) and every Squad picker, filter and validation picks it up.
 * The backend reads the same values (docs/squad/migrations/0001_squad.sql seeds `squad_sport` / `squad_position`
 * from this table; keep them in step).
 */

/** Hard limits, enforced by the backend (src/squad/server) and the database. */
export const SQUAD_LIMITS = {
  /** Accepted memberships per user, across all roles. Create, join and accept are blocked at this number. */
  maxSquadsPerUser: 5,
  /** Sports per player; each has its own position, skill, matches, wins, points and ranking. */
  maxSportsPerPlayer: 3,
  /** Default life of an invitation (consent request) before it expires. */
  inviteTtlDays: 7,
  /** Invite-link expiry choices offered to admins (null = never expires). */
  linkExpiryChoicesDays: [1, 7, 30, null] as readonly (number | null)[],
  nameMin: 3,
  nameMax: 30,
  descriptionMax: 200,
  pageSizeMax: 50,
} as const;

export type SquadSportConfig = {
  id: string;
  name: string;
  /** Playing positions for this sport. Positions are never hard-coded anywhere else. */
  positions: readonly string[];
  /** Max-members picker range and default. */
  capacity: { min: number; max: number; default: number };
};

/** Seeded with the app's five sports (CORE_SPORTS order). */
export const SQUAD_SPORTS: readonly SquadSportConfig[] = [
  {
    id: 'football',
    name: 'Football',
    positions: ['Goalkeeper', 'Defender', 'Midfielder', 'Forward', 'Winger', 'Striker'],
    capacity: { min: 5, max: 18, default: 16 },
  },
  {
    id: 'cricket',
    name: 'Cricket',
    positions: ['Batter', 'Bowler', 'All-rounder', 'Wicket-keeper'],
    capacity: { min: 11, max: 16, default: 15 },
  },
  {
    id: 'badminton',
    name: 'Badminton',
    positions: ['Singles', 'Doubles', 'Mixed doubles'],
    capacity: { min: 2, max: 12, default: 6 },
  },
  {
    id: 'volleyball',
    name: 'Volleyball',
    positions: ['Setter', 'Outside hitter', 'Opposite', 'Middle blocker', 'Libero'],
    capacity: { min: 6, max: 12, default: 10 },
  },
  {
    id: 'pickleball',
    name: 'Pickleball',
    positions: ['Singles', 'Doubles', 'Mixed doubles'],
    capacity: { min: 2, max: 12, default: 6 },
  },
];

export const SQUAD_SPORT_IDS: readonly string[] = SQUAD_SPORTS.map((s) => s.id);
export const squadSport = (id: string): SquadSportConfig | undefined => SQUAD_SPORTS.find((s) => s.id === id);
export const isSquadSport = (id: unknown): id is string => typeof id === 'string' && SQUAD_SPORT_IDS.includes(id);
export const positionsFor = (sport: string): readonly string[] => squadSport(sport)?.positions ?? [];
export const isPosition = (sport: string, position: unknown) => typeof position === 'string' && positionsFor(sport).includes(position);
export const sportLabel = (id: string) => squadSport(id)?.name ?? id;

export const SQUAD_CATEGORIES = ['Open', 'Men', 'Women', 'Mixed', 'Junior', 'Veterans', 'Corporate'] as const;
export type SquadCategory = (typeof SQUAD_CATEGORIES)[number];

/** Squad role (authority inside the squad). Separate from the playing position. */
export const SQUAD_ROLES = ['admin', 'captain', 'vice_captain', 'player'] as const;
export type SquadRole = (typeof SQUAD_ROLES)[number];
export const ROLE_LABEL: Record<SquadRole, string> = { admin: 'Admin', captain: 'Captain', vice_captain: 'Vice Captain', player: 'Player' };

export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced', 'professional'] as const;
export type SquadSkill = (typeof SKILL_LEVELS)[number];
export const SKILL_LABEL: Record<SquadSkill, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', professional: 'Professional' };

/** Set by the player only. */
export const AVAILABILITY = ['available', 'not_available', 'open_to_invitations'] as const;
export type Availability = (typeof AVAILABILITY)[number];
export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: 'Available',
  not_available: 'Not Available',
  open_to_invitations: 'Open to Invitations',
};

/**
 * Locations: state → district → cities. Phase 2 serves this from the API; the backend validates against the same list.
 * Kerala first (the app's launch state).
 */
export const SQUAD_LOCATIONS: Record<string, Record<string, readonly string[]>> = {
  Kerala: {
    Ernakulam: ['Kochi', 'Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Aluva', 'Thrippunithura'],
    Thiruvananthapuram: ['Thiruvananthapuram', 'Kazhakootam', 'Neyyattinkara'],
    Thrissur: ['Thrissur', 'Chalakudy', 'Guruvayur'],
    Kozhikode: ['Kozhikode', 'Vadakara', 'Feroke'],
    Kottayam: ['Kottayam', 'Pala', 'Changanassery'],
    Malappuram: ['Malappuram', 'Manjeri', 'Tirur'],
  },
};
export const STATES = Object.keys(SQUAD_LOCATIONS);
export const districtsOf = (state: string) => Object.keys(SQUAD_LOCATIONS[state] ?? {});
export const citiesOf = (state: string, district: string) => SQUAD_LOCATIONS[state]?.[district] ?? [];
export const isValidLocation = (l: { state?: string; district?: string; city?: string } | undefined) =>
  !!l && !!l.state && !!l.district && !!l.city && citiesOf(l.state, l.district).includes(l.city);

/** Points from VERIFIED match results only. Team points and player points are kept apart. */
export const SQUAD_POINTS = {
  team: { won: 3, draw: 1, lost: 0 },
  player: { won: 3, draw: 1, lost: 0 },
} as const;

/** Player rankings on My Performance: matches needed before a rank shows, and how far back "Up 3" looks. Change here. */
export const RANKING = { minMatches: 3, changeDays: 7 } as const;
/** Verified wins that earn an achievement (public profile). The first ones also drive My Account's milestones. */
export const WIN_MILESTONES = [1, 5, 10, 25, 50, 100, 250] as const;
export const REPORT_REASONS = ['harassment', 'fake', 'cheating', 'photo', 'other'] as const;
/** Public link to a player's profile. */
export const PLAYER_LINK_BASE = 'https://meramaidaan.app/squad/player/';

/** Public base URL for invite links (opens the app via the `meramaidaan` scheme / universal link). */
export const INVITE_LINK_BASE = 'https://meramaidaan.app/squad/join/';

// ---------- User badge (avatar): photo → icon → initials on the name colour ----------

/** The 8 name colours a player (or a captain, for the squad) can pick. Kept in step with the backend's CHECK list. */
export const NAME_COLORS = [
  { id: 'navy', name: 'Navy', hex: '#0B1633' },
  { id: 'royal', name: 'Royal blue', hex: '#2350B8' },
  { id: 'teal', name: 'Teal', hex: '#0F766E' },
  { id: 'red', name: 'Red', hex: '#C8323B' },
  { id: 'purple', name: 'Purple', hex: '#6B3FA0' },
  { id: 'amber', name: 'Amber', hex: '#B45309' },
  { id: 'pink', name: 'Pink', hex: '#BE185D' },
  { id: 'lime', name: 'Lime', hex: '#D7FF00' },
] as const;
export const LIME_NAME_COLOR = '#D7FF00';
const NAVY_TEXT = '#0B1633';
const sameHex = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
export const isNameColor = (v: unknown): v is string => typeof v === 'string' && NAME_COLORS.some((c) => sameHex(c.hex, v));
export const nameColorName = (hex: string) => NAME_COLORS.find((c) => sameHex(c.hex, hex))?.name ?? 'Custom';
/** Initials are white on every name colour except Lime, where they are navy (keeps 4.5:1 contrast). */
export const initialsColorOn = (hex: string) => (sameHex(hex, LIME_NAME_COLOR) ? NAVY_TEXT : '#FFFFFF');
/** Stable default for a new player or squad: picked from the id (same on every load), never Lime. */
export function defaultNameColor(id: string): string {
  const choices = NAME_COLORS.filter((c) => c.hex !== LIME_NAME_COLOR);
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h << 5) + h + id.charCodeAt(i)) >>> 0;
  return choices[h % choices.length]!.hex;
}

/** Built-in avatar icons. Add one here (with its image) and the badge screen and server validation pick it up. */
export const AVATAR_ICONS = [
  { id: 'bolt', name: 'Lightning', image: require('../assets/squad/icons/icon-bolt.png') },
  { id: 'star', name: 'Star', image: require('../assets/squad/icons/icon-star.png') },
  { id: 'shield', name: 'Shield', image: require('../assets/squad/icons/icon-shield.png') },
] as const;
export const isAvatarIconId = (v: unknown): v is string => typeof v === 'string' && AVATAR_ICONS.some((i) => i.id === v);
export const avatarIcon = (id: string | null | undefined) => (id ? AVATAR_ICONS.find((i) => i.id === id) : undefined);

/** Photo upload rules (the backend enforces the same and stores a 256 px square). */
export const AVATAR_PHOTO = { maxBytes: 5 * 1024 * 1024, storedPx: 256, mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] } as const;

// ---------- Sport badges (gold / silver / bronze by recent play; lime for squads; grey for "no matches yet") ----------

export type BadgeTier = 'gold' | 'silver' | 'bronze' | 'lime' | 'grey';
/** Matches in this many days decide a player's tiers. */
export const TIER_WINDOW_DAYS = 90;
export const TIER_STYLE: Record<BadgeTier, { label: string; ring: string; text: string }> = {
  gold: { label: 'Gold', ring: '#E8B931', text: '#9A6B00' },
  silver: { label: 'Silver', ring: '#B8C2D0', text: '#5B6A94' },
  bronze: { label: 'Bronze', ring: '#C9834A', text: '#9A5420' },
  grey: { label: 'New', ring: '#C5CCDB', text: '#5B6A94' },
  lime: { label: '', ring: '#D7FF00', text: '#0B1633' },
};

/** One static map (React Native needs static requires). Pickleball art is ready for when it becomes a Squad sport. */
const SPORT_BADGES: Record<string, Record<BadgeTier, number>> = {
  football: {
    gold: require('../assets/squad/badges/football-gold.png'),
    silver: require('../assets/squad/badges/football-silver.png'),
    bronze: require('../assets/squad/badges/football-bronze.png'),
    lime: require('../assets/squad/badges/football-lime.png'),
    grey: require('../assets/squad/badges/football-grey.png'),
  },
  cricket: {
    gold: require('../assets/squad/badges/cricket-gold.png'),
    silver: require('../assets/squad/badges/cricket-silver.png'),
    bronze: require('../assets/squad/badges/cricket-bronze.png'),
    lime: require('../assets/squad/badges/cricket-lime.png'),
    grey: require('../assets/squad/badges/cricket-grey.png'),
  },
  badminton: {
    gold: require('../assets/squad/badges/badminton-gold.png'),
    silver: require('../assets/squad/badges/badminton-silver.png'),
    bronze: require('../assets/squad/badges/badminton-bronze.png'),
    lime: require('../assets/squad/badges/badminton-lime.png'),
    grey: require('../assets/squad/badges/badminton-grey.png'),
  },
  volleyball: {
    gold: require('../assets/squad/badges/volleyball-gold.png'),
    silver: require('../assets/squad/badges/volleyball-silver.png'),
    bronze: require('../assets/squad/badges/volleyball-bronze.png'),
    lime: require('../assets/squad/badges/volleyball-lime.png'),
    grey: require('../assets/squad/badges/volleyball-grey.png'),
  },
  pickleball: {
    gold: require('../assets/squad/badges/pickleball-gold.png'),
    silver: require('../assets/squad/badges/pickleball-silver.png'),
    bronze: require('../assets/squad/badges/pickleball-bronze.png'),
    lime: require('../assets/squad/badges/pickleball-lime.png'),
    grey: require('../assets/squad/badges/pickleball-grey.png'),
  },
};
export const sportBadgeImage = (sport: string, tier: BadgeTier): number | undefined => SPORT_BADGES[sport]?.[tier];
