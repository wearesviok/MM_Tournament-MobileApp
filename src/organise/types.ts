import type {
  AuthKind,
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
  representative: { name: string; designation: string; idType: string; idNumber: string };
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
};
export type OrgMember = { orgId: string; userId: string; name: string; role: OrgRole; addedAt: string };
/** An organisation as the caller sees it: their role and what it allows. */
export type MyOrganisation = Organisation & { myRole: OrgRole; permissions: OrgPermission[]; members: OrgMember[] };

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
  contactName: string;
  contactPhone: string;
  authorisation: { kind: AuthKind; reference: string; validUntil: string | null; document: FileRef | null };
};
export type Venue = VenueInput & { id: string; orgId: string; status: VenueStatus; reviewNote: string | null; archived: boolean; createdAt: string; updatedAt: string };

// ---------- Tournaments ----------
export type Basics = {
  name: string;
  sport: string;
  category: string;
  poster: FileRef | null;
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
  /** 'mm_organised' is the whole-event request for the MM Organised model. */
  kind: 'service' | 'mm_organised';
  name: string;
  status: ServiceStatus;
  quote: { amount: number; note: string; sentAt: string } | null;
  assignee: string | null;
  updatedAt: string;
  /** Marketplace bookings: the official asked for, and the match they are for. */
  officialId?: string | null;
  officialRole?: OfficialRole | null;
  matchId?: string | null;
};

export type OrgTournament = TournamentDraft & {
  id: string;
  orgId: string;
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
};
/** A tournament as the organiser's screens see it. */
export type OrgTournamentView = OrgTournament & {
  org: { id: string; name: string; status: OrgStatus; logo: FileRef | null };
  myRole: OrgRole | null;
  permissions: OrgPermission[];
  requests: ServiceRequest[];
  audit: AuditEntry[];
  /** Derived for published tournaments: 'upcoming' | 'registration_open' | 'live' | 'completed'. */
  phase: TournamentPhase | null;
};
export type TournamentPhase = 'upcoming' | 'registration_open' | 'registration_closed' | 'live' | 'completed';
export type OrgTournamentSummary = Pick<OrgTournament, 'id' | 'orgId' | 'status' | 'lastStep' | 'changesPendingReview' | 'updatedAt' | 'reviewNote'> & {
  name: string;
  sport: string;
  startDate: string;
  endDate: string;
  venueName: string | null;
  model: ManagementModel;
  phase: TournamentPhase | null;
  orgName: string;
};

/** A published tournament, for Explore (players can see and register). */
export type PublishedTournament = {
  id: string;
  name: string;
  sport: string;
  orgName: string;
  venue: { name: string; area: string; lat: number; lng: number } | null;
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
  services: (ServiceRequest & { tournamentName: string; orgName: string; startDate: string })[];
  counts: { organisations: number; venues: number; tournaments: number; publishing: number; services: number };
};
export type OrgAction = 'start_review' | 'verify' | 'request_changes' | 'reject' | 'suspend' | 'reinstate';
export type VenueAction = 'verify' | 'reject';
export type TournamentAction = 'start_review' | 'approve' | 'request_changes' | 'reject' | 'suspend' | 'reinstate' | 'clear_changes';
export type ServiceUpdate = { status: ServiceStatus; quote?: { amount: number; note: string }; assignee?: string; note?: string };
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
export type AppNotification = { id: string; userId: string; at: string; title: string; body: string; link: string | null; read: boolean };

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
