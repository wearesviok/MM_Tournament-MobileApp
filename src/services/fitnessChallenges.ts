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
import { tournamentApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import type { AccountUser } from './account';
import { accessOf, deny, mayCreate, mayJoin, type Done } from './challengeRules';
import { health } from './health/source';
import type { HealthStatus } from './health/types';
import { ME, registerChallengeSource, type TeamChallengeRow } from './teamChallenges';

/**
 * Fitness challenges and the player's own activity. Challenges are kept by the tournament server, with a copy on
 * this phone for offline viewing. My activity is read from Apple Health / Health Connect (verified) or typed in
 * (manual) and sent to the server, which shows others the verified numbers only.
 */
export type FitnessState = {
  ready: boolean;
  challenges: FitnessChallenge[];
  mine: Partial<Record<Activity, Log>>;
  connected: Activity[];
  lastSync: number | null;
  syncing: boolean;
  syncError: string | null;
};
const EMPTY: FitnessState = { ready: false, challenges: [], mine: {}, connected: [], lastSync: null, syncing: false, syncError: null };
let state = EMPTY;
let me: AccountUser | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const key = (id: string) => `mm.fitness.v1:${id}`;
const today = () => dayOf(new Date());

function set(patch: Partial<FitnessState>, save = true) {
  state = { ...state, ...patch };
  if (save && me) AsyncStorage.setItem(key(me.id), JSON.stringify({ challenges: state.challenges, mine: state.mine, connected: state.connected, lastSync: state.lastSync })).catch(() => {});
  for (const fn of subs) fn();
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
    set({ ...saved, challenges: saved.challenges ?? [], ready: true }, false);
    await refreshFitness();
  })();
  return loading;
}
/** Reads my challenges again; signed out or offline keeps the copy. */
export async function refreshFitness(): Promise<void> {
  const who = me?.id;
  try {
    const list = await tournamentApi.get<FitnessChallenge[]>('/fitness-challenges');
    if (me?.id === who && Array.isArray(list)) set({ challenges: list });
  } catch {
    // The copy stays.
  }
}
/** Sends my daily totals for one activity. */
function pushActivity(activity: Activity, days: Log) {
  tournamentApi.put('/me/activity', { activity, days }).catch(() => {});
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
/** Everyone's logs for a challenge: mine from this phone, others from the server. */
export const logsFor = (c: FitnessChallenge, s: FitnessState, meId: string): Record<string, Log | undefined> => ({ ...c.logs, [meId]: s.mine[c.activity] ?? c.logs?.[meId] });

// ── Challenges ───────────────────────────────────────────────────────────
const link = (id: string) => `/challenge/fitness/${id}`;
const find = (id: string) => state.challenges.find((c) => c.id === id);
const put = (c: FitnessChallenge): Done<FitnessChallenge> => {
  set({ challenges: state.challenges.some((x) => x.id === c.id) ? state.challenges.map((x) => (x.id === c.id ? c : x)) : [c, ...state.challenges] });
  return { ok: true, row: c };
};
const path = (id: string, rest: string) => `/fitness-challenges/${encodeURIComponent(id)}${rest}`;
/** One change on the server; its refusal is shown as it is. */
async function send(run: () => Promise<FitnessChallenge>): Promise<Done<FitnessChallenge>> {
  try {
    return put(await run());
  } catch (e) {
    if (!isApiError(e)) throw e;
    return deny(e.status === 403 ? 'not_allowed' : e.status === 422 ? 'invalid' : 'changed', e.message);
  }
}

export async function createFitnessChallenge(user: AccountUser, d: FitnessDraft): Promise<Done<FitnessChallenge>> {
  await bindFitnessUser(user);
  const bad = mayCreate(await accessOf(user));
  if (bad) return bad;
  const fields = draftProblems(d, user.id, today());
  if (Object.keys(fields).length) return deny('invalid', Object.values(fields)[0]!, fields);
  const { name, invite, ...rest } = d;
  return send(() => tournamentApi.post<FitnessChallenge>('/fitness-challenges', { ...rest, ...(name?.trim() ? { name: name.trim() } : {}), invite: invite.map((p) => p.id) }));
}

export async function answerFitnessInvite(user: AccountUser, id: string, accept: boolean): Promise<Done<FitnessChallenge>> {
  if (accept) {
    const bad = mayJoin(await accessOf(user));
    if (bad) return bad;
  }
  return send(() => tournamentApi.post<FitnessChallenge>(path(id, '/answer'), { accept }));
}
export const inviteMembers = (user: AccountUser, id: string, people: { id: string; name: string; initials: string }[]) => (void user, send(() => tournamentApi.post<FitnessChallenge>(path(id, '/invite'), { userIds: people.map((p) => p.id) })));
export const removeMember = (user: AccountUser, id: string, memberId: string) => (void user, send(() => tournamentApi.delete<FitnessChallenge>(path(id, `/members/${encodeURIComponent(memberId)}`))));
export const leaveFitness = (user: AccountUser, id: string) => (void user, send(() => tournamentApi.post<FitnessChallenge>(path(id, '/leave'))));
export const cancelFitness = (user: AccountUser, id: string) => (void user, send(() => tournamentApi.post<FitnessChallenge>(path(id, '/cancel'))));
// ── My activity ──────────────────────────────────────────────────────────
/** Activity typed in by hand: replaces that day's manual value; 0 clears it. Verified values are never touched. */
export function setManual(activity: Activity, day: Day, value: number): Done<DayLog> {
  const s = ACTIVITIES[activity];
  if (!(value >= 0 && value <= s.max)) return deny('invalid', `Enter up to ${s.max.toLocaleString('en-IN')} ${s.unit}.`);
  if (day > today()) return deny('invalid', 'You cannot add activity for a later day.');
  const log = state.mine[activity] ?? {};
  const total = { verified: log[day]?.verified ?? 0, manual: value };
  set({ mine: { ...state.mine, [activity]: { ...log, [day]: total } } });
  pushActivity(activity, { [day]: total });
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
      if (Object.keys(log).length) pushActivity(k, log);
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
/** Days of activity a challenge can show (for the empty state). */
export const daysLeft = (c: FitnessChallenge, day = today()) => Math.max(0, daysBetween(day, endOf(c)));
