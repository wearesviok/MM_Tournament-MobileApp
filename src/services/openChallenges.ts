import { openFormat } from '@/config/challengeFormats';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import type { AccountUser } from './account';
import { matchStart } from './challengeLifecycle';
import { matchMins } from '@/config/challengeSports';
import { notifyChallenge } from './challengeNotify';
import { accessOf, deny, mayCreate, mayJoin, startProblem, type Access, type Denied, type Done } from './challengeRules';
import { groundById, groundsAt, ME, registerChallengeSource, type TeamChallengeRow } from './teamChallenges';
import { haversineKm, type LatLng } from './tournaments';

/**
 * Open challenges: anyone who meets the rules can join until registration closes or it is full.
 * In-app typed mock. Every rule (organizer only, limits, deadline, duplicates, age, skill) runs here.
 * TODO(api): GET/POST /challenges/open · POST /challenges/open/:id/{join,withdraw,approve,reject,remove,close,cancel,result}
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
const wait = (ms = 220) => new Promise<void>((r) => setTimeout(r, ms));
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

// ── Store (development samples; nothing is listed in production until the API exists) ────
const P = (id: string, name: string, initials: string, daysAgo = 1, detail?: string, verified = true): OpenPerson => ({ id, name, initials, detail, verified, at: Date.now() - daysAgo * DAY });
const crew = [P('MM-310003', 'Rahul Menon', 'RM', 1, 'Intermediate'), P('MM-204876', 'Anjali Menon', 'AM', 2, 'Advanced'), P('MM-310018', 'Kevin Joseph', 'KJ', 1, 'Intermediate'), P('MM-310007', 'Joel Paul', 'JP', 3, 'Intermediate', false), P('MM-310008', 'Basil George', 'BG', 5, 'Intermediate', false), P('MM-310005', 'Nihal Shaji', 'NS', 2, 'Advanced')];
const ymd = (n: number) => {
  const d = new Date(Date.now() + n * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** A ground that takes the sport and is free then (samples must obey the same rule as the form). */
const freeGround = (sport: string, date: string, time: string, prefer: string) => {
  const free = groundsAt(sport, date, time).filter((g) => g.free);
  return (free.find((g) => g.id === prefer) ?? free[0] ?? groundsAt(sport, date, time)[0])!.id;
};
type Seed = Partial<OpenChallenge> & Pick<OpenChallenge, 'id' | 'title' | 'sport' | 'format' | 'date' | 'time' | 'organizer' | 'max' | 'slots'> & { ground: string };
const seed = ({ ground, ...s }: Seed): OpenChallenge => ({
  description: '',
  rules: '',
  skill: 'any',
  ages: 'any',
  mode: 'individual',
  approval: false,
  deadline: matchStart(s) - 11 * HOUR,
  groundId: freeGround(s.sport, s.date, s.time, ground),
  city: 'Kochi',
  participants: [s.organizer],
  requests: [],
  left: [],
  createdAt: Date.now() - 2 * DAY,
  ...s,
});
let rows: OpenChallenge[] | null = null;
let me: AccountUser | null = null;
function samples(user: AccountUser | null): OpenChallenge[] {
  if (!__DEV__) return [];
  const mine = P(user?.id ?? ME, user?.name ?? 'You', (user?.name ?? 'You').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), 3);
  const nikhil = P('MM-310021', 'Nikhil P.', 'NP', 4);
  const asha = P('MM-310022', 'Asha V.', 'AV', 3);
  const club = P('smp-shuttle-club', 'Kaloor Shuttle Club', 'KS', 6);
  return [
    seed({ id: 'oc-sunday', title: 'Sunday 7-a-side', sport: 'football', format: '7s', date: ymd(2), time: '07:00', ground: 'vyttila', organizer: nikhil, max: 14, slots: 10, skill: 'intermediate', featured: true, participants: [nikhil, ...crew.slice(0, 5)], description: 'Friendly game. Two halves of 25 minutes. Bibs provided.', rules: 'Turf shoes only. Rolling subs. Be there 15 minutes early.' }),
    seed({ id: 'oc-smash', title: 'Smash evening', sport: 'badminton', format: 'singles', date: ymd(8), time: '17:30', ground: 'shuttle', organizer: club, max: 16, slots: 15, approval: true, featured: true, participants: [club, ...crew.slice(0, 2)], description: 'Round robin singles. Shuttles provided.', rules: 'Non-marking shoes only.' }),
    seed({ id: 'oc-volley', title: 'Sunset volley', sport: 'volleyball', format: '6s', date: ymd(9), time: '16:30', ground: 'kaloor', organizer: asha, max: 12, slots: 11, skill: 'beginner', createdAt: Date.now() - 5 * HOUR, participants: [asha, crew[3]!], description: 'New players welcome.' }),
    seed({ id: 'oc-box', title: 'Box cricket night', sport: 'cricket', format: 'box', date: ymd(4), time: '19:00', ground: 'infopark', organizer: P('MM-310023', 'Dev S.', 'DS', 2), max: 2, slots: 1, mode: 'team', description: 'One team wanted. 8 overs a side.', rules: 'Tennis ball.' }),
    seed({ id: 'oc-u18', title: 'Under 18 pickleball', sport: 'pickleball', format: 'singles', date: ymd(5), time: '16:00', ground: 'edappally', organizer: club, max: 8, slots: 7, ages: 'u18', createdAt: Date.now() - 20 * HOUR }),
    // My own, and one I joined: same ids as the older samples in teamChallenges.ts, so each shows once.
    seed({ id: 'op-1', title: 'Weekend T10', sport: 'cricket', format: 't10', date: ymd(3), time: '09:00', ground: 'kaloor', organizer: mine, max: 22, slots: 18, approval: true, participants: [mine, ...crew.slice(0, 3)], requests: [P('MM-660392', 'Sanju Varghese', 'SV', 0.2, 'Advanced'), P('MM-310002', 'Akhil Raj', 'AR', 0.1, 'Intermediate', false)], description: 'Friendly T10.', rules: 'Tennis ball. Bring your own bat.' }),
    seed({ id: 'op-2', title: 'Football 7s', sport: 'football', format: '7s', date: ymd(6), time: '17:00', ground: 'maidaan', organizer: nikhil, max: 14, slots: 12, participants: [nikhil, crew[5]!, mine] }),
  ];
}
const all = () => (rows ??= samples(me));
/** The signed-in player (samples include a challenge of theirs). */
export function bindOpenUser(user: AccountUser | null) {
  if (user?.id === me?.id) return;
  me = user;
  rows = null;
}
const subs = new Set<() => void>();
export const onOpenChange = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
const put = (c: OpenChallenge) => {
  rows = all().map((x) => (x.id === c.id ? c : x));
  for (const fn of subs) fn();
  return { ok: true as const, row: c };
};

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
      (!f.city || groundById(c.groundId).area === f.city) &&
      inDate(c, f.date, now)
    );
  });
  const soon = (a: OpenChallenge, b: OpenChallenge) => matchStart(a) - matchStart(b);
  if (tab === 'featured') return hit.filter((c) => c.featured).sort(soon);
  if (tab === 'nearby') return hit.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999) || soon(a, b));
  if (tab === 'trending') return hit.filter((c) => heat(c, now) > 0).sort((a, b) => heat(b, now) - heat(a, now) || soon(a, b));
  return hit.sort((a, b) => b.createdAt - a.createdAt);
}
export async function listOpenChallenges(centre?: LatLng): Promise<OpenListRow[]> {
  await wait();
  return all().map((c) => ({ ...c, distanceKm: centre ? haversineKm(centre, groundById(c.groundId)) : undefined }));
}
/** Requests are for the organizer only. */
export async function getOpenChallenge(id: string, viewerId?: string): Promise<OpenChallenge | null> {
  await wait(120);
  const c = all().find((x) => x.id === id);
  if (!c) return null;
  return c.organizer.id === viewerId ? c : { ...c, requests: c.requests.filter((r) => r.id === viewerId), left: c.left.filter((l) => l.id === viewerId) };
}

// ── Writes ───────────────────────────────────────────────────────────────
const link = (id: string) => `/challenge/open/${id}`;
const person = (u: AccountUser, detail?: string): OpenPerson => ({ id: u.id, name: u.name, initials: u.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), detail, verified: u.verified, at: Date.now() });

export async function createOpenChallenge(user: AccountUser, d: OpenDraft): Promise<Done<OpenChallenge>> {
  await wait();
  const bad = mayCreate(await accessOf(user));
  if (bad) return bad;
  const fields = { ...stepProblems(d, 0), ...stepProblems(d, 1), ...stepProblems(d, 2) };
  if (Object.keys(fields).length) return deny('invalid', Object.values(fields)[0]!, fields);
  if (all().some((c) => c.organizer.id === user.id && !c.cancelled && c.date === d.date && c.time === d.time && c.sport === d.sport)) return deny('duplicate', 'You already have an open challenge in this sport at this time.');
  const row: OpenChallenge = { ...d, title: d.title.trim(), description: d.description.trim(), rules: d.rules.trim(), id: `oc-${Date.now().toString(36)}`, organizer: person(user), participants: [person(user, 'Organizer')], requests: [], left: [], createdAt: Date.now() };
  rows = [row, ...all()];
  for (const fn of subs) fn();
  notifyChallenge([user.id], 'Open challenge published', `${row.title} is live. Players can join now.`, link(row.id), 'ok');
  return { ok: true, row };
}

const find = (id: string) => all().find((c) => c.id === id);
const GONE = deny('changed', 'This challenge could not be found.');

export async function joinOpenChallenge(user: AccountUser, id: string): Promise<Done<OpenChallenge>> {
  await wait();
  const access = await accessOf(user);
  const c = find(id);
  if (!c) return GONE;
  const bad = joinProblem(c, user, access);
  if (bad) return bad;
  const p = person(user, SKILL_LEVELS.find((l) => l.id === user.skills?.find((s) => s.sport === c.sport)?.level)?.label);
  const left = c.left.filter((l) => l.id !== user.id);
  if (c.approval) {
    notifyChallenge([c.organizer.id], `${user.name} wants to join`, c.title, link(id), 'wait');
    notifyChallenge([user.id], `Request sent for ${c.title}`, 'We will tell you when the organizer replies.', link(id), 'wait');
    return put({ ...c, left, requests: [...c.requests, p] });
  }
  notifyChallenge([c.organizer.id], `${user.name} joined`, c.title, link(id), 'ok');
  notifyChallenge([user.id], `You're in: ${c.title}`, 'See it in My challenges.', link(id), 'ok');
  return put({ ...c, left, participants: [...c.participants, p] });
}

export async function withdrawOpenChallenge(user: AccountUser, id: string): Promise<Done<OpenChallenge>> {
  await wait();
  const c = find(id);
  if (!c) return GONE;
  const part = myPart(c, user.id);
  if (part !== 'joined' && part !== 'requested') return deny('changed', "You're not in this challenge.");
  if (c.cancelled || Date.now() >= c.deadline) return deny('closed', 'Registration has closed, so you can no longer withdraw here. Message the organizer.');
  notifyChallenge([c.organizer.id], `${user.name} withdrew`, c.title, link(id));
  return put({ ...c, participants: c.participants.filter((p) => p.id !== user.id), requests: c.requests.filter((p) => p.id !== user.id), left: [...c.left.filter((l) => l.id !== user.id), { id: user.id, why: 'withdrawn', at: Date.now() }] });
}

/** Organizer only. `ok` says why the change is not possible any more. */
async function manage(user: AccountUser, id: string, change: (c: OpenChallenge) => OpenChallenge | Denied): Promise<Done<OpenChallenge>> {
  await wait();
  const c = find(id);
  if (!c) return GONE;
  if (c.organizer.id !== user.id) return deny('not_allowed', 'Only the organizer can do this.');
  if (c.cancelled) return deny('changed', 'This challenge is cancelled.');
  const next = change(c);
  return 'code' in next ? next : put(next);
}
export const answerRequest = (user: AccountUser, id: string, personId: string, approve: boolean) =>
  manage(user, id, (c) => {
    const p = c.requests.find((r) => r.id === personId);
    if (!p) return deny('changed', 'This request was already answered.');
    if (approve && slotsLeft(c) === 0) return deny('full', 'All public slots are taken. Remove someone first.');
    notifyChallenge([personId], approve ? `You're in: ${c.title}` : `${c.title}: not approved`, approve ? 'The organizer approved your request.' : 'The organizer could not fit you in this time.', link(id), approve ? 'ok' : 'info');
    const requests = c.requests.filter((r) => r.id !== personId);
    return approve ? { ...c, requests, participants: [...c.participants, { ...p, at: Date.now() }] } : { ...c, requests, left: [...c.left, { id: personId, why: 'rejected', at: Date.now() }] };
  });
export const removeParticipant = (user: AccountUser, id: string, personId: string) =>
  manage(user, id, (c) => {
    if (personId === c.organizer.id) return deny('not_allowed', 'You cannot remove yourself. Cancel the challenge instead.');
    if (!c.participants.some((p) => p.id === personId)) return deny('changed', 'They already left.');
    if (openState(c) === 'played') return deny('closed', 'The match has been played.');
    notifyChallenge([personId], `Removed from ${c.title}`, 'The organizer removed you from this challenge.', link(id), 'bad');
    return { ...c, participants: c.participants.filter((p) => p.id !== personId), left: [...c.left, { id: personId, why: 'removed', at: Date.now() }] };
  });
export const closeRegistration = (user: AccountUser, id: string) =>
  manage(user, id, (c) => (openState(c) === 'open' || openState(c) === 'full' ? { ...c, closed: true } : deny('closed', 'Registration is already closed.')));
export const cancelOpenChallenge = (user: AccountUser, id: string) =>
  manage(user, id, (c) => {
    if (openState(c) === 'played') return deny('closed', 'The match has been played.');
    notifyChallenge([...c.participants, ...c.requests].map((p) => p.id), `${c.title} is cancelled`, 'The organizer cancelled this challenge.', link(id), 'bad');
    return { ...c, cancelled: true };
  });
/** After the match: the organizer records the winner, or that it was played without one. */
export const recordOpenResult = (user: AccountUser, id: string, winner: string | null) =>
  manage(user, id, (c) => {
    if (openState(c) !== 'played') return deny('invalid', 'Add the result after the match.');
    if (c.result) return deny('changed', 'The result is already recorded.');
    if (winner && !c.participants.some((p) => p.id === winner)) return deny('invalid', 'Choose someone who took part.');
    const name = c.participants.find((p) => p.id === winner)?.name;
    notifyChallenge(c.participants.map((p) => p.id), `Result: ${c.title}`, name ? `Winner: ${name}` : 'Played', link(id), 'ok');
    return { ...c, result: { winner, at: Date.now() } };
  });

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
  return id ? all().flatMap((c) => openAsRow(c, id) ?? []) : [];
});
