import { counts, type AccountRecord, type DayKey, type PlayerMatch, type ScheduledMatch } from './report';

/** My Matches, My Tournaments and Activity: how the lists are grouped. Pure. */

// ---------- My Matches ----------
const LIVE_HOURS = 3;
const startOf = (m: Pick<ScheduledMatch, 'date' | 'time'>) => {
  const [y, mo, d] = m.date.split('-').map(Number);
  const [h = 0, mi = 0] = (m.time ?? '00:00').split(':').map(Number);
  return new Date(y!, mo! - 1, d!, h, mi).getTime();
};

/** Upcoming (soonest first), Live (started in the last 3 hours, time known), Completed (verified, newest first). */
export function matchTabs(rec: AccountRecord, now: Date) {
  const t = now.getTime();
  const sorted = [...rec.upcoming].sort((a, b) => startOf(a) - startOf(b));
  const live = sorted.filter((m) => m.time && startOf(m) <= t && t < startOf(m) + LIVE_HOURS * 3600000);
  const upcoming = sorted.filter((m) => !live.includes(m) && (m.time ? startOf(m) > t : m.date >= dayOf(now)));
  const completed = rec.matches.filter(counts).sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));
  /** Results not yet verified by both sides: shown, but not counted anywhere. */
  const waiting = rec.matches.filter((m) => !m.verified);
  return { upcoming, live, completed, waiting };
}
const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "In 2 days", "Tomorrow", "Today". */
export function daysUntil(day: DayKey, today: DayKey) {
  const a = new Date(`${today}T00:00:00`).getTime();
  const b = new Date(`${day}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w[0] ?? ''))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Directions open the phone's maps app (no package): a search for the venue. */
export const directionsUrl = (venue: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;

export type MatchesTab = 'upcoming' | 'live' | 'completed';
export const isCompletedMatch = (m: PlayerMatch | ScheduledMatch): m is PlayerMatch => 'outcome' in m;

// ---------- My Tournaments ----------
export type EntryStatus = 'approved' | 'pending' | 'not_approved' | 'cancelled' | 'withdrawn' | 'completed';
export type Certificate = { kind: 'winner' | 'runner_up' | 'third' | 'participation'; url: string };
export type TournamentEntry = {
  id: string;
  tournamentId: string;
  name: string;
  sport: string;
  startDate: DayKey;
  endDate: DayKey;
  /** Team, pair or "you" (null for solo entries). */
  team: string | null;
  status: EntryStatus;
  /** Why it is pending, not approved, cancelled or withdrawn. */
  reason?: string;
  /** Final place, when it was 1st to 3rd. */
  place?: number | null;
  /** Completed: "Runner-up", "Quarter-final". */
  result?: string;
  played?: number;
  won?: number;
  /** A PDF from the organiser (TODO(api): GET /me/certificates). */
  certificate?: Certificate;
  /** Refund wording for withdrawn or cancelled entries. */
  refund?: string;
  venue?: string;
  /** "08:00", when the start time is known. */
  time?: string;
  /** Pending: who the player is waiting for. Missing = the organiser. */
  waitingOn?: 'organiser' | 'partner' | 'list';
  /** Pending, and the player must add players: how many the squad has and needs. */
  squad?: { have: number; need: number };
  /** Where a friend joins this squad. */
  inviteUrl?: string;
};

/** Upcoming: approved and not over. Registrations: every entry still open (approved, pending, not approved). */
export function tournamentTabs(entries: TournamentEntry[], today: DayKey) {
  const bySoonest = (a: TournamentEntry, b: TournamentEntry) => a.startDate.localeCompare(b.startDate);
  const byLatest = (a: TournamentEntry, b: TournamentEntry) => b.endDate.localeCompare(a.endDate);
  const open = entries.filter((e) => e.status === 'approved' || e.status === 'pending' || e.status === 'not_approved');
  const completed = entries.filter((e) => e.status === 'completed' || (e.status === 'approved' && e.endDate < today)).sort(byLatest);
  return {
    upcoming: entries.filter((e) => e.status === 'approved' && e.endDate >= today).sort(bySoonest),
    registrations: open.filter((e) => !completed.includes(e)).sort(bySoonest),
    completed,
    withdrawn: entries.filter((e) => e.status === 'withdrawn' || e.status === 'cancelled').sort(byLatest),
    certificates: completed.filter((e) => e.certificate),
  };
}
/**
 * My Tournaments as one page, in the order the player needs it. Every entry is in exactly one section.
 * Action: the squad is short, or the entry was not accepted. Waiting: someone else has to answer.
 */
export function tournamentSections(entries: TournamentEntry[], today: DayKey) {
  const { upcoming, registrations, completed, withdrawn, certificates } = tournamentTabs(entries, today);
  const open = registrations.filter((e) => e.status !== 'approved');
  const needsPlayer = (e: TournamentEntry) => e.status === 'not_approved' || !!e.squad;
  return { coming: upcoming, action: open.filter(needsPlayer), waiting: open.filter((e) => !needsPlayer(e)), played: completed, withdrawn, certificates: certificates.length };
}

// ---------- Activity ----------
/** What the player did (not what happened to them): the Notifications › Activity tab. */
export type ActivityItem =
  | { id: string; at: string; kind: 'entered'; name: string }
  | { id: string; at: string; kind: 'challenged'; name: string }
  | { id: string; at: string; kind: 'paid'; name: string; amount: number }
  | { id: string; at: string; kind: 'withdrew'; name: string };

// ---------- Notifications tabs ----------
export type NotifTab = 'all' | 'tournaments' | 'matches' | 'teams' | 'challenges' | 'activity';
export const NOTIF_TABS: NotifTab[] = ['all', 'tournaments', 'matches', 'teams', 'challenges', 'activity'];
/** Which tab (besides All) a notification also shows under. Organisation, identity and support updates: All only. */
export function notifTab(event: string | null | undefined): Exclude<NotifTab, 'all' | 'activity'> | null {
  if (!event) return null;
  if (event.startsWith('tournament_') || event === 'venue_check_update' || event === 'quotation_sent' || event.startsWith('registration_')) return 'tournaments';
  if (event.startsWith('match_') || event.startsWith('result_')) return 'matches';
  if (event.startsWith('team_') || event.startsWith('squad_')) return 'teams';
  if (event.startsWith('challenge_')) return 'challenges';
  return null;
}
