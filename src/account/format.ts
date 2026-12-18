import type { Dictionary } from '@/i18n/en';
import { daysUntil } from './lists';
import type { Verification } from './model';
import { verificationProgress } from './model';
import { dayKey, parseDay, type DayKey, type ScheduledMatch } from './report';

/** Date and label wording for My Account. Every word comes from the dictionary. */
type A = Dictionary['account'];
type Fill = (s: string, vars: Record<string, string | number>) => string;
export const fill: Fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));

/** "17 Dec", with the year when it is not this year: "16 Jan 2027". */
export function shortDate(a: A, k: DayKey, today: DayKey) {
  const d = parseDay(k);
  const sameYear = d.getFullYear() === parseDay(today).getFullYear();
  return `${d.getDate()} ${a.monthsShort[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`;
}
/** "December 2026". */
export const monthTitle = (a: A, year: number, month: number) => `${a.months[month]} ${year}`;
/** "Thursday 17 December" (+ ", match"). */
export function dayLabel(a: A, k: DayKey, hasMatch: boolean) {
  const d = parseDay(k);
  const s = `${a.weekdaysLong[d.getDay()]} ${d.getDate()} ${a.months[d.getMonth()]}`;
  return hasMatch ? fill(a.dayMatch, { day: s }) : s;
}
/** "6:30 pm". */
export function clock(time: string) {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
/** When an offline copy was saved: "today, 6:30 pm" or "17 Dec, 6:30 pm". */
export function savedWhen(a: A, at: number, now = new Date()) {
  const d = new Date(at);
  const time = clock(`${d.getHours()}:${d.getMinutes()}`);
  const day = dayKey(d);
  const today = dayKey(now);
  return `${day === today ? a.report.today.toLowerCase() : shortDate(a, day, today)}, ${time}`;
}
/** "Sat 19 Dec, 6:30 pm" (no time when it is not set yet). */
export function whenText(a: A, m: Pick<ScheduledMatch, 'date' | 'time'>) {
  const d = parseDay(m.date);
  const day = `${a.weekdaysAbbr[d.getDay()]} ${d.getDate()} ${a.monthsShort[d.getMonth()]}`;
  return m.time ? `${day}, ${clock(m.time)}` : day;
}

/** "Starts in 8 days", or "On now" once it has begun. */
export function startsText(a: A, k: DayKey, today: DayKey) {
  const n = daysUntil(k, today);
  return n < 0 ? a.starts.now : n === 0 ? a.starts.today : n === 1 ? a.starts.tomorrow : fill(a.starts.inDays, { n });
}

/** "1 coming up · 2 need you · 5 played": only what there is. */
export function pageSummary(a: A, n: { coming: number; action: number; waiting: number; played: number }) {
  const S = a.summary;
  return [
    n.coming && fill(S.coming, { n: n.coming }),
    n.action && fill(n.action === 1 ? S.action : S.actionMany, { n: n.action }),
    n.waiting && fill(S.waiting, { n: n.waiting }),
    n.played && fill(S.played, { n: n.played }),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "Almost verified: 3 of 4 done" + "Only your email is left". */
export function verifyText(a: A, v: Verification) {
  const p = verificationProgress(v);
  const title = fill(p.done >= p.total - 1 ? a.verify.almost : a.verify.get, { done: p.done, total: p.total });
  const names = p.left.map((k) => a.verify.item[k]);
  let left = '';
  if (names.length === 1) left = fill(a.verify.onlyLeft, { item: names[0]! });
  else if (names.length > 1) {
    const list = `${names.slice(0, -1).join(', ')} ${a.verify.and} ${names.at(-1)}`;
    left = fill(a.verify.manyLeft, { items: list.charAt(0).toUpperCase() + list.slice(1) });
  }
  return { ...p, title, left };
}

/** Sport id → its name ("table-tennis" → "Table tennis" when the dictionary has no entry). */
export function sportName(sports: Record<string, string>, id: string) {
  return sports[id] ?? sports[id.replace(/-/g, '')] ?? id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');
}
