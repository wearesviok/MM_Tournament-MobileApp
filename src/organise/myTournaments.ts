import type { OrgTournamentSummary } from './types';

/**
 * Profile › My tournaments (boards TProfileOrg, TProfileOrgOk): every tournament the signed-in person organises or plays
 * in, as one list. `GET /me/tournaments` returns these rows.
 */
export type MyTournamentStatus = 'draft' | 'in_review' | 'quotation_sent' | 'needs_changes' | 'approved' | 'registered' | 'confirmed' | 'published' | 'live' | 'completed' | 'withdrawn';
export type MyTournamentRow = {
  id: string;
  name: string;
  role: 'organiser' | 'player';
  /** Player rows: the team (or the player, for solo entries). */
  teamName: string | null;
  sport: string;
  startDate: string;
  endDate: string;
  status: MyTournamentStatus;
};

/** An organiser's tournament as a row: request stage for individuals, review status for organisations, phase once published. */
export function organiserRow(t: OrgTournamentSummary): MyTournamentRow {
  const ind = t.organiserKind === 'individual';
  const status: MyTournamentStatus =
    t.status === 'draft' || t.status === 'withdrawn'
      ? t.status
      : t.status === 'changes_required' || t.status === 'rejected' || t.status === 'suspended'
        ? 'needs_changes'
        : t.status === 'published'
          ? t.phase === 'live'
            ? 'live'
            : t.phase === 'completed'
              ? 'completed'
              : 'published'
          : ind && (t.stage === 'quotation_sent' || t.stage === 'awaiting_confirmation')
            ? 'quotation_sent'
            : ind && (t.stage === 'confirmed' || t.stage === 'in_preparation')
              ? 'confirmed'
              : ind && t.stage === 'live'
                ? 'live'
                : ind && t.stage === 'completed'
                  ? 'completed'
                  : t.status === 'approved'
                    ? 'approved'
                    : 'in_review';
  return { id: t.id, name: t.name || 'Untitled tournament', role: 'organiser', teamName: null, sport: t.sport, startDate: t.startDate, endDate: t.endDate, status };
}

/** A player's registration: live while it runs, completed after; otherwise confirmed once accepted, else registered. */
export function playerStatus(accepted: boolean, startDate: string, endDate: string, today: string): MyTournamentStatus {
  if (endDate && today > endDate) return 'completed';
  if (startDate && today >= startDate) return 'live';
  return accepted ? 'confirmed' : 'registered';
}

/** Most relevant first: live, then upcoming, then in review / needs changes, then drafts, then completed. */
const RANK: Record<MyTournamentStatus, number> = {
  live: 0,
  published: 1,
  confirmed: 1,
  registered: 1,
  approved: 1,
  quotation_sent: 2,
  in_review: 2,
  needs_changes: 2,
  draft: 3,
  completed: 4,
  withdrawn: 4,
};
export function sortMyTournaments(rows: MyTournamentRow[]): MyTournamentRow[] {
  return [...rows].sort((a, b) => {
    const r = RANK[a.status] - RANK[b.status];
    if (r) return r;
    // Completed: most recent first; everything else: soonest first.
    return a.status === 'completed' ? b.endDate.localeCompare(a.endDate) : a.startDate.localeCompare(b.startDate);
  });
}

/** One row per tournament: organising wins over playing in the same one. */
export function mergeMyTournaments(...lists: MyTournamentRow[][]): MyTournamentRow[] {
  const byId = new Map<string, MyTournamentRow>();
  for (const r of lists.flat()) {
    const had = byId.get(r.id);
    if (!had || (had.role === 'player' && r.role === 'organiser')) byId.set(r.id, r);
  }
  return sortMyTournaments([...byId.values()]);
}

export const isPast = (r: MyTournamentRow) => r.status === 'completed';

export const MY_STATUS: Record<MyTournamentStatus, { label: string; bg: string; fg: string }> = {
  draft: { label: 'Draft', bg: '#F1F4FA', fg: '#5B6A94' },
  in_review: { label: 'In review', bg: '#FFF4DB', fg: '#9A5B00' },
  quotation_sent: { label: 'Quotation sent', bg: '#FFF4DB', fg: '#9A5B00' },
  needs_changes: { label: 'Needs changes', bg: '#FDECEC', fg: '#C8323B' },
  approved: { label: 'Approved', bg: '#E3F7E9', fg: '#15803D' },
  registered: { label: 'Registered', bg: '#E3F7E9', fg: '#15803D' },
  confirmed: { label: 'Confirmed', bg: '#E3F7E9', fg: '#15803D' },
  published: { label: 'Published', bg: '#E3F7E9', fg: '#15803D' },
  live: { label: 'Live', bg: '#D7FF00', fg: '#071B49' },
  completed: { label: 'Completed', bg: '#F1F4FA', fg: '#5B6A94' },
  withdrawn: { label: 'Withdrawn', bg: '#F1F4FA', fg: '#5B6A94' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "9–10 Jan", "30 Jan – 2 Feb", "9 Jan" (yyyy-mm-dd in, no year). */
export function dateRange(start: string, end: string): string {
  const p = (d: string) => {
    const [, m, day] = d.split('-').map(Number);
    return { d: day!, m: MONTHS[(m ?? 1) - 1]! };
  };
  if (!start) return '';
  const a = p(start);
  if (!end || end === start) return `${a.d} ${a.m}`;
  const b = p(end);
  return a.m === b.m ? `${a.d}–${b.d} ${a.m}` : `${a.d} ${a.m} – ${b.d} ${b.m}`;
}

/** "Organising · 9–10 Jan", "Organising · draft", "Playing · Kakkanad Strikers". */
export function rowSub(r: MyTournamentRow): string {
  if (r.role === 'player') return `Playing · ${r.teamName || dateRange(r.startDate, r.endDate)}`;
  return r.status === 'draft' ? 'Organising · draft' : `Organising · ${dateRange(r.startDate, r.endDate)}`;
}

/** Where a row opens: drafts resume the wizard, other organiser rows open the status screen, player rows the tournament page. */
export function rowHref(r: MyTournamentRow): { pathname: string; params: Record<string, string> } {
  if (r.role === 'player') return { pathname: '/tournament/[id]', params: { id: r.id } };
  if (r.status === 'draft') return { pathname: '/organise/new', params: { id: r.id } };
  return { pathname: '/organise/tournament/[id]', params: { id: r.id } };
}
