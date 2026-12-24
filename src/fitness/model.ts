/**
 * Fitness challenges: goals, progress, streaks and rankings. Pure, so the server can run the same rules.
 * Verified = read from Apple Health / Health Connect. Manual = typed in: shown to its owner, but it never counts
 * for a streak, a ranking or a shared total.
 */
export type Activity = 'steps' | 'walk' | 'run' | 'calories' | 'workout';
export type FitnessFormat = 'solo' | 'couple' | 'group';
export type Day = string; // yyyy-mm-dd, the player's local day
export type DayValue = { verified: number; manual: number };
export type Log = Record<Day, DayValue>;
export type MemberState = 'joined' | 'invited' | 'declined' | 'left' | 'removed';
export type Member = { id: string; name: string; initials: string; state: MemberState };
export type FitnessChallenge = {
  id: string;
  name?: string;
  activity: Activity;
  goal: number;
  days: number;
  start: Day;
  format: FitnessFormat;
  organizerId: string;
  members: Member[];
  createdAt: number;
  cancelledAt?: number;
  /** Everyone's daily totals from the server (others' typed-in numbers are never sent). */
  logs?: Record<string, Log>;
};
type Spec = { label: string; short: string; unit: string; per: string; presets: number[]; step: number; min: number; max: number };
/** `max` is also the most one day may hold when typed in by hand. */
export const ACTIVITIES: Record<Activity, Spec> = {
  steps: { label: 'Daily steps', short: 'Steps', unit: 'steps', per: 'steps a day', presets: [3000, 5000, 7500, 10000, 12500, 15000], step: 500, min: 1000, max: 60000 },
  walk: { label: 'Walking distance', short: 'Walking', unit: 'km', per: 'km walk a day', presets: [1, 2, 3, 5, 7, 10], step: 1, min: 1, max: 60 },
  run: { label: 'Running distance', short: 'Running', unit: 'km', per: 'km run a day', presets: [1, 2, 3, 5, 7, 10], step: 1, min: 1, max: 60 },
  calories: { label: 'Calories burned', short: 'Calories', unit: 'kcal', per: 'kcal a day', presets: [100, 200, 300, 400, 500, 600], step: 50, min: 50, max: 4000 },
  workout: { label: 'Workout duration', short: 'Workout', unit: 'min', per: 'min workout a day', presets: [15, 20, 30, 45, 60, 90], step: 5, min: 5, max: 480 },
};
export const ACTIVITY_IDS = Object.keys(ACTIVITIES) as Activity[];
export const DURATIONS = [1, 7, 14, 30];
export const MAX_DAYS = 90;
export const MAX_GROUP = 20;

export const num = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString('en-IN');
export const titleOfGoal = (c: Pick<FitnessChallenge, 'goal' | 'activity'>) => `${num(c.goal)} ${ACTIVITIES[c.activity].per}`;

// ── Days ─────────────────────────────────────────────────────────────────
const parse = (d: Day) => {
  const [y, m, x] = d.split('-').map(Number);
  return new Date(y!, m! - 1, x!);
};
export const dayOf = (d: Date): Day => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Day, n: number): Day => {
  const x = parse(d);
  return dayOf(new Date(x.getFullYear(), x.getMonth(), x.getDate() + n));
};
/** Whole days from a to b (DST safe). */
export const daysBetween = (a: Day, b: Day) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const endOf = (c: Pick<FitnessChallenge, 'start' | 'days'>) => addDays(c.start, c.days - 1);
export const daysOf = (c: Pick<FitnessChallenge, 'start' | 'days'>) => Array.from({ length: c.days }, (_, i) => addDays(c.start, i));
export type Phase = 'upcoming' | 'active' | 'finished' | 'cancelled';
export function phaseOf(c: Pick<FitnessChallenge, 'start' | 'days' | 'cancelledAt'>, today: Day): Phase {
  if (c.cancelledAt) return 'cancelled';
  return today < c.start ? 'upcoming' : today > endOf(c) ? 'finished' : 'active';
}
export const dayNumber = (c: Pick<FitnessChallenge, 'start' | 'days'>, today: Day) => Math.min(c.days, Math.max(1, daysBetween(c.start, today) + 1));

// ── Progress ─────────────────────────────────────────────────────────────
export type Progress = { today: DayValue; total: DayValue; streak: number; metDays: number; target: number; hasVerified: boolean };
const at = (log: Log | undefined, d: Day): DayValue => log?.[d] ?? { verified: 0, manual: 0 };
/** One person. Days after today never count, whatever the log says. */
export function progressOf(c: FitnessChallenge, log: Log | undefined, today: Day): Progress {
  const past = daysOf(c).filter((d) => d <= today);
  const total = past.reduce((s, d) => ({ verified: s.verified + at(log, d).verified, manual: s.manual + at(log, d).manual }), { verified: 0, manual: 0 });
  const met = (d: Day) => at(log, d).verified >= c.goal;
  // Today still running does not break a streak; a missed earlier day does.
  let i = past.length - 1;
  if (i >= 0 && past[i] === today && !met(today)) i -= 1;
  let streak = 0;
  for (; i >= 0 && met(past[i]!); i--) streak += 1;
  const inside = today >= c.start && today <= endOf(c);
  return { today: inside ? at(log, today) : { verified: 0, manual: 0 }, total, streak, metDays: past.filter(met).length, target: c.goal * c.days, hasVerified: past.some((d) => at(log, d).verified > 0) };
}
export const joined = (c: FitnessChallenge) => c.members.filter((m) => m.state === 'joined');
export type Combined = { today: number; todayTarget: number; total: number; target: number; streak: number };
/** Couple and Group: everyone's verified activity against everyone's goal. A day counts for the streak when the shared target was met. */
export function combinedOf(c: FitnessChallenge, logs: Record<string, Log | undefined>, today: Day): Combined {
  const ids = joined(c).map((m) => m.id);
  const sum = (d: Day) => ids.reduce((s, id) => s + at(logs[id], d).verified, 0);
  const all: Log = Object.fromEntries(daysOf(c).map((d) => [d, { verified: sum(d), manual: 0 }]));
  const p = progressOf({ ...c, goal: c.goal * Math.max(1, ids.length) }, all, today);
  return { today: p.today.verified, todayTarget: c.goal * Math.max(1, ids.length), total: p.total.verified, target: p.target, streak: p.streak };
}
export type RankRow = { member: Member; total: number; manual: number; /** null: no verified activity, so not ranked. */ rank: number | null; pct: number };
/** Highest verified total first; equal totals share a rank. */
export function rankingOf(c: FitnessChallenge, logs: Record<string, Log | undefined>, today: Day): RankRow[] {
  const rows = joined(c)
    .map((member) => {
      const p = progressOf(c, logs[member.id], today);
      return { member, total: p.total.verified, manual: p.total.manual, pct: pct(p.total.verified, p.target) };
    })
    .sort((a, b) => b.total - a.total || a.member.name.localeCompare(b.member.name));
  return rows.map((r) => ({ ...r, rank: r.total > 0 ? rows.findIndex((x) => x.total === r.total) + 1 : null }));
}
export const pct = (a: number, b: number) => (b > 0 ? Math.min(100, (a / b) * 100) : 0);
export type Bar = { day: Day; value: number; met: boolean; future: boolean };
/** The seven challenge days (or fewer) that hold today; `page` moves by a week inside the challenge. */
export function barsOf(c: FitnessChallenge, valueOn: (d: Day) => number, goal: number, today: Day, page = 0): { bars: Bar[]; hasPrev: boolean; hasNext: boolean } {
  const weeks = Math.ceil(c.days / 7);
  const now = Math.floor((dayNumber(c, today) - 1) / 7);
  const w = Math.min(weeks - 1, Math.max(0, now + page));
  const bars = daysOf(c).slice(w * 7, w * 7 + 7).map((day) => {
    const value = day > today ? 0 : valueOn(day);
    return { day, value, met: value >= goal, future: day > today };
  });
  return { bars, hasPrev: w > 0, hasNext: w < now };
}

/** Analytics over the last `n` days, today included: verified activity only. */
export function analyticsOf(log: Log | undefined, today: Day, n = 30) {
  const days = Array.from({ length: n }, (_, i) => addDays(today, -i)).map((day) => ({ day, v: at(log, day).verified })).filter((x) => x.v > 0);
  const total = days.reduce((s, x) => s + x.v, 0);
  const best = days.reduce<{ day: Day; v: number } | null>((b, x) => (!b || x.v > b.v ? x : b), null);
  return { total, activeDays: days.length, average: days.length ? total / days.length : 0, best };
}

// ── Checks ───────────────────────────────────────────────────────────────
export type FitnessDraft = { name?: string; activity: Activity; goal: number; days: number; start: Day; format: FitnessFormat; invite: { id: string; name: string; initials: string }[] };
export function draftProblems(d: FitnessDraft, meId: string, today: Day): Record<string, string> {
  const e: Record<string, string> = {};
  const s = ACTIVITIES[d.activity];
  if (!s) return { activity: 'Choose an activity.' };
  if (!(d.goal >= s.min && d.goal <= s.max)) e.goal = `Choose ${num(s.min)} to ${num(s.max)} ${s.unit}.`;
  if (!Number.isInteger(d.days) || d.days < 1 || d.days > MAX_DAYS) e.days = `Choose 1 to ${MAX_DAYS} days.`;
  if (d.start < today) e.start = 'The start date has passed.';
  else if (daysBetween(today, d.start) > 60) e.start = 'Start within the next 60 days.';
  const ids = d.invite.map((p) => p.id);
  if (ids.includes(meId)) e.invite = 'You are already in.';
  else if (new Set(ids).size !== ids.length) e.invite = 'Someone is on the list twice.';
  else if (d.format === 'solo' && ids.length) e.invite = 'A solo challenge is just you.';
  else if (d.format === 'couple' && ids.length !== 1) e.invite = 'Choose one partner.';
  else if (d.format === 'group' && ids.length < 2) e.invite = 'Choose at least two people.';
  else if (ids.length + 1 > MAX_GROUP) e.invite = `A group can have up to ${MAX_GROUP} people.`;
  return e;
}
