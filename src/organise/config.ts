/**
 * Organise a tournament: everything configurable lives here (organisation types, roles, sports and formats,
 * schedule defaults, the MM service catalogue). The server and the screens read only this file, so a sport,
 * a format or a service is added in one place. Phase 2: served by the backend (see docs/organise/API.md).
 */

// ---------- Organisations ----------
export const ORG_TYPES = [
  { id: 'club', label: 'Sports Club' },
  { id: 'academy', label: 'Sports Academy' },
  { id: 'association', label: 'Sports Association' },
  { id: 'federation', label: 'Sports Federation' },
  { id: 'school', label: 'School' },
  { id: 'college', label: 'College / University' },
  { id: 'event_company', label: 'Event Management Company' },
  { id: 'other', label: 'Other' },
] as const;
export type OrgType = (typeof ORG_TYPES)[number]['id'];
export const orgTypeLabel = (id: string) => ORG_TYPES.find((t) => t.id === id)?.label ?? id;
/** Types for which the registration certificate (and number) is optional. */
export const REG_OPTIONAL_TYPES: readonly string[] = ['school', 'college', 'other'];
export const regOptional = (type: string) => REG_OPTIONAL_TYPES.includes(type);
/** Designations offered for the authorised representative. */
export const DESIGNATIONS = ['President', 'Secretary', 'Treasurer', 'Director', 'Principal', 'Head of Department', 'Coach', 'Manager', 'Owner'] as const;

/**
 * An organisation is checked twice, separately: the organisation itself and its authorised representative.
 * It can prepare and submit tournaments while the checks run, and publish only when both are verified.
 */
export const ORG_CHECKS = [
  { id: 'organisation', label: 'Organisation' },
  { id: 'representative', label: 'Authorised representative' },
] as const;
export type OrgCheck = (typeof ORG_CHECKS)[number]['id'];
export const CHECK_STATUSES = ['pending', 'in_review', 'verified', 'changes_required', 'rejected'] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];
/** Organisation statuses that may prepare and submit tournaments (publishing still needs 'verified'). */
export const ORG_CAN_PREPARE: readonly string[] = ['submitted', 'under_review', 'changes_required', 'verified'];

export const ORG_STATUSES = ['not_submitted', 'submitted', 'under_review', 'changes_required', 'verified', 'rejected', 'suspended'] as const;
export type OrgStatus = (typeof ORG_STATUSES)[number];

/** What each member role may do. The owner is the authorised representative who registered the organisation. */
export const ORG_ROLES = ['owner', 'admin', 'organiser', 'viewer'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];
export type OrgPermission = 'manage_org' | 'manage_members' | 'manage_venues' | 'create_tournament' | 'publish';
export const ROLE_PERMISSIONS: Record<OrgRole, readonly OrgPermission[]> = {
  owner: ['manage_org', 'manage_members', 'manage_venues', 'create_tournament', 'publish'],
  admin: ['manage_org', 'manage_members', 'manage_venues', 'create_tournament', 'publish'],
  organiser: ['manage_venues', 'create_tournament'],
  viewer: [],
};
/** How many organisations one account can own (owner's rule, Dec 2026). Organisations you only help with don't count. */
export const MAX_ORGANISATIONS = 4;
export const ROLE_LABEL: Record<OrgRole, string> = { owner: 'Owner · authorised representative', admin: 'Admin', organiser: 'Organiser', viewer: 'Viewer' };
export const can = (role: OrgRole | null | undefined, p: OrgPermission) => !!role && ROLE_PERMISSIONS[role].includes(p);

/** Kerala launch: the districts offered in pickers (free text is not accepted, so filters stay clean). */
export const KERALA_DISTRICTS = [
  'Thiruvananthapuram',
  'Kollam',
  'Pathanamthitta',
  'Alappuzha',
  'Kottayam',
  'Idukki',
  'Ernakulam',
  'Thrissur',
  'Palakkad',
  'Malappuram',
  'Kozhikode',
  'Wayanad',
  'Kannur',
  'Kasaragod',
] as const;
export const STATES = ['Kerala'] as const;
type District = (typeof KERALA_DISTRICTS)[number];

/** District headquarters, to sort suggested venues by distance from the organiser. */
export const DISTRICT_CENTRES: Record<District, { lat: number; lng: number }> = {
  Thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  Kollam: { lat: 8.8932, lng: 76.6141 },
  Pathanamthitta: { lat: 9.2648, lng: 76.787 },
  Alappuzha: { lat: 9.4981, lng: 76.3388 },
  Kottayam: { lat: 9.5916, lng: 76.5222 },
  Idukki: { lat: 9.8494, lng: 76.971 },
  Ernakulam: { lat: 9.9816, lng: 76.2999 },
  Thrissur: { lat: 10.5276, lng: 76.2144 },
  Palakkad: { lat: 10.7867, lng: 76.6548 },
  Malappuram: { lat: 11.051, lng: 76.0711 },
  Kozhikode: { lat: 11.2588, lng: 75.7804 },
  Wayanad: { lat: 11.6854, lng: 76.132 },
  Kannur: { lat: 11.8745, lng: 75.3704 },
  Kasaragod: { lat: 12.4996, lng: 74.9869 },
};

/** Panchayats and municipalities offered per district ("Other" takes free text). */
export const LOCAL_BODIES: Record<District, readonly string[]> = {
  Thiruvananthapuram: ['Thiruvananthapuram Corporation', 'Neyyattinkara', 'Nedumangad', 'Attingal', 'Varkala', 'Kazhakkoottam'],
  Kollam: ['Kollam Corporation', 'Karunagappally', 'Kottarakkara', 'Punalur', 'Paravur'],
  Pathanamthitta: ['Pathanamthitta', 'Thiruvalla', 'Adoor', 'Pandalam'],
  Alappuzha: ['Alappuzha', 'Cherthala', 'Kayamkulam', 'Mavelikkara', 'Chengannur', 'Haripad'],
  Kottayam: ['Kottayam', 'Changanassery', 'Pala', 'Vaikom', 'Ettumanoor', 'Erattupetta'],
  Idukki: ['Thodupuzha', 'Kattappana', 'Adimali', 'Munnar', 'Nedumkandam'],
  Ernakulam: ['Kochi Corporation', 'Thrippunithura', 'Thrikkakara', 'Kalamassery', 'Aluva', 'Perumbavoor', 'Muvattupuzha', 'Angamaly', 'Kothamangalam', 'Maradu'],
  Thrissur: ['Thrissur Corporation', 'Chalakudy', 'Irinjalakuda', 'Kodungallur', 'Guruvayur', 'Kunnamkulam'],
  Palakkad: ['Palakkad', 'Ottapalam', 'Shoranur', 'Chittur-Thathamangalam', 'Mannarkkad'],
  Malappuram: ['Malappuram', 'Manjeri', 'Perinthalmanna', 'Tirur', 'Ponnani', 'Nilambur'],
  Kozhikode: ['Kozhikode Corporation', 'Vadakara', 'Koyilandy', 'Feroke', 'Ramanattukara'],
  Wayanad: ['Kalpetta', 'Mananthavady', 'Sulthan Bathery'],
  Kannur: ['Kannur', 'Thalassery', 'Payyanur', 'Taliparamba', 'Mattannur'],
  Kasaragod: ['Kasaragod', 'Kanhangad', 'Nileshwaram'],
};

/**
 * Kerala PIN code → town and district, by the longest matching prefix. Covers the launch districts well enough to
 * fill the address in; the organiser can correct it. Phase 2: India Post's PIN directory, served by the backend.
 */
const PIN_PREFIXES: readonly (readonly [string, string, District])[] = [
  ['695', 'Thiruvananthapuram', 'Thiruvananthapuram'],
  ['6951', 'Attingal', 'Thiruvananthapuram'],
  ['691', 'Kollam', 'Kollam'],
  ['6905', 'Karunagappally', 'Kollam'],
  ['690', 'Kayamkulam', 'Alappuzha'],
  ['689', 'Thiruvalla', 'Pathanamthitta'],
  ['6896', 'Pathanamthitta', 'Pathanamthitta'],
  ['68912', 'Chengannur', 'Alappuzha'],
  ['688', 'Alappuzha', 'Alappuzha'],
  ['686', 'Kottayam', 'Kottayam'],
  ['6866', 'Muvattupuzha', 'Ernakulam'],
  ['685', 'Thodupuzha', 'Idukki'],
  ['682', 'Kochi', 'Ernakulam'],
  ['6823', 'Thrippunithura', 'Ernakulam'],
  ['683', 'Aluva', 'Ernakulam'],
  ['6835', 'Perumbavoor', 'Ernakulam'],
  ['680', 'Thrissur', 'Thrissur'],
  ['6806', 'Chalakudy', 'Thrissur'],
  ['678', 'Palakkad', 'Palakkad'],
  ['679', 'Perinthalmanna', 'Malappuram'],
  ['6791', 'Ottapalam', 'Palakkad'],
  ['676', 'Malappuram', 'Malappuram'],
  ['673', 'Kozhikode', 'Kozhikode'],
  ['67312', 'Kalpetta', 'Wayanad'],
  ['67359', 'Sulthan Bathery', 'Wayanad'],
  ['6706', 'Mananthavady', 'Wayanad'],
  ['670', 'Kannur', 'Kannur'],
  ['671', 'Kasaragod', 'Kasaragod'],
];
/** Town and district for a 6-digit Kerala PIN, or null when it isn't one we know. */
export function pinLookup(pin: string): { city: string; district: District } | null {
  const p = pin.replace(/\s/g, '');
  if (!/^6[7-9]\d{4}$/.test(p)) return null;
  let best: (typeof PIN_PREFIXES)[number] | null = null;
  for (const row of PIN_PREFIXES) if (p.startsWith(row[0]) && (!best || row[0].length > best[0].length)) best = row;
  return best ? { city: best[1], district: best[2] } : null;
}

export const ORG_DOC_KINDS = [
  { id: 'registration', label: 'Registration certificate' },
  { id: 'authorisation', label: 'Authorisation letter' },
  { id: 'id_proof', label: 'Representative ID proof' },
  { id: 'other', label: 'Other supporting document' },
] as const;
export type OrgDocKind = (typeof ORG_DOC_KINDS)[number]['id'];

// ---------- Venues ----------
export const VENUE_TYPES = [
  { id: 'ground', label: 'Ground' },
  { id: 'stadium', label: 'Stadium' },
  { id: 'indoor', label: 'Indoor Court' },
  { id: 'complex', label: 'Sports Complex' },
] as const;
export type VenueType = (typeof VENUE_TYPES)[number]['id'];
export const venueTypeLabel = (id: string) => VENUE_TYPES.find((t) => t.id === id)?.label ?? id;

export const FACILITIES = [
  'Floodlights',
  'Changing rooms',
  'Washrooms',
  'Drinking water',
  'Parking',
  'Seating',
  'First aid room',
  'Scoreboard',
  'Nets',
  'Canteen',
  'Power backup',
  'Wheelchair access',
] as const;

/** Organisation venue: owned or managed by the organisation. External: a third-party venue used with a booking or permission. */
export type VenueOwnership = 'organisation' | 'external';
export const AUTH_KINDS = [
  { id: 'owned', label: 'Owned by the organisation', ownership: 'organisation' },
  { id: 'lease', label: 'Lease / management agreement', ownership: 'organisation' },
  { id: 'booking', label: 'Booking confirmation', ownership: 'external' },
  { id: 'permission', label: 'Permission letter from the venue', ownership: 'external' },
] as const;
export type AuthKind = (typeof AUTH_KINDS)[number]['id'];

// ---------- Sports and formats ----------
export const TOURNAMENT_FORMATS = [
  { id: 'league', label: 'League', hint: 'Every team plays the others; the table decides the winner.' },
  { id: 'knockout', label: 'Knockout', hint: 'Lose once and you are out.' },
  { id: 'round_robin', label: 'Round Robin', hint: 'All play all, in rounds.' },
  { id: 'group_knockout', label: 'Group Stage + Knockout', hint: 'Groups first, then the top teams go to knockouts.' },
] as const;
export type FormatType = (typeof TOURNAMENT_FORMATS)[number]['id'];
export const formatLabel = (id: string) => TOURNAMENT_FORMATS.find((f) => f.id === id)?.label ?? id;

/** How a match's length is measured and how teams are separated on a points table. Never hard-coded in the core. */
export type DurationUnit = 'minutes' | 'overs' | 'sets' | 'points';
export type SportConfig = {
  id: string;
  name: string;
  formats: readonly FormatType[];
  /** Defaults for a new tournament; the organiser can change them within the limits. */
  playersPerTeam: number;
  squadSize: number;
  substitutes: number;
  matchDuration: number;
  durationUnit: DurationUnit;
  teamSize: { min: number; max: number };
  /** Individual (singles / doubles pair) entry is possible. */
  individual: boolean;
  /** Tie-break column on the points table. */
  tieBreak: string;
  /** "Standard <sport> rules": the one-line summary shown on the toggle, and the full text saved on the tournament. */
  rulesLine: string;
  standardRules: readonly string[];
  /** Points-table rules and how scores are read. `tieBreakKind` picks a calculator in rules.ts (no sport logic in the core). */
  scoring: Scoring;
};
export type TieBreakKind = 'nrr' | 'difference' | 'ratio';
export type Scoring = {
  win: number;
  draw: number;
  loss: number;
  /** Can a match end level? (Knockouts always need a winner.) */
  draws: boolean;
  /** What the score counts: runs, goals, sets, points. */
  unit: string;
  tieBreakKind: TieBreakKind;
  /** Short column label on the table (NRR, GD, SR, PD). */
  tieBreakShort: string;
  /** Overs faced per side are entered with the score (for net run rate). */
  overs: boolean;
};
export const TOURNAMENT_SPORTS: readonly SportConfig[] = [
  {
    id: 'cricket',
    name: 'Cricket',
    formats: ['league', 'knockout', 'round_robin', 'group_knockout'],
    playersPerTeam: 11,
    squadSize: 15,
    substitutes: 4,
    matchDuration: 10,
    durationUnit: 'overs',
    teamSize: { min: 6, max: 16 },
    individual: false,
    tieBreak: 'Net run rate',
    scoring: { win: 2, draw: 1, loss: 0, draws: true, unit: 'runs', tieBreakKind: 'nrr', tieBreakShort: 'NRR', overs: true },
    rulesLine: 'MCC laws, 10 overs a side · umpires’ decisions are final',
    standardRules: [
      'Played under MCC laws, 10 overs a side unless the fixtures say otherwise.',
      'Each bowler bowls at most 2 overs.',
      'Teams report 30 minutes before the start; a team more than 15 minutes late forfeits.',
      'Umpires’ decisions are final.',
      'Ties are decided by a one-over eliminator.',
    ],
  },
  {
    id: 'football',
    name: 'Football',
    formats: ['league', 'knockout', 'round_robin', 'group_knockout'],
    playersPerTeam: 7,
    squadSize: 12,
    substitutes: 5,
    matchDuration: 40,
    durationUnit: 'minutes',
    teamSize: { min: 5, max: 18 },
    individual: false,
    tieBreak: 'Goal difference',
    scoring: { win: 3, draw: 1, loss: 0, draws: true, unit: 'goals', tieBreakKind: 'difference', tieBreakShort: 'GD', overs: false },
    rulesLine: 'IFAB laws, 7-a-side, 2 × 20 minutes',
    standardRules: [
      'Played under IFAB laws, 7-a-side, two halves of 20 minutes.',
      'Rolling substitutions.',
      'Teams report 30 minutes before kick-off; a team more than 10 minutes late forfeits.',
      'The referee’s decisions are final.',
      'Knockout ties go straight to penalties.',
    ],
  },
  {
    id: 'badminton',
    name: 'Badminton',
    formats: ['knockout', 'round_robin', 'group_knockout'],
    playersPerTeam: 2,
    squadSize: 3,
    substitutes: 1,
    matchDuration: 3,
    durationUnit: 'sets',
    teamSize: { min: 1, max: 6 },
    individual: true,
    tieBreak: 'Set ratio',
    scoring: { win: 2, draw: 0, loss: 0, draws: false, unit: 'sets', tieBreakKind: 'ratio', tieBreakShort: 'SR', overs: false },
    rulesLine: 'BWF, 21 points, best of 3',
    standardRules: [
      'Played under BWF laws: rally scoring to 21 points, best of 3 games.',
      'Players report 15 minutes before their match; more than 10 minutes late is a walkover.',
      'Feather shuttles are provided by the organiser.',
      'The umpire’s decisions are final.',
    ],
  },
  {
    id: 'volleyball',
    name: 'Volleyball',
    formats: ['league', 'knockout', 'round_robin', 'group_knockout'],
    playersPerTeam: 6,
    squadSize: 10,
    substitutes: 4,
    matchDuration: 3,
    durationUnit: 'sets',
    teamSize: { min: 6, max: 12 },
    individual: false,
    tieBreak: 'Set ratio',
    scoring: { win: 2, draw: 0, loss: 0, draws: false, unit: 'sets', tieBreakKind: 'ratio', tieBreakShort: 'SR', overs: false },
    rulesLine: 'FIVB, 25 points, best of 3',
    standardRules: [
      'Played under FIVB rules: sets to 25 points, best of 3 (deciding set to 15).',
      'Teams report 30 minutes before their match.',
      'The referee’s decisions are final.',
    ],
  },
  {
    id: 'pickleball',
    name: 'Pickleball',
    formats: ['knockout', 'round_robin', 'group_knockout'],
    playersPerTeam: 2,
    squadSize: 2,
    substitutes: 0,
    matchDuration: 11,
    durationUnit: 'points',
    teamSize: { min: 1, max: 2 },
    individual: true,
    tieBreak: 'Point difference',
    scoring: { win: 2, draw: 0, loss: 0, draws: false, unit: 'games', tieBreakKind: 'difference', tieBreakShort: 'PD', overs: false },
    rulesLine: 'USA Pickleball, 11 points, win by 2',
    standardRules: [
      'Played under USA Pickleball rules: games to 11, win by 2.',
      'Players report 15 minutes before their match.',
      'Paddles must be on the approved list.',
      'The referee’s decisions are final.',
    ],
  },
];
export const sportConfig = (id: string) => TOURNAMENT_SPORTS.find((s) => s.id === id);
export const sportName = (id: string) => sportConfig(id)?.name ?? id;
export const DURATION_LABEL: Record<DurationUnit, string> = { minutes: 'minutes', overs: 'overs per side', sets: 'sets (best of)', points: 'points per game' };

export const TOURNAMENT_CATEGORIES = ['Open', 'Under 19', 'Under 15', 'Women', 'Men', 'Veterans 40+', 'Club', 'Corporate', 'School', 'College'] as const;
export const AGE_CATEGORIES = ['Open', 'U-11', 'U-14', 'U-17', 'U-19', '35+'] as const;
export const GENDER_CATEGORIES = ['Open', 'Men', 'Women', 'Mixed'] as const;
export const SKILL_LEVELS = ['All levels', 'Beginner', 'Intermediate', 'Advanced'] as const;
export const REGISTRATION_DOCS = ['Player ID proof', 'Age proof', 'School / college ID', 'Club membership card', 'Medical fitness certificate', 'Parent consent (minors)'] as const;

// ---------- Schedule ----------
/**
 * Suggested defaults, in days before the tournament starts. Not universal limits: an authorised organiser can move
 * them, inside the hard rules in rules.ts (order of dates, registration closes before the start).
 */
export const SCHEDULE_DEFAULTS = { createAtLeast: 30, createAtMost: 90, regClose: 4, teamConfirm: 3, squadDeadline: 2, fixturesDate: 1 } as const;
/** Mera Maidaan's standard terms and cancellation policy: shown to the organiser, not typed. */
export const MM_TERMS =
  'Mera Maidaan standard terms: entries are confirmed by the organiser, teams follow the tournament rules and the officials’ decisions, and fees are refunded as per the cancellation policy.';
export const DEFAULT_CANCELLATION = 'Full refund until registration closes. If the tournament is cancelled, every entry fee is refunded.';
export const CANCELLATION_LINE = 'refund until registration closes';
/** Hard limits. */
export const SCHEDULE_LIMITS = { maxDurationDays: 60, maxLeadDays: 365 } as const;

// ---------- Management model and MM services ----------
export const MANAGEMENT_MODELS = [
  {
    id: 'organisation',
    label: 'Organisation Managed',
    short: 'You run it',
    body: 'Your organisation conducts the tournament. Mera Maidaan verifies it, lists it and gives you the registration and management tools.',
  },
  {
    id: 'supported',
    label: 'MM Supported',
    short: 'You run it, MM helps',
    body: 'You conduct the tournament and book the services you need from Mera Maidaan: officials, scoring, media, equipment and event support.',
  },
  {
    id: 'mm_organised',
    label: 'MM Organised',
    short: 'MM runs it',
    body: 'Mera Maidaan plans and runs the tournament for you, under a quotation and service agreement. Not confirmed until MM has assessed the scope.',
  },
  {
    id: 'mm_managed',
    label: 'MM Managed',
    short: 'Set for individual organisers',
    body: 'Mera Maidaan plans, approves, publishes and runs your tournament. You send your requirements and follow its status.',
  },
] as const;
export type ManagementModel = (typeof MANAGEMENT_MODELS)[number]['id'];
export const modelLabel = (id: string) => MANAGEMENT_MODELS.find((m) => m.id === id)?.label ?? id;
/** The models an organisation picks from. 'mm_managed' is fixed for individual organisers and never offered to organisations. */
export const ORG_MODELS = MANAGEMENT_MODELS.filter((m) => m.id !== 'mm_managed');
/** Run by Mera Maidaan: only MM operates them (registrations, fixtures, results, officials). */
export const MM_RUN_MODELS: readonly ManagementModel[] = ['mm_organised', 'mm_managed'];
/** What Mera Maidaan handles for an MM Managed (individual) tournament. */
export const MM_MANAGED_SCOPE = ['Planning', 'Venue', 'Registration', 'Referees & umpires', 'Fixtures', 'Live scoring', 'Operations', 'Results'] as const;
/**
 * The short service checklist on step 2, each mapped to a catalogue service (officials depend on the sport).
 * Quantities and dates are filled in from the tournament; MM quotes the details.
 */
export const QUICK_SERVICES = [
  { id: 'ref', label: 'Referees & officials' },
  { id: 'score', label: 'Live scoring' },
  { id: 'media', label: 'Photography & media' },
  { id: 'board', label: 'Scoreboard' },
  { id: 'fix', label: 'Fixtures & points table' },
  { id: 'infra', label: 'Event infrastructure' },
  { id: 'med', label: 'Medical & safety' },
] as const;
export type QuickServiceId = (typeof QUICK_SERVICES)[number]['id'];
export const quickServiceId = (q: QuickServiceId, sport: string) =>
  ({ ref: sport === 'cricket' ? 'umpires' : 'referees', score: 'live_scoring', media: 'photography', board: 'scoreboard', fix: 'fixtures', infra: 'pa_system', med: 'first_aid' })[
    q
  ];
/** Optional extras an individual can add to MM Managed (quoted separately). */
export const INDIVIDUAL_EXTRAS = [
  { id: 'media', label: 'Photography & media' },
  { id: 'infra', label: 'Event infrastructure & support' },
] as const;

/** An individual organiser's request, as one tracker (derived from the tournament and its MM Managed request). */
export const REQUEST_STAGES = [
  { id: 'draft', label: 'Draft' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'under_review', label: 'Under review' },
  { id: 'quotation_sent', label: 'Quotation sent' },
  { id: 'awaiting_confirmation', label: 'Awaiting confirmation' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'in_preparation', label: 'In preparation' },
  { id: 'live', label: 'Live' },
  { id: 'completed', label: 'Completed' },
] as const;
export type RequestStage = (typeof REQUEST_STAGES)[number]['id'];
export const IDENTITY_STATUSES = ['none', 'pending', 'verified', 'rejected'] as const;
export type IdentityStatus = (typeof IDENTITY_STATUSES)[number];

/** Who handles each part of the tournament. Organisations pick per row; MM rows become service requests. */
export const RESPONSIBILITIES = [
  { id: 'venue', label: 'Venue arrangements', service: null },
  { id: 'registration', label: 'Team registration', service: null },
  { id: 'team_approval', label: 'Team approvals', service: null },
  { id: 'referees', label: 'Referees / umpires', service: 'referees' },
  { id: 'scoring', label: 'Live scoring', service: 'live_scoring' },
  { id: 'fixtures', label: 'Fixtures & points table', service: 'fixtures' },
  { id: 'photography', label: 'Photography', service: 'photography' },
  { id: 'streaming', label: 'Live streaming', service: 'live_streaming' },
  { id: 'pa_system', label: 'PA system', service: 'pa_system' },
  { id: 'equipment', label: 'Sports equipment', service: 'equipment' },
  { id: 'awards', label: 'Trophies & medals', service: 'trophies' },
  { id: 'medical', label: 'First aid & medical', service: 'first_aid' },
  { id: 'security', label: 'Security', service: 'security' },
] as const;
export type ResponsibilityId = (typeof RESPONSIBILITIES)[number]['id'];
export type Party = 'organisation' | 'mm';

export const SERVICE_CATEGORIES = [
  { id: 'officials', label: 'Officials and Personnel', icon: 'whistle' },
  { id: 'technology', label: 'Technology', icon: 'monitor-dashboard' },
  { id: 'media', label: 'Media and Broadcasting', icon: 'camera-outline' },
  { id: 'infrastructure', label: 'Event Infrastructure', icon: 'microphone-outline' },
  { id: 'equipment', label: 'Sports Equipment and Awards', icon: 'trophy-outline' },
  { id: 'support', label: 'Event Support', icon: 'medical-bag' },
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]['id'];

/**
 * The MM service catalogue. `price` is a starting price per `unit` in INR, or null when it is quoted per request.
 * `leadDays`: book at least this many days before the tournament starts. Pricing is configuration, not code.
 */
export type CatalogueService = {
  id: string;
  category: ServiceCategory;
  name: string;
  description: string;
  unit: string;
  price: number | null;
  leadDays: number;
  available: boolean;
};
export const SERVICE_CATALOGUE: readonly CatalogueService[] = [
  {
    id: 'referees',
    category: 'officials',
    name: 'Referees',
    description: 'Certified referees for football, volleyball, badminton and pickleball.',
    unit: 'official / day',
    price: 1500,
    leadDays: 7,
    available: true,
  },
  { id: 'umpires', category: 'officials', name: 'Umpires', description: 'KCA-panel umpires for cricket matches.', unit: 'umpire / day', price: 1800, leadDays: 7, available: true },
  { id: 'scorers', category: 'officials', name: 'Scorers', description: 'Scorers trained on MM Live Scoring.', unit: 'scorer / day', price: 900, leadDays: 5, available: true },
  {
    id: 'commissioner',
    category: 'officials',
    name: 'Match commissioner',
    description: 'Oversees conduct, disputes and match reports.',
    unit: 'day',
    price: 2500,
    leadDays: 10,
    available: true,
  },
  {
    id: 'tech_officials',
    category: 'officials',
    name: 'Technical officials',
    description: 'Line judges, timekeepers and table officials.',
    unit: 'official / day',
    price: 1000,
    leadDays: 7,
    available: true,
  },
  {
    id: 'coordinator',
    category: 'officials',
    name: 'Tournament coordinator',
    description: 'An MM coordinator on site to run the day with you.',
    unit: 'day',
    price: 3000,
    leadDays: 10,
    available: true,
  },
  {
    id: 'live_scoring',
    category: 'technology',
    name: 'MM Live Scoring',
    description: 'Ball-by-ball / point-by-point scoring on the app, with live scorecards.',
    unit: 'tournament',
    price: 2500,
    leadDays: 3,
    available: true,
  },
  {
    id: 'scoreboard',
    category: 'technology',
    name: 'Digital scoreboard',
    description: 'LED or TV scoreboard driven by MM Live Scoring.',
    unit: 'screen / day',
    price: 4000,
    leadDays: 7,
    available: true,
  },
  {
    id: 'fixtures',
    category: 'technology',
    name: 'Fixture generation',
    description: 'Draws, schedules and match slots generated for your format.',
    unit: 'tournament',
    price: 0,
    leadDays: 2,
    available: true,
  },
  {
    id: 'points_table',
    category: 'technology',
    name: 'Points table',
    description: 'Automatic standings with the sport’s tie-break.',
    unit: 'tournament',
    price: 0,
    leadDays: 2,
    available: true,
  },
  {
    id: 'match_stats',
    category: 'technology',
    name: 'Match statistics',
    description: 'Player and team stats from verified results.',
    unit: 'tournament',
    price: 1500,
    leadDays: 3,
    available: true,
  },
  {
    id: 'photography',
    category: 'media',
    name: 'Match photography',
    description: 'A photographer for matches and the awards ceremony.',
    unit: 'photographer / day',
    price: 4500,
    leadDays: 7,
    available: true,
  },
  {
    id: 'highlights',
    category: 'media',
    name: 'Match highlights',
    description: 'Edited highlight reels for social media.',
    unit: 'match',
    price: 2000,
    leadDays: 7,
    available: true,
  },
  {
    id: 'video_recording',
    category: 'media',
    name: 'Video recording',
    description: 'Full-match recording, one or two cameras.',
    unit: 'day',
    price: 6000,
    leadDays: 10,
    available: true,
  },
  {
    id: 'live_streaming',
    category: 'media',
    name: 'Live streaming',
    description: 'Multi-camera stream with score overlay.',
    unit: 'day',
    price: null,
    leadDays: 14,
    available: true,
  },
  {
    id: 'promo_content',
    category: 'media',
    name: 'Promotional content',
    description: 'Posters, reels and announcements before the event.',
    unit: 'package',
    price: 3500,
    leadDays: 10,
    available: true,
  },
  {
    id: 'reg_desk',
    category: 'infrastructure',
    name: 'Registration desk',
    description: 'Staffed check-in desk with team kits.',
    unit: 'day',
    price: 2000,
    leadDays: 5,
    available: true,
  },
  { id: 'pa_system', category: 'infrastructure', name: 'PA system', description: 'Speakers, mixer and an operator.', unit: 'day', price: 3500, leadDays: 5, available: true },
  {
    id: 'microphones',
    category: 'infrastructure',
    name: 'Microphones',
    description: 'Wireless microphones for commentary and the stage.',
    unit: 'mic / day',
    price: 500,
    leadDays: 5,
    available: true,
  },
  {
    id: 'counters',
    category: 'infrastructure',
    name: 'Event counters',
    description: 'Help desk, kit and food counters.',
    unit: 'counter / day',
    price: 1500,
    leadDays: 7,
    available: true,
  },
  {
    id: 'seating',
    category: 'infrastructure',
    name: 'Seating arrangements',
    description: 'Chairs and shamiana for teams and spectators.',
    unit: 'request',
    price: null,
    leadDays: 10,
    available: true,
  },
  {
    id: 'stage',
    category: 'infrastructure',
    name: 'Stage and award setup',
    description: 'Stage, backdrop and podium for the ceremony.',
    unit: 'request',
    price: null,
    leadDays: 14,
    available: true,
  },
  {
    id: 'equipment',
    category: 'equipment',
    name: 'Sports equipment',
    description: 'Match balls, stumps, nets, posts and shuttles for the sport.',
    unit: 'request',
    price: null,
    leadDays: 7,
    available: true,
  },
  {
    id: 'trophies',
    category: 'equipment',
    name: 'Trophies',
    description: 'Winner, runner-up and individual award trophies.',
    unit: 'set',
    price: 6000,
    leadDays: 14,
    available: true,
  },
  { id: 'medals', category: 'equipment', name: 'Medals', description: 'Gold, silver and bronze medals.', unit: 'medal', price: 150, leadDays: 14, available: true },
  {
    id: 'certificates',
    category: 'equipment',
    name: 'Certificates',
    description: 'Participation and merit certificates, printed.',
    unit: 'certificate',
    price: 40,
    leadDays: 7,
    available: true,
  },
  { id: 'jerseys', category: 'equipment', name: 'Jerseys and bibs', description: 'Printed jerseys or training bibs.', unit: 'piece', price: 450, leadDays: 21, available: true },
  { id: 'first_aid', category: 'support', name: 'First aid', description: 'A first-aid desk with a trained attendant.', unit: 'day', price: 2500, leadDays: 5, available: true },
  {
    id: 'ambulance',
    category: 'support',
    name: 'Medical and ambulance coordination',
    description: 'Ambulance on standby and a tie-up with a nearby hospital.',
    unit: 'day',
    price: null,
    leadDays: 10,
    available: true,
  },
  {
    id: 'security',
    category: 'support',
    name: 'Security personnel',
    description: 'Trained security staff for the venue.',
    unit: 'guard / day',
    price: 1200,
    leadDays: 7,
    available: true,
  },
  {
    id: 'volunteers',
    category: 'support',
    name: 'Volunteers',
    description: 'Volunteers for registration, ball duty and crowd help.',
    unit: 'volunteer / day',
    price: 500,
    leadDays: 7,
    available: true,
  },
  {
    id: 'ground_maintenance',
    category: 'support',
    name: 'Ground maintenance',
    description: 'Pitch and court preparation between matches.',
    unit: 'day',
    price: 3000,
    leadDays: 7,
    available: true,
  },
  {
    id: 'refreshments',
    category: 'support',
    name: 'Refreshments',
    description: 'Water, juice and snacks for teams and officials.',
    unit: 'person / day',
    price: 120,
    leadDays: 5,
    available: true,
  },
];
export const catalogueService = (id: string) => SERVICE_CATALOGUE.find((s) => s.id === id);

/** Service request lifecycle (MM Admin moves it forward). */
export const SERVICE_STATUSES = ['requested', 'quotation_sent', 'accepted', 'confirmed', 'assigned', 'in_progress', 'completed', 'cancelled'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];
export const SERVICE_STATUS_LABEL: Record<ServiceStatus, string> = {
  requested: 'Requested',
  quotation_sent: 'Quotation sent',
  accepted: 'Accepted',
  confirmed: 'Payment / contract confirmed',
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// ---------- Tournament statuses ----------
export const TOURNAMENT_STATUSES = ['draft', 'submitted', 'under_review', 'changes_required', 'approved', 'rejected', 'published', 'suspended', 'withdrawn'] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

/** Fields whose change after approval needs MM review (logged with before / after). */
export const MATERIAL_FIELDS = [
  'basics.name',
  'basics.sport',
  'format.type',
  'format.maxTeams',
  'venues',
  'schedule.startDate',
  'schedule.endDate',
  'schedule.regOpen',
  'schedule.regClose',
  'registration.fee',
  'registration.feeType',
  'registration.age',
  'registration.gender',
  'prizes.winner',
  'prizes.runnerUp',
  'prizes.refundPolicy',
] as const;

/** Shortest comment an organiser can send with a withdrawal request. */
export const WITHDRAW_NOTE_MIN = 5;

/** MM Admin accounts. Phase 2: a role on the verified access token, checked by the backend. */
export const MM_ADMIN_IDS: readonly string[] = ['MM_admin01'];

/** MM Admin's review checklist. Every item must be ticked before a tournament can be approved. */
export const REVIEW_CHECKLIST = [
  { id: 'organisation', label: 'Organisation verified' },
  { id: 'organiser', label: 'Organiser is authorised' },
  { id: 'authenticity', label: 'Tournament is genuine' },
  { id: 'venue', label: 'Venue details and usage authorisation' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'format', label: 'Sport and format' },
  { id: 'registration', label: 'Registration rules' },
  { id: 'fee', label: 'Entry fee' },
  { id: 'prizes', label: 'Prize information' },
  { id: 'rules', label: 'Rules and conditions' },
  { id: 'services', label: 'Requested MM services' },
] as const;

/** Files accepted for documents, posters, logos and photos. */
export const UPLOAD_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  documentTypes: ['application/pdf', 'image/jpeg', 'image/png'],
  imageTypes: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

/** Phase 3: entries, matches, officials. */
export const ENTRY_STATUSES = ['pending', 'approved', 'rejected', 'withdrawn'] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];
export const MATCH_STATUSES = ['scheduled', 'upcoming', 'live', 'completed', 'postponed', 'cancelled'] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];
export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  scheduled: 'Scheduled',
  upcoming: 'Upcoming',
  live: 'Live',
  completed: 'Completed',
  postponed: 'Postponed',
  cancelled: 'Cancelled',
};
export const COMPLAINT_STATUSES = ['open', 'in_review', 'resolved', 'dismissed'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/** Phase 5: MM-verified officials and crew (the marketplace). Rates are configuration, per day in INR. */
export type OfficialRole = 'referee' | 'umpire' | 'scorer' | 'photographer' | 'commentator';
export type Official = { id: string; name: string; role: OfficialRole; sports: string[]; area: string; rating: number; matches: number; rate: number; languages: string[] };
export const OFFICIAL_ROLE_SERVICE: Record<OfficialRole, string> = {
  referee: 'referees',
  umpire: 'umpires',
  scorer: 'scorers',
  photographer: 'photography',
  commentator: 'promo_content',
};
export const OFFICIALS: readonly Official[] = [
  { id: 'off-biju', name: 'Biju Kurian', role: 'umpire', sports: ['cricket'], area: 'Kakkanad', rating: 4.8, matches: 212, rate: 1800, languages: ['Malayalam', 'English'] },
  { id: 'off-sanal', name: 'Sanal P', role: 'umpire', sports: ['cricket'], area: 'Edappally', rating: 4.6, matches: 148, rate: 1800, languages: ['Malayalam', 'Hindi'] },
  { id: 'off-reshma', name: 'Reshma Nair', role: 'referee', sports: ['football'], area: 'Kaloor', rating: 4.9, matches: 186, rate: 1500, languages: ['Malayalam', 'English'] },
  {
    id: 'off-faisal',
    name: 'Faisal M',
    role: 'referee',
    sports: ['football', 'volleyball'],
    area: 'Aluva',
    rating: 4.5,
    matches: 97,
    rate: 1500,
    languages: ['Malayalam', 'Tamil'],
  },
  {
    id: 'off-george',
    name: 'George Varghese',
    role: 'referee',
    sports: ['volleyball', 'badminton', 'pickleball'],
    area: 'Vyttila',
    rating: 4.7,
    matches: 133,
    rate: 1500,
    languages: ['Malayalam', 'English'],
  },
  {
    id: 'off-anu',
    name: 'Anu Joseph',
    role: 'scorer',
    sports: ['cricket', 'football', 'volleyball', 'badminton', 'pickleball'],
    area: 'Kakkanad',
    rating: 4.8,
    matches: 260,
    rate: 900,
    languages: ['Malayalam', 'English'],
  },
  { id: 'off-vishnu', name: 'Vishnu S', role: 'scorer', sports: ['cricket'], area: 'Thrippunithura', rating: 4.4, matches: 74, rate: 900, languages: ['Malayalam'] },
  {
    id: 'off-nikhil',
    name: 'Nikhil Das',
    role: 'photographer',
    sports: ['cricket', 'football', 'volleyball', 'badminton', 'pickleball'],
    area: 'Fort Kochi',
    rating: 4.9,
    matches: 120,
    rate: 4500,
    languages: ['Malayalam', 'English'],
  },
  {
    id: 'off-ammu',
    name: 'Ammu Thomas',
    role: 'commentator',
    sports: ['cricket', 'football'],
    area: 'Kaloor',
    rating: 4.6,
    matches: 58,
    rate: 3500,
    languages: ['Malayalam', 'English'],
  },
];
export const officialById = (id: string) => OFFICIALS.find((o) => o.id === id);
