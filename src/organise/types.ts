import type {
  AuthKind,
  CheckStatus,
  IdentityStatus,
  OrgCheck,
  RequestStage,
  DurationUnit,
  FormatType,
  ManagementModel,
  OrgDocKind,
  OrgPermission,
  OrgRole,
  OrgStatus,
  OrgType,
  Party,
  ResponsibilityId,
  ServiceStatus,
  TournamentStatus,
  ComplaintStatus,
  EntryStatus,
  MatchStatus,
  OfficialRole,
  VenueOwnership,
  VenueType,
} from './config';

export type Address = { line: string; city: string; district: string; state: string; pin: string };
export type FileRef = { uri: string; name: string; mimeType: string; sizeBytes: number };

// ---------- Organisations ----------
export type OrgDocument = { id: string; kind: OrgDocKind; file: FileRef; uploadedAt: string };
export type OrganisationInput = {
  name: string;
  type: OrgType;
  logo: FileRef | null;
  sports: string[];
  registrationNumber: string;
  address: Address;
  phone: string;
  email: string;
  website: string;
  /** `self`: the signed-in user who registers it is the representative (their verified profile is their ID). */
  representative: { name: string; designation: string; idType: string; idNumber: string; self?: boolean };
};
export type Organisation = OrganisationInput & {
  id: string;
  status: OrgStatus;
  documents: OrgDocument[];
  /** MM's note on changes required / rejection / suspension. */
  reviewNote: string | null;
  createdAt: string;
  submittedAt: string | null;
  verifiedAt: string | null;
  /** Deleted by its owner: only the name stays, for the results of its finished tournaments. */
  deletedAt?: string | null;
};
/** `mmId`: the short ID shown for a member added by it. */
export type OrgMember = { orgId: string; userId: string; mmId?: string; name: string; role: OrgRole; addedAt: string };
/** One of the two separate MM checks on an organisation (the organisation, and its authorised representative). */
export type OrganisationVerification = {
  id: string;
  orgId: string;
  check: OrgCheck;
  status: CheckStatus;
  note: string | null;
  reviewer: string | null;
  updatedAt: string;
};
/** An organisation as the caller sees it: their role and what it allows. */
export type MyOrganisation = Organisation & { myRole: OrgRole; permissions: OrgPermission[]; members: OrgMember[]; checks: OrganisationVerification[] };

// ---------- Individual organisers ----------
/** Identity of an individual organiser: DigiLocker (verified at once) or an uploaded ID that MM checks with the request. */
export type Identity = { method: 'digilocker' | 'upload' | null; status: IdentityStatus; ref: string | null; file: FileRef | null; at: string | null; note: string | null };
export type IndividualInput = { name: string; photo: FileRef | null; email: string; address: string; district: string; localBody: string };
/** A person organising on their own. Not an organisation: it never has members, and its tournaments are always MM Managed. */
export type IndividualProfile = IndividualInput & { id: string; userId: string; phone: string; identity: Identity; createdAt: string; updatedAt: string };

// ---------- Venues ----------
export type VenueStatus = 'pending' | 'verified' | 'rejected';
export type VenueInput = {
  name: string;
  type: VenueType;
  ownership: VenueOwnership;
  sports: string[];
  address: Address;
  location: { lat: number; lng: number } | null;
  photos: FileRef[];
  facilities: string[];
  capacity: number | null;
  /** Courts or pitches available for matches (shown on suggested venues). */
  courts?: number | null;
  contactName: string;
  contactPhone: string;
  authorisation: { kind: AuthKind; reference: string; validUntil: string | null; document: FileRef | null };
};
/**
 * `orgId` is the owner's id: an organisation, an individual organiser's profile (`ownerType: 'individual'`), or
 * 'mm' for venues Mera Maidaan lists and suggests to everyone.
 */
export type Venue = VenueInput & {
  id: string;
  orgId: string;
  ownerType: 'org' | 'individual' | 'mm';
  status: VenueStatus;
  reviewNote: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};
/** A venue offered on step 1: saved ones first, then MM-listed ones near the organiser that support the sport. */
export type SuggestedVenue = { id: string; name: string; km: number | null; courts: number; sport: string; saved: boolean; area: string; status: VenueStatus };
/** A venue entered on step 1 ("Enter a venue myself"). Saved to the organiser's venues and sent for MM verification. */
export type QuickVenueInput = {
  name: string;
  address: string;
  pin: string;
  location: { lat: number; lng: number } | null;
  permission: 'owned' | 'booking' | 'permission';
  letter: FileRef | null;
};

// ---------- Tournaments ----------
export type PosterSource = 'ai' | 'upload';
export type PosterText = { title: string; tagline: string };
/** What the poster maker works from: the tournament's name, sport, dates and venue, plus a variant number for Regenerate. */
export type PosterInput = { name: string; sport: string; startDate: string; endDate: string; venue: string; variant: number; text?: PosterText | null };
export type Basics = {
  name: string;
  sport: string;
  category: string;
  poster: FileRef | null;
  /** Where the poster came from: made by Mera Maidaan's poster maker, or uploaded by the organiser. */
  posterSource?: PosterSource | null;
  /** The poster maker's text, when the organiser edited it (defaults: the tournament name and dates). */
  posterText?: PosterText | null;
  description: string;
  objectives: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
};
export type FormatInfo = {
  type: FormatType;
  minTeams: number;
  maxTeams: number;
  playersPerTeam: number;
  squadSize: number;
  substitutes: number;
  matchDuration: number;
  durationUnit: DurationUnit;
  rounds: number;
  /** Group stage + knockout only. */
  groups: number;
  rules: string;
};
/**
 * The venue as it was when saved on the tournament. Later edits to the venue don't change it, so the tournament's
 * history stays as published. `venueId` links back for reference only.
 */
export type VenueSnapshot = {
  venueId: string;
  name: string;
  type: VenueType;
  ownership: VenueOwnership;
  address: Address;
  location: { lat: number; lng: number } | null;
  sports: string[];
  facilities: string[];
  capacity: number | null;
  status: VenueStatus;
  authorisation: { kind: AuthKind; reference: string; validUntil: string | null };
  primary: boolean;
  snapshotAt: string;
};
export type Schedule = {
  startDate: string;
  endDate: string;
  regOpen: string;
  regClose: string;
  teamConfirm: string;
  squadDeadline: string;
  fixturesDate: string;
  matchNotes: string;
};
export type RegistrationInfo = {
  mode: 'team' | 'individual' | 'both';
  age: string;
  gender: string;
  skill: string;
  teamSize: number;
  feeType: 'free' | 'paid';
  fee: number;
  feeUnit: 'team' | 'player';
  requirements: string;
  documents: string[];
  collectTeamContacts: boolean;
  collectPlayerDetails: boolean;
  terms: string;
};
export type Prizes = {
  winner: number;
  runnerUp: number;
  mvp: string;
  bestPlayer: string;
  others: string;
  paymentInstructions: string;
  rules: string;
  terms: string;
  cancellationPolicy: string;
  refundPolicy: string;
};
export type ServiceSelection = { serviceId: string; quantity: number; dates: string[]; location: string; time: string; notes: string };
export type Management = {
  model: ManagementModel;
  responsibilities: Record<ResponsibilityId, Party>;
  services: ServiceSelection[];
  /** MM Organised only: what the organisation wants MM to take on. Quoted by MM Admin, never auto-confirmed. */
  brief: { scope: string; budget: number | null; notes: string } | null;
};
export type TournamentDraft = {
  basics: Basics;
  format: FormatInfo;
  venues: VenueSnapshot[];
  schedule: Schedule;
  registration: RegistrationInfo;
  prizes: Prizes;
  management: Management;
};
export type StepKey = 'basics' | 'format' | 'venue' | 'schedule' | 'registration' | 'prizes' | 'management' | 'review';
export type StepPatch = Partial<TournamentDraft>;

export type AuditEntry = {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  entity: 'organisation' | 'venue' | 'tournament' | 'service';
  entityId: string;
  action: string;
  note: string | null;
  changes: { field: string; from: string; to: string }[];
};

export type ServiceRequest = ServiceSelection & {
  id: string;
  tournamentId: string;
  /** 'mm_organised' / 'mm_managed' are the whole-event requests for those models (quoted, then an agreement). */
  kind: 'service' | 'mm_organised' | 'mm_managed';
  name: string;
  status: ServiceStatus;
  quote: { amount: number; note: string; sentAt: string; scope?: string; validUntil?: string | null } | null;
  /** Whole-event requests: the service agreement, signed by the organiser (or marked received by MM) after accepting the quotation. */
  agreementSignedAt?: string | null;
  assignee: string | null;
  updatedAt: string;
  /** Marketplace bookings: the official asked for, and the match they are for. */
  officialId?: string | null;
  officialRole?: OfficialRole | null;
  matchId?: string | null;
};

/** Who organises a tournament. */
export type Organiser = { kind: 'individual'; profileId: string } | { kind: 'organisation'; orgId: string };
export type OrgTournament = TournamentDraft & {
  id: string;
  /** The organisation, or for an individual the profile id (see `organiser`). Kept for the queries that group by owner. */
  orgId: string;
  organiser: Organiser;
  status: TournamentStatus;
  /** The step the organiser last saved (to resume the wizard). */
  lastStep: number;
  reviewNote: string | null;
  checklist: Record<string, boolean>;
  /** A material change was made after approval and waits for MM review. */
  changesPendingReview: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  /** The organiser asked to withdraw it; Mera Maidaan decides. Optional so data saved before it existed loads. */
  withdrawal?: { note: string; by: string; at: string } | null;
};
/** One of the checks a tournament waits on before it can be published (organisation tournaments: 4). */
export type StatusCheck = { id: 'organisation' | 'representative' | 'tournament' | 'venue' | 'identity' | 'agreement'; label: string; status: 'ok' | 'wait' | 'bad'; note: string };
/** A tournament as the organiser's screens see it. */
export type OrgTournamentView = OrgTournament & {
  /** The organiser as a card. For an individual: their name, photo, and identity status in place of verification. */
  org: { id: string; name: string; status: OrgStatus; logo: FileRef | null };
  individual: { name: string; phone: string; area: string; identity: IdentityStatus } | null;
  /** Individual requests: where the request is on the 9-stage tracker, with the date each stage was reached. */
  stage: RequestStage | null;
  stageDates: Partial<Record<RequestStage, string>>;
  checks: StatusCheck[];
  canPublish: boolean;
  myRole: OrgRole | null;
  permissions: OrgPermission[];
  requests: ServiceRequest[];
  audit: AuditEntry[];
  /** Derived for published tournaments: 'upcoming' | 'registration_open' | 'live' | 'completed'. */
  phase: TournamentPhase | null;
};
export type TournamentPhase = 'upcoming' | 'registration_open' | 'registration_closed' | 'live' | 'completed';
export type OrgTournamentSummary = Pick<OrgTournament, 'id' | 'orgId' | 'status' | 'lastStep' | 'changesPendingReview' | 'createdAt' | 'updatedAt' | 'reviewNote'> & {
  organiserKind: Organiser['kind'];
  stage: RequestStage | null;
  name: string;
  sport: string;
  startDate: string;
  endDate: string;
  venueName: string | null;
  model: ManagementModel;
  phase: TournamentPhase | null;
  orgName: string;
  withdrawal: { note: string; by: string; at: string } | null;
  /** In the caller's own list: their role lets them delete it or ask to withdraw it. */
  canRemove?: boolean;
};

/** A published tournament, for Explore (players can see and register). */
export type PublishedTournament = {
  id: string;
  name: string;
  sport: string;
  orgName: string;
  /** `location` is null when the organiser didn't put it on the map. */
  venue: { name: string; area: string; location: { lat: number; lng: number } | null } | null;
  format: string;
  startDate: string;
  endDate: string;
  regOpen: string;
  regClose: string;
  mode: RegistrationInfo['mode'];
  teamSize: number;
  squadSize: number;
  fee: number;
  feeUnit: 'team' | 'player';
  maxTeams: number;
  prizePool: number;
  prizeSplit: [number, number, number];
  skill: string;
  rules: string[];
  publishedAt: string;
  /** Approved entries, and a few of their initials for the list. */
  entriesCount: number;
  preview: string[];
};

// ---------- MM Admin ----------
export type AdminQueue = {
  organisations: (Organisation & { ownerName: string })[];
  venues: (Venue & { orgName: string })[];
  tournaments: (OrgTournamentSummary & { submittedAt: string | null })[];
  publishing: OrgTournamentSummary[];
  /** Organisers who asked to withdraw a tournament. `teams`: registered and not rejected. */
  withdrawals: (OrgTournamentSummary & { teams: number })[];
  services: (ServiceRequest & { tournamentName: string; orgName: string; startDate: string })[];
  /** The two organisation checks, as separate items. */
  checks: (OrganisationVerification & { orgName: string; detail: string })[];
  /** Individual organisers' uploaded IDs waiting for MM. */
  identities: (IndividualProfile & { requests: number })[];
  /** Individual (MM Managed) requests: review, quotation, agreement. */
  requests: (OrgTournamentSummary & { submittedAt: string | null; requestId: string | null; requestStatus: ServiceStatus | null; organiserName: string })[];
  counts: { organisations: number; venues: number; tournaments: number; publishing: number; services: number; checks: number; identities: number; requests: number; withdrawals: number };
};
export type CheckAction = 'start_review' | 'verify' | 'request_changes' | 'reject';
export type OrgAction = 'start_review' | 'verify' | 'request_changes' | 'reject' | 'suspend' | 'reinstate';
export type VenueAction = 'verify' | 'reject';
export type TournamentAction = 'start_review' | 'approve' | 'request_changes' | 'reject' | 'suspend' | 'reinstate' | 'clear_changes';
export type ServiceUpdate = { status: ServiceStatus; quote?: { amount: number; note: string; scope?: string; validUntil?: string | null }; assignee?: string; note?: string };
export type ValidationIssues = Partial<Record<StepKey, Record<string, string>>>;

// ---------- Phase 3: operations ----------
export type EntryPlayer = { name: string; role: string };
/** A team (or individual) registered for a tournament. `captainId` is the account that registered it. */
export type Entry = {
  id: string;
  tournamentId: string;
  kind: 'team' | 'individual';
  name: string;
  captainId: string;
  captainName: string;
  phone: string;
  players: EntryPlayer[];
  status: EntryStatus;
  note: string | null;
  paid: boolean;
  /** Group letter for group + knockout. */
  group: string | null;
  createdAt: string;
  updatedAt: string;
};
export type EntryInput = { kind: 'team' | 'individual'; name: string; phone: string; players: EntryPlayer[] };

/** Sport-neutral score: the sport's unit (runs, goals, sets, games) per side, plus overs when the sport uses them. */
export type Score = { home: number; away: number; homeOvers?: number | null; awayOvers?: number | null; detail?: string };
export type Match = {
  id: string;
  tournamentId: string;
  code: string;
  stage: 'league' | 'group' | 'knockout';
  group: string | null;
  round: number;
  roundLabel: string;
  homeId: string | null;
  awayId: string | null;
  date: string;
  time: string;
  venueId: string | null;
  venueName: string;
  status: MatchStatus;
  score: Score | null;
  winnerId: string | null;
  /** Points tables and the next knockout round use confirmed results only. */
  confirmed: boolean;
  summary: string;
  referee: string | null;
  scorer: string | null;
  live: { home: string; away: string; note: string; updatedAt: string } | null;
};
export type MatchUpdate = Partial<Pick<Match, 'date' | 'time' | 'venueId' | 'status' | 'referee' | 'scorer'>>;
export type ResultInput = { score: Score; winnerId: string | null; summary: string; confirm: boolean };
export type TableRow = {
  entryId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  scored: number;
  conceded: number;
  tieBreak: number;
};
export type PointsTable = { group: string | null; rows: TableRow[] }[];

export type Announcement = { id: string; tournamentId: string; text: string; at: string; by: string };
export type MediaItem = { id: string; tournamentId: string; matchId: string | null; kind: 'photo' | 'highlight' | 'stream'; title: string; url: string; at: string; by: string };
export type Complaint = {
  id: string;
  tournamentId: string;
  matchId: string | null;
  userId: string;
  userName: string;
  subject: string;
  text: string;
  status: ComplaintStatus;
  resolution: string | null;
  at: string;
  updatedAt: string;
};
/** What a notification is about (verification and tournament-check events drive the Profile and the icons). */
export type NotificationEvent =
  | 'org_submitted'
  | 'org_verified'
  | 'org_needs_changes'
  | 'identity_verified'
  | 'identity_failed'
  | 'tournament_check_passed'
  | 'venue_check_update'
  | 'quotation_sent'
  | 'tournament_approved'
  | 'tournament_needs_changes'
  | 'support_reply'
  | 'support_closed'
  /** Player, Open and Fitness challenges (invited, accepted, joined, cancelled…). */
  | 'challenge_update';
/** The list icon: green tick, amber clock, blue info or red alert. */
export type NotificationTone = 'ok' | 'wait' | 'info' | 'bad';
export type AppNotification = {
  id: string;
  userId: string;
  at: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  event?: NotificationEvent | null;
  tone?: NotificationTone | null;
};
export type NotificationPrefs = { verificationUpdates: boolean };

/** Profile › Organiser accounts: the individual organiser account and each organisation the user belongs to. */
export type OrganiserAccountStatus = 'verified' | 'in_review' | 'needs_changes' | 'not_submitted';
export type OrganiserAccount = {
  kind: 'individual' | 'organisation';
  id: string;
  name: string;
  /** Individual: the identity line. Organisation: "<type> · you are <designation>". */
  detail: string;
  logo: FileRef | null;
  status: OrganiserAccountStatus;
  /** Organisations: Organisation details, You (representative), Registration certificate (if required), Authorisation letter. */
  checks: { id: 'organisation' | 'representative' | 'registration' | 'authorisation'; label: string; status: 'ok' | 'wait' | 'bad'; note: string | null }[];
  verifiedAt: string | null;
  /** The reviewer's message when changes are needed. */
  note: string | null;
  /** The field to highlight on "Fix and resubmit". */
  fix: 'organisation' | 'representative' | 'registration' | 'authorisation' | 'identity' | null;
  /** Organisations: the user may edit it (owner / admin). */
  canManage: boolean;
};

export type OrgDashboard = { total: number; draft: number; pending: number; published: number; live: number; completed: number; registeredTeams: number; pendingEntries: number };
export type TournamentAnalytics = {
  entries: Record<EntryStatus, number>;
  fillRate: number;
  paid: number;
  feeCollected: number;
  byDay: { day: string; count: number }[];
  matches: { total: number; completed: number; live: number; remaining: number };
  avgScore: number | null;
  topScore: { value: number; by: string; match: string } | null;
  services: { open: number; confirmed: number; quoted: number };
  openComplaints: number;
};
/** Everything the operations dashboard shows for one tournament. */
export type OpsView = {
  tournament: OrgTournamentView;
  entries: Entry[];
  matches: Match[];
  table: PointsTable;
  announcements: Announcement[];
  media: MediaItem[];
  complaints: Complaint[];
  analytics: TournamentAnalytics;
};

// ---------- Phase 4: public page ----------
export type PublicTournament = {
  id: string;
  status: TournamentStatus;
  phase: TournamentPhase | null;
  org: { id: string; name: string; logo: FileRef | null; verified: boolean; phone: string; email: string; website: string; city: string };
  basics: Basics;
  format: FormatInfo;
  schedule: Schedule;
  registration: RegistrationInfo;
  prizes: Prizes;
  venues: VenueSnapshot[];
  teams: { id: string; name: string; players: number; kind: Entry['kind']; group: string | null; status: EntryStatus }[];
  pendingCount: number;
  matches: Match[];
  table: PointsTable;
  announcements: Announcement[];
  media: MediaItem[];
  /** The caller's own entry, if any (with the full squad). */
  myEntry: Entry | null;
  canRegister: boolean;
  registrationNote: string;
};
export type MyEntry = Entry & { tournamentName: string; sport: string; startDate: string; venueName: string | null };

// ---------- Help & support ----------
export type SupportTopic = 'general' | 'problem' | 'payment' | 'tournament' | 'account';
/** sent: waiting for Mera Maidaan · replied: support answered · closed: solved (a reply reopens it). */
export type SupportStatus = 'sent' | 'replied' | 'closed';
export type SupportAboutType = 'tournament' | 'team' | 'match';
/** What a request is about (optional). `label` is kept so the request reads the same if the thing is renamed. */
export type SupportAbout = { type: SupportAboutType; id: string; label: string };
/** Sent with "Report a problem" only, and nothing else: app version, OS, phone model and the last screen. */
export type SupportDiagnostics = { appVersion: string; os: string; device: string; lastScreen: string };
export type SupportRequest = {
  id: string;
  /** Shown to people: "S-1001". */
  number: string;
  userId: string;
  topic: SupportTopic;
  about: SupportAbout | null;
  status: SupportStatus;
  diagnostics: SupportDiagnostics | null;
  closedBy: 'user' | 'support' | null;
  createdAt: string;
  updatedAt: string;
  /** When the user last opened it: support messages after this are unread. */
  lastReadAt: string | null;
};
/** Attachments are private: the API returns short-lived signed URLs in `uri`. */
export type SupportMessage = { id: string; requestId: string; sender: 'user' | 'support'; body: string; attachments: FileRef[]; createdAt: string };
/** A row in Help & support › Your requests. */
export type SupportRequestSummary = Pick<SupportRequest, 'id' | 'number' | 'topic' | 'about' | 'status' | 'updatedAt' | 'createdAt'> & {
  /** The first line of the first message. */
  title: string;
  /** Support replies not read yet. */
  unread: number;
};
export type SupportThread = { request: SupportRequest; title: string; messages: SupportMessage[] };
export type NewSupportRequest = {
  topic: SupportTopic;
  about: SupportAbout | null;
  body: string;
  attachments: FileRef[];
  diagnostics: SupportDiagnostics | null;
};
