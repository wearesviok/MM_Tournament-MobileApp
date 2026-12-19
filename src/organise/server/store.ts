import type {
  Announcement,
  AppNotification,
  NotificationPrefs,
  AuditEntry,
  Complaint,
  Entry,
  IndividualProfile,
  Match,
  MediaItem,
  OrganisationVerification,
  OrgMember,
  Organisation,
  OrgTournament,
  ServiceRequest,
  SupportMessage,
  SupportRequest,
  Venue,
} from '../types';

export type Clock = { now: () => number };

/** Bump when the stored shape changes: older saved data is then replaced by a fresh seed. */
export const STORE_VERSION = 4;

/** Plain JSON rows (no Maps), so the whole store can be saved on the device and loaded back. */
export type StoreData = {
  version: number;
  seq: number;
  users: Record<string, { id: string; name: string }>;
  organisations: Record<string, Organisation>;
  members: OrgMember[];
  /** The organisation and representative checks, one row each. */
  verifications: Record<string, OrganisationVerification>;
  /** Individual organisers, one per account. */
  individuals: Record<string, IndividualProfile>;
  venues: Record<string, Venue>;
  tournaments: Record<string, OrgTournament>;
  requests: Record<string, ServiceRequest>;
  audit: AuditEntry[];
  // Phase 3–5
  entries: Record<string, Entry>;
  matches: Record<string, Match>;
  announcements: Announcement[];
  media: MediaItem[];
  complaints: Record<string, Complaint>;
  notifications: AppNotification[];
  /** Per user: notification switches (Profile › Verification updates). */
  prefs: Record<string, NotificationPrefs>;
  /** Help & support. Optional so data saved before it existed loads unchanged (filled in on first use). */
  supportRequests?: Record<string, SupportRequest>;
  supportMessages?: SupportMessage[];
  supportSeq?: number;
  /** Server only: the MM Admin accounts seen so far (the role itself comes from each access token). */
  admins?: string[];
};

export const emptyData = (): StoreData => ({
  version: STORE_VERSION,
  seq: 0,
  users: {},
  organisations: {},
  members: [],
  verifications: {},
  individuals: {},
  venues: {},
  tournaments: {},
  requests: {},
  audit: [],
  entries: {},
  matches: {},
  announcements: [],
  media: [],
  complaints: {},
  notifications: [],
  prefs: {},
  supportRequests: {},
  supportMessages: [],
  supportSeq: 0,
});

export function createStore(clock: Clock = { now: () => Date.now() }, data: StoreData = emptyData()) {
  return { clock, data };
}
export type Store = ReturnType<typeof createStore>;
