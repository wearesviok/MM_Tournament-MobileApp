import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useSyncExternalStore } from 'react';
import {
  ACTIVITIES,
  addDays,
  dayNumber,
  dayOf,
  daysBetween,
  draftProblems,
  endOf,
  joined,
  MAX_GROUP,
  phaseOf,
  progressOf,
  rankingOf,
  titleOfGoal,
  type Activity,
  type Day,
  type FitnessChallenge,
  type FitnessDraft,
  type Log,
  type Member,
} from '@/fitness/model';
import type { AccountUser } from './account';
import { notifyChallenge } from './challengeNotify';
import { accessOf, deny, mayCreate, mayJoin, type Done } from './challengeRules';
import { health } from './health/source';
import type { HealthStatus } from './health/types';
import { ME, registerChallengeSource, type TeamChallengeRow } from './teamChallenges';

/**
 * Fitness challenges and the player's own activity, saved on this phone.
 * My activity is real: read from Apple Health / Health Connect (verified) or typed in (manual).
 * Other people's activity needs the server, so it stays empty here; only the development samples carry made-up
 * numbers, and those are marked `sample` and labelled on screen.
 * TODO(api): /challenges/fitness (create, invite, answer, members, cancel) · PUT /me/activity (daily totals, checked
 * server-side) · GET /challenges/fitness/:id/progress (everyone's verified totals).
 */
export type FitnessState = {
  ready: boolean;
  challenges: FitnessChallenge[];
  mine: Partial<Record<Activity, Log>>;
  /** Sample teammates' activity, by member id. Never mine. */
  others: Record<string, Log>;
  connected: Activity[];
  lastSync: number | null;
  syncing: boolean;
  syncError: string | null;
};
const EMPTY: FitnessState = { ready: false, challenges: [], mine: {}, others: {}, connected: [], lastSync: null, syncing: false, syncError: null };
let state = EMPTY;
let me: AccountUser | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const key = (id: string) => `mm.fitness.v1:${id}`;
const today = () => dayOf(new Date());

function set(patch: Partial<FitnessState>, save = true) {
  state = { ...state, ...patch };
  if (save && me) AsyncStorage.setItem(key(me.id), JSON.stringify({ challenges: state.challenges.filter((c) => !c.sample), mine: state.mine, connected: state.connected, lastSync: state.lastSync })).catch(() => {});
  for (const fn of subs) fn();
}

/** Development samples: a couple, a group and an invitation. My own rows in them stay real. */
function samples(user: AccountUser): Pick<FitnessState, 'challenges' | 'others'> {
  if (!__DEV__) return { challenges: [], others: {} };
  const t = today();
  const my: Member = { id: user.id, name: user.name, initials: initials(user.name), state: 'joined' };
  const p = (id: string, name: string, ini: string): Member => ({ id, name, initials: ini, state: 'joined' });
  const meera = p('MM_310012', 'Meera Krishnan', 'MK');
  const rahul = p('MM_310003', 'Rahul Menon', 'RM');
  const fathima = p('MM_310011', 'Fathima Rahman', 'FR');
  const dev = p('MM_310023', 'Dev S.', 'DS');
  const anjali = p('smp-anjali', 'Anjali N.', 'AN');
  const log = (values: number[], manual = false): Log => Object.fromEntries(values.map((v, i) => [addDays(t, i - values.length + 1), manual ? { verified: 0, manual: v } : { verified: v, manual: 0 }]));
  const base = { sample: true, createdAt: Date.now() - 4 * 86400000 } as const;
  return {
    challenges: [
      // Same ids as the older rows in teamChallenges.ts, so each shows once.
      { ...base, id: 'ft-2', activity: 'steps', goal: 10000, days: 7, start: addDays(t, -3), format: 'couple', organizerId: user.id, members: [my, meera] },
      { ...base, id: 'ft-walkers', name: 'Vyttila Walkers', activity: 'steps', goal: 10000, days: 7, start: addDays(t, -4), format: 'group', organizerId: user.id, members: [my, rahul, fathima, meera, dev, { ...anjali, state: 'invited' }] },
      { ...base, id: 'ft-1', activity: 'walk', goal: 5, days: 7, start: addDays(t, 2), format: 'couple', organizerId: anjali.id, createdAt: Date.now() - 10 * 3600000, members: [anjali, { ...my, state: 'invited' }] },
    ],
    others: { [meera.id]: log([10950, 10240, 10980, 11110, 8120]), [rahul.id]: log([14200, 13100, 15050, 14300, 12250]), [fathima.id]: log([12800, 12100, 13900, 13200, 11700]), [dev.id]: log([7200, 6800, 8100, 7400, 6500], true) },
  };
}
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Loads the player's saved fitness data (once per player). */
export function bindFitnessUser(user: AccountUser | null): Promise<void> {
  if (user?.id === me?.id && loading) {
    me = user;
    return loading;
  }
  me = user;
  state = EMPTY;
  loading = (async () => {
    if (!user) return set({ ready: true }, false);
    const raw = await AsyncStorage.getItem(key(user.id)).catch(() => null);
    if (me?.id !== user.id) return;
    let saved: Partial<FitnessState> = {};
    try {
      saved = raw ? (JSON.parse(raw) as Partial<FitnessState>) : {};
    } catch {
      // A damaged save: start again rather than fail.
    }
    const s = samples(user);
    set({ ...saved, challenges: [...(saved.challenges ?? []), ...s.challenges], others: s.others, ready: true }, false);
  })();
  return loading;
}
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
export const getFitness = () => state;
export const useFitness = () =>
  useSyncExternalStore(
    subscribe,
    useCallback(() => state, []),
    () => EMPTY,
  );
/** Everyone's logs for a challenge: mine from this phone, others from the server (samples in development). */
export const logsFor = (c: FitnessChallenge, s: FitnessState, meId: string): Record<string, Log | undefined> => ({ ...(c.sample ? s.others : {}), [meId]: s.mine[c.activity] });

// ── Challenges ───────────────────────────────────────────────────────────
const link = (id: string) => `/challenge/fitness/${id}`;
const find = (id: string) => state.challenges.find((c) => c.id === id);
const put = (c: FitnessChallenge): Done<FitnessChallenge> => {
  set({ challenges: state.challenges.map((x) => (x.id === c.id ? c : x)) });
  return { ok: true, row: c };
};
const GONE = deny('changed', 'This challenge could not be found.');

export async function createFitnessChallenge(user: AccountUser, d: FitnessDraft): Promise<Done<FitnessChallenge>> {
  await bindFitnessUser(user);
  const bad = mayCreate(await accessOf(user));
  if (bad) return bad;
  const fields = draftProblems(d, user.id, today());
  if (Object.keys(fields).length) return deny('invalid', Object.values(fields)[0]!, fields);
  const end = addDays(d.start, d.days - 1);
  const who = [...d.invite.map((p) => p.id)].sort().join();
  const same = state.challenges.some(
    (c) => !c.sample && !c.cancelledAt && c.format === d.format && c.activity === d.activity && c.goal === d.goal && c.start <= end && endOf(c) >= d.start && c.members.filter((m) => m.id !== user.id).map((m) => m.id).sort().join() === who,
  );
  if (same) return deny('duplicate', 'You already have this challenge on these dates.');
  const row: FitnessChallenge = {
    id: `fc-${Date.now().toString(36)}`,
    name: d.name?.trim() || undefined,
    activity: d.activity,
    goal: d.goal,
    days: d.days,
    start: d.start,
    format: d.format,
    organizerId: user.id,
    members: [{ id: user.id, name: user.name, initials: initials(user.name), state: 'joined' }, ...d.invite.map((p) => ({ ...p, state: 'invited' as const }))],
    createdAt: Date.now(),
  };
  set({ challenges: [row, ...state.challenges] });
  if (d.invite.length) notifyChallenge(d.invite.map((p) => p.id), `${user.name} invited you`, `${titleOfGoal(row)} for ${d.days} day${d.days === 1 ? '' : 's'}.`, link(row.id));
  notifyChallenge([user.id], d.invite.length ? 'Fitness challenge sent' : 'Fitness challenge started', titleOfGoal(row), link(row.id), 'ok');
  return { ok: true, row };
}

export async function answerFitnessInvite(user: AccountUser, id: string, accept: boolean): Promise<Done<FitnessChallenge>> {
  if (accept) {
    const bad = mayJoin(await accessOf(user));
    if (bad) return bad;
  }
  const c = find(id);
  if (!c) return GONE;
  if (c.members.find((m) => m.id === user.id)?.state !== 'invited' || ['cancelled', 'finished'].includes(phaseOf(c, today()))) return deny('changed', 'This invitation is no longer open.');
  notifyChallenge([c.organizerId], `${user.name} ${accept ? 'joined' : 'declined'}`, c.name ?? titleOfGoal(c), link(id), accept ? 'ok' : 'info');
  return put(stateOf(c, user.id, accept ? 'joined' : 'declined'));
}
const stateOf = (c: FitnessChallenge, id: string, s: Member['state']): FitnessChallenge => ({ ...c, members: c.members.map((m) => (m.id === id ? { ...m, state: s } : m)) });

/** Organizer only, while the challenge is running or to come. */
function managed(user: AccountUser, id: string): FitnessChallenge | ReturnType<typeof deny> {
  const c = find(id);
  if (!c) return GONE;
  if (c.organizerId !== user.id) return deny('not_allowed', 'Only the person who created the challenge can do this.');
  return ['cancelled', 'finished'].includes(phaseOf(c, today())) ? deny('closed', 'This challenge is over.') : c;
}
export async function inviteMembers(user: AccountUser, id: string, people: { id: string; name: string; initials: string }[]): Promise<Done<FitnessChallenge>> {
  const c = managed(user, id);
  if ('code' in c) return c;
  if (c.format !== 'group') return deny('not_allowed', 'Only a group can grow.');
  const active = new Set(c.members.filter((m) => m.state === 'joined' || m.state === 'invited').map((m) => m.id));
  const fresh = people.filter((p) => !active.has(p.id));
  if (!fresh.length) return deny('duplicate', 'They are already in or invited.');
  if (active.size + fresh.length > MAX_GROUP) return deny('full', `A group can have up to ${MAX_GROUP} people.`);
  const ids = new Set(fresh.map((p) => p.id));
  notifyChallenge([...ids], `${user.name} invited you`, c.name ?? titleOfGoal(c), link(id));
  return put({ ...c, members: [...c.members.filter((m) => !ids.has(m.id)), ...fresh.map((p) => ({ id: p.id, name: p.name, initials: p.initials, state: 'invited' as const }))] });
}
export async function removeMember(user: AccountUser, id: string, memberId: string): Promise<Done<FitnessChallenge>> {
  const c = managed(user, id);
  if ('code' in c) return c;
  if (memberId === user.id) return deny('not_allowed', 'Cancel the challenge instead.');
  const m = c.members.find((x) => x.id === memberId);
  if (!m || !['joined', 'invited'].includes(m.state)) return deny('changed', 'They already left.');
  notifyChallenge([memberId], m.state === 'invited' ? 'Invitation withdrawn' : 'Removed from a challenge', c.name ?? titleOfGoal(c), link(id));
  return put(stateOf(c, memberId, 'removed'));
}
export async function leaveFitness(user: AccountUser, id: string): Promise<Done<FitnessChallenge>> {
  const c = find(id);
  if (!c) return GONE;
  if (c.organizerId === user.id) return deny('not_allowed', 'You created this challenge. Cancel it instead.');
  if (c.members.find((m) => m.id === user.id)?.state !== 'joined') return deny('changed', "You're not in this challenge.");
  notifyChallenge([c.organizerId], `${user.name} left`, c.name ?? titleOfGoal(c), link(id));
  return put(stateOf(c, user.id, 'left'));
}
export async function cancelFitness(user: AccountUser, id: string): Promise<Done<FitnessChallenge>> {
  const c = managed(user, id);
  if ('code' in c) return c;
  notifyChallenge(c.members.filter((m) => m.id !== user.id && ['joined', 'invited'].includes(m.state)).map((m) => m.id), 'Challenge cancelled', c.name ?? titleOfGoal(c), link(id), 'bad');
  return put({ ...c, cancelledAt: Date.now() });
}
/** Development only: stands in for an invited person's phone. */
export async function previewFitnessReply(user: AccountUser, id: string, memberId: string, accept: boolean): Promise<Done<FitnessChallenge>> {
  const c = find(id);
  if (!__DEV__ || !c || c.members.find((m) => m.id === memberId)?.state !== 'invited') return GONE;
  notifyChallenge([user.id], `${c.members.find((m) => m.id === memberId)!.name} ${accept ? 'joined' : 'declined'}`, c.name ?? titleOfGoal(c), link(id), accept ? 'ok' : 'info');
  return put(stateOf(c, memberId, accept ? 'joined' : 'declined'));
}

// ── My activity ──────────────────────────────────────────────────────────
/** Activity typed in by hand: replaces that day's manual value; 0 clears it. Verified values are never touched. */
export function setManual(activity: Activity, day: Day, value: number): Done<DayLog> {
  const s = ACTIVITIES[activity];
  if (!(value >= 0 && value <= s.max)) return deny('invalid', `Enter up to ${s.max.toLocaleString('en-IN')} ${s.unit}.`);
  if (day > today()) return deny('invalid', 'You cannot add activity for a later day.');
  const log = state.mine[activity] ?? {};
  set({ mine: { ...state.mine, [activity]: { ...log, [day]: { verified: log[day]?.verified ?? 0, manual: value } } } });
  return { ok: true, row: { day, value } };
}
type DayLog = { day: Day; value: number };

export const healthName = health.name;
export const healthStatus = (): Promise<HealthStatus> => health.status();
export const openHealthSettings = () => health.openSettings?.();

/** Asks to read only the chosen kinds, then syncs. */
export async function connectHealth(kinds: Activity[]): Promise<Done<Activity[]>> {
  const st = await health.status();
  if (st !== 'ready') return deny('not_allowed', st === 'needs_build' ? `${health.name} needs the installed Mera Maidaan app. It does not work in this preview.` : st === 'missing' ? 'Install or update Health Connect first.' : 'This device has no health data to read.');
  try {
    const got = await health.request(kinds);
    if (!got.length) return deny('not_allowed', `No access was given. You can change this in ${health.name}.`);
    set({ connected: [...new Set([...state.connected, ...got])] });
    await syncHealth(true);
    return { ok: true, row: got };
  } catch {
    return deny('invalid', `${health.name} did not respond. Try again.`);
  }
}
export function disconnectHealth() {
  set({ connected: [], lastSync: null, syncError: null });
}

const HISTORY_DAYS = 30;
let running: Promise<void> | null = null;
/** Reads the connected kinds for the last 30 days (Health Connect's own limit) or the longest running challenge if that is shorter. */
export function syncHealth(force = false): Promise<void> {
  if (!state.ready || !state.connected.length) return Promise.resolve();
  if (!force && state.lastSync && Date.now() - state.lastSync < 60000) return Promise.resolve();
  return (running ??= run().finally(() => {
    running = null;
  }));
}
async function run() {
  const who = me?.id;
  const kinds = state.connected;
  const to = today();
  const from = addDays(to, -(HISTORY_DAYS - 1));
  set({ syncing: true, syncError: null }, false);
  try {
    if ((await health.status()) !== 'ready') throw new Error('not ready');
    const read = await Promise.all(kinds.map(async (k) => [k, await health.readDaily(k, from, to)] as const));
    if (me?.id !== who) return;
    const mine = { ...state.mine };
    for (const [k, days] of read) {
      const log: Log = { ...mine[k] };
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const manual = log[d]?.manual ?? 0;
        // What the health app says now replaces the old value, so a deleted entry goes away here too.
        if (days[d] || manual) log[d] = { verified: days[d] ?? 0, manual };
        else delete log[d];
      }
      mine[k] = log;
    }
    set({ mine, lastSync: Date.now(), syncing: false });
  } catch {
    if (me?.id === who) set({ syncing: false, syncError: `Could not read ${health.name}. Your last synced activity is shown.` }, false);
  }
}

// ── The shared challenge lists ───────────────────────────────────────────
const ACTIVITY_KEY: Partial<Record<Activity, TeamChallengeRow['activity']>> = { steps: 'walking', walk: 'walking', run: 'running' };
export function fitnessAsRow(c: FitnessChallenge, s: FitnessState, meId: string, day = today()): TeamChallengeRow | null {
  const my = c.members.find((m) => m.id === meId);
  if (!my) return null;
  const mine = c.organizerId === meId;
  const phase = phaseOf(c, day);
  const others = c.members.filter((m) => m.id !== meId);
  const other = (mine ? others.find((m) => m.state !== 'removed') : c.members.find((m) => m.id === c.organizerId)) ?? my;
  // A couple that nobody joined yet is still an open invitation; a group goes ahead with whoever is in.
  const waiting = mine && c.format === 'couple' && others.every((m) => m.state === 'invited');
  const refused = mine && c.format === 'couple' && others.length > 0 && others.every((m) => m.state === 'declined' || m.state === 'removed');
  const status: TeamChallengeRow['status'] =
    phase === 'cancelled' ? 'cancelled' : my.state === 'declined' || refused ? 'declined' : my.state === 'left' || my.state === 'removed' ? 'withdrawn' : my.state === 'invited' ? (phase === 'finished' ? 'expired' : 'pending') : phase === 'finished' ? 'completed' : waiting ? 'pending' : phase === 'active' ? 'live' : 'accepted';
  const logs = logsFor(c, s, meId);
  const p = progressOf(c, logs[meId], day);
  const ranked = c.format !== 'solo' && status === 'completed' ? rankingOf(c, logs, day).filter((r) => r.rank !== null) : [];
  const won = ranked.length > 1 && ranked[0]!.member.id === meId && ranked.filter((r) => r.rank === 1).length === 1;
  return {
    id: c.id,
    category: 'fitness',
    title: my.state === 'invited' ? `${other.name} invited you` : (c.name ?? titleOfGoal(c)),
    sport: 'fitness',
    activity: ACTIVITY_KEY[c.activity],
    status,
    outcome: won ? 'won' : undefined,
    direction: mine ? 'sent' : 'received',
    createdByMe: mine,
    date: c.start,
    time: '00:00',
    groundId: '',
    place: `${c.format === 'solo' ? 'Solo' : c.format === 'couple' ? 'Couple' : `Group of ${joined(c).length}`} · ${my.state === 'invited' || c.name ? titleOfGoal(c) : `${c.days} day${c.days === 1 ? '' : 's'}`}`,
    progress: status === 'completed' ? `${p.metDays} of ${c.days} days · verified` : `Day ${dayNumber(c, day)} of ${c.days}`,
    label: status === 'live' ? 'Active' : undefined,
    createdAt: c.createdAt,
    closedAt: c.cancelledAt,
    fromTeamId: ME,
    toTeamId: other.id,
    opponent: { id: other.id, name: c.format === 'solo' ? 'Solo' : other.name, short: c.format === 'solo' ? 'Solo' : other.name, initials: other.initials },
  };
}
registerChallengeSource(async () => {
  const user = me;
  if (!user) return [];
  await bindFitnessUser(user);
  return state.challenges.flatMap((c) => fitnessAsRow(c, state, user.id) ?? []);
});
/** Days of sample or real activity a challenge can show (for the empty state). */
export const daysLeft = (c: FitnessChallenge, day = today()) => Math.max(0, daysBetween(day, endOf(c)));
