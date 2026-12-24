import { openFormat } from '@/config/challengeFormats';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import { tournamentApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import type { AccountUser } from './account';
import { matchStart } from './challengeLifecycle';
import { matchMins } from '@/config/challengeSports';
import { accessOf, deny, mayCreate, mayJoin, startProblem, type Access, type Denied, type Done } from './challengeRules';
import { groundById, groundsAt, ME, registerChallengeSource, rememberGrounds, type TeamChallengeRow } from './teamChallenges';
import { haversineKm, type LatLng } from './tournaments';

/**
 * Open challenges: anyone who meets the rules can join until registration closes or it is full.
 * Kept by the tournament server (/open-challenges), which enforces who may do what and tells the other players.
 * The age and skill checks, which the server has no data for, run here first.
 */
export type OpenMode = 'individual' | 'team';
export type OpenAges = 'any' | 'u18' | '18plus';
export type OpenPerson = { id: string; name: string; initials: string; detail?: string; verified?: boolean; at: number };
export type OpenChallenge = {
  id: string;
  title: string;
  sport: string;
  format: string;
  description: string;
  rules: string;
  skill: SkillLevel | 'any';
  ages: OpenAges;
  mode: OpenMode;
  /** Everyone who can take part; `slots` of them are open to the public, the rest the organizer keeps. */
  max: number;
  slots: number;
  approval: boolean;
  /** Registration closes at this time (ms). */
  deadline: number;
  date: string;
  time: string;
  groundId: string;
  city: string;
  organizer: OpenPerson;
  participants: OpenPerson[];
  requests: OpenPerson[];
  /** People who withdrew, were rejected or removed (they see it in their own lists). */
  left: { id: string; why: 'withdrawn' | 'rejected' | 'removed'; at: number }[];
  closed?: boolean;
  cancelled?: boolean;
  featured?: boolean;
  createdAt: number;
  /** Recorded by the organizer after the match. `winner` is a participant id; null = played, no winner. */
  result?: { winner: string | null; at: number };
};
export type OpenDraft = Pick<OpenChallenge, 'title' | 'sport' | 'format' | 'description' | 'rules' | 'skill' | 'ages' | 'mode' | 'max' | 'slots' | 'approval' | 'deadline' | 'date' | 'time' | 'groundId' | 'city'>;

const HOUR = 3600000;
const DAY = 24 * HOUR;
export const publicJoined = (c: OpenChallenge) => c.participants.filter((p) => p.id !== c.organizer.id).length;
/** Public places left. */
export const slotsLeft = (c: OpenChallenge) => Math.max(0, c.slots - publicJoined(c));
/** Places taken of `max`, the ones the organizer keeps included. */
export const takenOf = (c: OpenChallenge) => c.max - slotsLeft(c);
export type OpenState = 'open' | 'full' | 'closed' | 'cancelled' | 'played';
export function openState(c: OpenChallenge, now = Date.now()): OpenState {
  if (c.cancelled) return 'cancelled';
  if (c.result || now >= matchStart(c) + matchMins(c.sport) * 60000) return 'played';
  if (c.closed || now >= c.deadline) return 'closed';
  return slotsLeft(c) === 0 ? 'full' : 'open';
}
export type MyPart = 'organizer' | 'joined' | 'requested' | 'rejected' | 'withdrawn' | 'removed' | 'none';
export function myPart(c: OpenChallenge, userId?: string): MyPart {
  if (!userId) return 'none';
  if (c.organizer.id === userId) return 'organizer';
  if (c.participants.some((p) => p.id === userId)) return 'joined';
  if (c.requests.some((p) => p.id === userId)) return 'requested';
  return c.left.find((l) => l.id === userId)?.why ?? 'none';
}

// ── Rules ────────────────────────────────────────────────────────────────
export const OPEN_LIMITS = { title: 60, text: 400, min: 2, max: 64 };
/** Problems in one step of the form (0 details · 1 participants · 2 schedule). Empty = fine. */
export function stepProblems(d: OpenDraft, step: 0 | 1 | 2, now = Date.now()): Record<string, string> {
  const e: Record<string, string> = {};
  const f = openFormat(d.sport, d.format);
  if (step === 0) {
    if (d.title.trim().length < 4) e.title = 'Give it a title of at least 4 letters.';
    else if (d.title.length > OPEN_LIMITS.title) e.title = `Keep the title under ${OPEN_LIMITS.title} characters.`;
    if (!f) e.format = 'Choose a format this sport supports.';
    if (d.description.length > OPEN_LIMITS.text) e.description = 'Keep the description shorter.';
    if (d.rules.length > OPEN_LIMITS.text) e.rules = 'Keep the rules shorter.';
  }
  if (step === 1) {
    if (d.mode === 'team' && !f?.teams) e.mode = 'This format is for individual players only.';
    if (!Number.isInteger(d.max) || d.max < OPEN_LIMITS.min || d.max > OPEN_LIMITS.max) e.max = `Choose ${OPEN_LIMITS.min} to ${OPEN_LIMITS.max}.`;
    // The organizer takes one place, so at most max - 1 are public.
    if (!Number.isInteger(d.slots) || d.slots < 1 || d.slots > d.max - 1) e.slots = 'Public slots must be at least 1 and leave a place for you.';
  }
  if (step === 2) {
    const when = startProblem(d.date, d.time, now, 2);
    if (when) e.when = when;
    else if (!groundsAt(d.sport, d.date, d.time).some((g) => g.id === d.groundId && g.free)) e.venue = 'Choose a venue that is free at this time.';
    if (!e.when && d.deadline > matchStart(d)) e.deadline = 'Registration must close before the start.';
    if (!e.when && d.deadline <= now) e.deadline = 'Registration must close in the future.';
  }
  return e;
}
const rankOf = (l: SkillLevel) => SKILL_LEVELS.findIndex((x) => x.id === l);
/** Why this player cannot join, or null. */
export function joinProblem(c: OpenChallenge, user: Pick<AccountUser, 'id' | 'skills'>, a: Access, now = Date.now()): Denied | null {
  const part = myPart(c, user.id);
  if (part === 'organizer' || part === 'joined') return deny('duplicate', "You're already in this challenge.");
  if (part === 'requested') return deny('duplicate', 'You already asked to join. Wait for the organizer.');
  if (part === 'removed' || part === 'rejected') return deny('not_allowed', 'The organizer did not approve your place in this challenge.');
  const st = openState(c, now);
  if (st === 'full') return deny('full', 'This challenge is full.');
  if (st !== 'open') return deny('closed', 'Registration is closed.');
  const g = mayJoin(a);
  if (g) return g;
  if (c.ages === 'u18' && !a.minor) return deny('age', 'This challenge is for players under 18.');
  if (c.ages === '18plus' && a.minor) return deny('age', 'This challenge is for players aged 18 and over.');
  const mine = user.skills?.find((s) => s.sport === c.sport)?.level as SkillLevel | undefined;
  if (c.skill !== 'any' && mine && Math.abs(rankOf(mine) - rankOf(c.skill)) > 1) return deny('skill', `This challenge is for ${SKILL_LEVELS.find((l) => l.id === c.skill)!.label.toLowerCase()} players.`);
  return null;
}

// ── What was last read ───────────────────────────────────────────────────
let rows: OpenChallenge[] = [];
let me: AccountUser | null = null;
const all = () => rows;
/** The signed-in player. */
export function bindOpenUser(user: AccountUser | null) {
  if (user?.id === me?.id) return;
  me = user;
  rows = [];
}
const subs = new Set<() => void>();
export const onOpenChange = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
const put = (c: OpenChallenge) => {
  rows = all().some((x) => x.id === c.id) ? all().map((x) => (x.id === c.id ? c : x)) : [c, ...all()];
  for (const fn of subs) fn();
  return { ok: true as const, row: c };
};
/** Reads them all again; signed out or offline keeps what was read. */
async function load(): Promise<void> {
  try {
    rows = await tournamentApi.get<OpenChallenge[]>('/open-challenges');
    await rememberGrounds();
  } catch {
    // Nothing to show that wasn't read already.
  }
}
const path = (id: string, rest = '') => `/open-challenges/${encodeURIComponent(id)}${rest}`;
/** One change on the server; its refusal is shown as it is. */
async function send(run: () => Promise<OpenChallenge>): Promise<Done<OpenChallenge>> {
  try {
    return put(await run());
  } catch (e) {
    if (!isApiError(e)) throw e;
    return deny(e.status === 403 ? 'not_allowed' : 'changed', e.message);
  }
}

// ── Reads ────────────────────────────────────────────────────────────────
export type OpenTab = 'featured' | 'nearby' | 'trending' | 'new';
export type OpenFilters = { sport?: string; format?: string; skill?: SkillLevel; date?: 'week' | 'weekend' | 'month'; city?: string; hasSlots?: boolean };
export type OpenListRow = OpenChallenge & { distanceKm?: number };
const heat = (c: OpenChallenge, now: number) => c.participants.filter((p) => now - p.at < 3 * DAY).length + c.requests.length;
const inDate = (c: OpenChallenge, d: OpenFilters['date'], now: number) => {
  if (!d) return true;
  const at = matchStart(c);
  const dow = new Date(at).getDay();
  return d === 'month' ? at - now <= 30 * DAY : at - now <= 7 * DAY && (d === 'week' || dow === 0 || dow === 6);
};
/** Pure, for tests: what one tab shows, in order. Cancelled, played and closed ones are never offered. */
export function browseOpen(list: OpenListRow[], tab: OpenTab, f: OpenFilters, now = Date.now()): OpenListRow[] {
  const hit = list.filter((c) => {
    const st = openState(c, now);
    return (
      (st === 'open' || (st === 'full' && !f.hasSlots)) &&
      (!f.sport || c.sport === f.sport) &&
      (!f.format || c.format === f.format) &&
      (!f.skill || c.skill === 'any' || c.skill === f.skill) &&
      (!f.city || groundById(c.groundId)?.area === f.city) &&
      inDate(c, f.date, now)
    );
  });
  const soon = (a: OpenChallenge, b: OpenChallenge) => matchStart(a) - matchStart(b);
  if (tab === 'featured') return hit.filter((c) => c.featured).sort(soon);
  if (tab === 'nearby') return hit.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999) || soon(a, b));
  if (tab === 'trending') return hit.filter((c) => heat(c, now) > 0).sort((a, b) => heat(b, now) - heat(a, now) || soon(a, b));
  return hit.sort((a, b) => b.createdAt - a.createdAt);
}
const distanceTo = (groundId: string, centre?: LatLng) => {
  const g = groundById(groundId);
  return centre && g ? haversineKm(centre, g) : undefined;
};
export async function listOpenChallenges(centre?: LatLng): Promise<OpenListRow[]> {
  await load();
  return all().map((c) => ({ ...c, distanceKm: distanceTo(c.groundId, centre) }));
}
/** The server only shows requests to the organizer. */
export async function getOpenChallenge(id: string, viewerId?: string): Promise<OpenChallenge | null> {
  void viewerId;
  const c = await tournamentApi.get<OpenChallenge>(path(id)).catch(() => null);
  if (!c) return null;
  await rememberGrounds();
  return put(c).row;
}

// ── Writes ───────────────────────────────────────────────────────────────
export async function createOpenChallenge(user: AccountUser, d: OpenDraft): Promise<Done<OpenChallenge>> {
  const bad = mayCreate(await accessOf(user));
  if (bad) return bad;
  const fields = { ...stepProblems(d, 0), ...stepProblems(d, 1), ...stepProblems(d, 2) };
  if (Object.keys(fields).length) return deny('invalid', Object.values(fields)[0]!, fields);
  return send(() => tournamentApi.post<OpenChallenge>('/open-challenges', { ...d, title: d.title.trim(), description: d.description.trim(), rules: d.rules.trim() }));
}

export async function joinOpenChallenge(user: AccountUser, id: string): Promise<Done<OpenChallenge>> {
  const access = await accessOf(user);
  const c = await getOpenChallenge(id);
  if (!c) return deny('changed', 'This challenge could not be found.');
  const bad = joinProblem(c, user, access);
  if (bad) return bad;
  return send(() => tournamentApi.post<OpenChallenge>(path(id, '/join')));
}

export async function withdrawOpenChallenge(user: AccountUser, id: string): Promise<Done<OpenChallenge>> {
  void user;
  return send(() => tournamentApi.post<OpenChallenge>(path(id, '/withdraw')));
}

export const answerRequest = (user: AccountUser, id: string, personId: string, approve: boolean) => (void user, send(() => tournamentApi.post<OpenChallenge>(path(id, `/requests/${encodeURIComponent(personId)}`), { approve })));
export const removeParticipant = (user: AccountUser, id: string, personId: string) => (void user, send(() => tournamentApi.delete<OpenChallenge>(path(id, `/participants/${encodeURIComponent(personId)}`))));
export const closeRegistration = (user: AccountUser, id: string) => (void user, send(() => tournamentApi.post<OpenChallenge>(path(id, '/close'))));
export const cancelOpenChallenge = (user: AccountUser, id: string) => (void user, send(() => tournamentApi.post<OpenChallenge>(path(id, '/cancel'))));
/** After the match: the organizer records the winner, or that it was played without one. */
export const recordOpenResult = (user: AccountUser, id: string, winner: string | null) => (void user, send(() => tournamentApi.post<OpenChallenge>(path(id, '/result'), { winner })));

// ── The shared challenge lists (My challenges, History, Profile) ─────────
export function openAsRow(c: OpenChallenge, userId: string, now = Date.now()): TeamChallengeRow | null {
  const part = myPart(c, userId);
  if (part === 'none') return null;
  const st = openState(c, now);
  const mine = part === 'organizer';
  const today = new Date(now).toDateString() === new Date(matchStart(c)).toDateString();
  const status: TeamChallengeRow['status'] =
    part === 'withdrawn' || part === 'removed' ? 'withdrawn' : part === 'rejected' ? 'declined' : st === 'cancelled' ? 'cancelled' : part === 'requested' ? (st === 'open' || st === 'full' ? 'pending' : 'expired') : c.result ? 'completed' : st === 'played' ? 'awaiting_confirm' : today ? 'match_day' : 'accepted';
  const winner = c.participants.find((p) => p.id === c.result?.winner);
  return {
    id: c.id,
    category: 'open',
    title: c.title,
    sport: c.sport,
    format: openFormat(c.sport, c.format)?.label,
    status,
    outcome: c.result?.winner === userId ? 'won' : undefined,
    date: c.date,
    time: c.time,
    groundId: c.groundId,
    createdAt: c.createdAt,
    direction: 'sent',
    createdByMe: mine,
    label: part === 'removed' ? 'Removed' : c.result ? (winner ? (winner.id === userId ? 'Won' : `Winner: ${winner.name}`) : 'Played') : st === 'played' && part !== 'requested' ? (mine ? 'Add result' : 'Result due') : status === 'accepted' ? (mine ? `${takenOf(c)} of ${c.max}` : 'Joined') : undefined,
    fromTeamId: ME,
    toTeamId: c.organizer.id,
    opponent: { id: c.organizer.id, name: mine ? c.title : c.organizer.name, short: mine ? c.title : c.organizer.name, initials: c.organizer.initials },
  };
}
registerChallengeSource(async () => {
  const id = me?.id;
  if (id) await load();
  return id ? all().flatMap((c) => openAsRow(c, id) ?? []) : [];
});
