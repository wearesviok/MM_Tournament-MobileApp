import { titleOfGoal } from '@/fitness/model';
import type { FitnessChallenge } from '@/fitness/model';
import { canManageResult, type ChallengeCategory, type TeamChallengeRow } from './teamChallenges';

/** The hub's My challenges, Invitations and History tabs: pure grouping over the shared challenge rows. */
export type Group = 'needs' | 'waiting' | 'active' | 'upcoming' | 'completed' | 'cancelled';
export const GROUPS: { key: Group; label: string }[] = [
  { key: 'needs', label: 'Needs you' },
  { key: 'waiting', label: 'Waiting for a reply' },
  { key: 'active', label: 'Active' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];
export const createdByMe = (r: TeamChallengeRow) => r.createdByMe ?? r.direction === 'sent';
export function groupOf(r: TeamChallengeRow): Group {
  switch (r.status) {
    case 'pending':
      return r.direction === 'received' && r.category !== 'open' && canManageResult(r) ? 'needs' : 'waiting';
    case 'accepted':
      return r.needsConfirm === 'us' ? 'needs' : 'upcoming';
    case 'match_day':
      return r.needsConfirm === 'us' ? 'needs' : 'active';
    case 'result_pending':
      return canManageResult(r) ? 'needs' : 'active';
    case 'awaiting_confirm':
      return r.category === 'open' && r.createdByMe ? 'needs' : 'active';
    case 'live':
    case 'disputed':
      return 'active';
    case 'completed':
      return 'completed';
    default:
      return 'cancelled';
  }
}
export type MineFilter = { category: ChallengeCategory | 'all'; group?: Group; created?: boolean; sport?: string };
export function groupRows(rows: TeamChallengeRow[], f: MineFilter) {
  const hit = rows.filter((r) => (f.category === 'all' || r.category === f.category) && (!f.created || createdByMe(r)) && (!f.sport || r.sport === f.sport));
  const soon = (a: TeamChallengeRow, b: TeamChallengeRow) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
  return GROUPS.filter((g) => !f.group || g.key === f.group)
    .map((g) => ({ ...g, rows: hit.filter((r) => groupOf(r) === g.key).sort((a, b) => (g.key === 'completed' || g.key === 'cancelled' ? soon(b, a) : g.key === 'waiting' ? b.createdAt - a.createdAt : soon(a, b))) }))
    .filter((g) => g.rows.length);
}

export type InviteState = 'pending' | 'accepted' | 'declined';
export type Invite = { key: string; id: string; category: ChallengeCategory; way: 'received' | 'sent'; state: InviteState; title: string; sub: string; row?: TeamChallengeRow; at: number; note?: string };
const stateOf = (r: TeamChallengeRow): InviteState => (r.status === 'pending' ? 'pending' : ['declined', 'expired', 'removed'].includes(r.status) ? 'declined' : 'accepted');
/** Every invitation in and out. A fitness group counts one per person asked; joining an open challenge is a request, not an invitation. */
export function invitesOf(rows: TeamChallengeRow[], fitness: FitnessChallenge[], meId: string, describe: (r: TeamChallengeRow) => string): Invite[] {
  const own = new Set(fitness.filter((c) => c.organizerId === meId).map((c) => c.id));
  const out: Invite[] = [];
  for (const r of rows) {
    if (own.has(r.id) || (r.category === 'open' && (r.createdByMe || !['pending', 'declined'].includes(r.status)))) continue;
    // An answered invitation stays here until the match is over; after that it is in History.
    if (!['pending', 'accepted', 'match_day', 'live', 'declined', 'expired', 'removed'].includes(r.status)) continue;
    const way = r.category === 'open' ? 'sent' : r.direction;
    const who = r.opponent.name;
    const title = r.category === 'open' ? (r.title ?? who) : r.category === 'fitness' && way === 'received' ? `${who} invited you` : way === 'received' ? `${who} challenged you` : who;
    out.push({ key: r.id, id: r.id, category: r.category, way, state: stateOf(r), title, sub: describe(r), row: r, at: r.createdAt, note: r.status === 'expired' ? 'Expired' : r.status === 'removed' ? 'Cancelled' : r.category === 'open' && r.status === 'pending' ? 'Requested' : undefined });
  }
  for (const c of fitness)
    if (own.has(c.id))
      for (const m of c.members)
        if (m.id !== meId && ['invited', 'joined', 'declined'].includes(m.state) && !(m.state === 'invited' && c.cancelledAt))
          out.push({ key: `${c.id}:${m.id}`, id: c.id, category: 'fitness', way: 'sent', state: m.state === 'invited' ? 'pending' : m.state === 'joined' ? 'accepted' : 'declined', title: m.name, sub: c.name ? `${c.name} · ${titleOfGoal(c)}` : titleOfGoal(c), at: c.createdAt });
  return out.sort((a, b) => b.at - a.at);
}

/** History: finished challenges and the record over those with a winner. */
export function historyOf(rows: TeamChallengeRow[], category: ChallengeCategory | 'all') {
  const done = rows.filter((r) => r.status === 'completed' && (category === 'all' || r.category === category));
  const n = (o: TeamChallengeRow['outcome']) => done.filter((r) => r.outcome === o).length;
  return { done, played: done.length, won: n('won'), lost: n('lost'), draw: n('draw') };
}
