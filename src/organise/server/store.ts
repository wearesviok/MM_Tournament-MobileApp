import type { Announcement, AppNotification, AuditEntry, Complaint, Entry, Match, MediaItem, OrgMember, Organisation, OrgTournament, ServiceRequest, Venue } from '../types';

export type Clock = { now: () => number };

/** Bump when the stored shape changes: older saved data is then replaced by a fresh seed. */
export const STORE_VERSION = 2;

/** Plain JSON rows (no Maps), so the whole store can be saved on the device and loaded back. */
export type StoreData = {
  version: number;
  seq: number;
  users: Record<string, { id: string; name: string }>;
  organisations: Record<string, Organisation>;
  members: OrgMember[];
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
};

export const emptyData = (): StoreData => ({
  version: STORE_VERSION,
  seq: 0,
  users: {},
  organisations: {},
  members: [],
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
});

export function createStore(clock: Clock = { now: () => Date.now() }, data: StoreData = emptyData()) {
  return { clock, data };
}
export type Store = ReturnType<typeof createStore>;
