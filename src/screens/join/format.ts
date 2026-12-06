import type { FeeUnit, JoinTournament } from '@/services/tournaments';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Local yyyy-mm-dd → Date at local midnight. */
export const parseDay = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y!, m! - 1, day!);
};
export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** "₹50,000" (Indian grouping). */
export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** "7:00 AM" from "07:00". */
export function time12(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const ap = h! >= 12 ? 'PM' : 'AM';
  return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
}

/** "Sat 5 Dec", or "Today, Fri 4 Dec" / "Tomorrow, Sat 5 Dec" when `relative`. */
export function dayLabel(d: string, relative = false) {
  const date = parseDay(d);
  const base = `${WD[date.getDay()]} ${date.getDate()} ${MO[date.getMonth()]}`;
  if (!relative) return base;
  const today = toDay(new Date());
  if (d === today) return `Today, ${base}`;
  if (d === toDay(addDays(new Date(), 1))) return `Tomorrow, ${base}`;
  return base;
}

/** "Sat 5 – Sun 6 Dec" (or one day). */
export function dateSpan(t: Pick<JoinTournament, 'startDate' | 'endDate'>) {
  if (!t.endDate || t.endDate === t.startDate) return dayLabel(t.startDate);
  const a = parseDay(t.startDate);
  const b = parseDay(t.endDate);
  const sameMonth = a.getMonth() === b.getMonth();
  return `${WD[a.getDay()]} ${a.getDate()}${sameMonth ? '' : ` ${MO[a.getMonth()]}`} – ${WD[b.getDay()]} ${b.getDate()} ${MO[b.getMonth()]}`;
}

export const feeUnitLabel = (u: FeeUnit) => (u === 'team' ? 'team' : u === 'pair' ? 'pair' : 'player');
export const km = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} km`;

/** "Report by" time: start − reportMinutesBefore. */
export function reportBy(t: Pick<JoinTournament, 'startTime' | 'reportMinutesBefore'>) {
  const [h, m] = t.startTime.split(':').map(Number);
  const total = h! * 60 + m! - t.reportMinutesBefore;
  return time12(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
}

/** Local Date for the tournament start. */
export function startAt(t: Pick<JoinTournament, 'startDate' | 'startTime'>) {
  const d = parseDay(t.startDate);
  const [h, m] = t.startTime.split(':').map(Number);
  d.setHours(h!, m!, 0, 0);
  return d;
}

/** "2d 14h" / "5h 20m" until an ISO time. */
export function closesIn(isoTime: string, now = Date.now()) {
  const ms = Math.max(0, new Date(isoTime).getTime() - now);
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** "6:30 PM today" / "9:05 AM, Tue 8 Dec" for a hold or offer deadline (ISO datetime); null when missing or invalid. */
export function holdDeadline(isoTime: string | null | undefined, now = Date.now()): string | null {
  if (!isoTime) return null;
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) return null;
  const t = time12(`${d.getHours()}:${d.getMinutes()}`);
  return toDay(d) === toDay(new Date(now)) ? `${t} today` : `${t}, ${dayLabel(toDay(d))}`;
}

// ── date presets ───────────────────────────────────────────────────────────
export type DatePreset = 'today' | 'tomorrow' | 'weekend' | 'next7' | 'month' | 'any';
export const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'next7', label: 'Next 7 days' },
  { id: 'month', label: 'This month' },
  { id: 'any', label: 'Any date' },
];

export function presetRange(p: DatePreset, now = new Date()): { from?: string; to?: string } {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (p) {
    case 'today':
      return { from: toDay(t), to: toDay(t) };
    case 'tomorrow':
      return { from: toDay(addDays(t, 1)), to: toDay(addDays(t, 1)) };
    case 'weekend': {
      const dow = t.getDay();
      const sat = dow === 0 ? addDays(t, -1) : addDays(t, 6 - dow);
      const start = dow === 6 || dow === 0 ? t : sat;
      return { from: toDay(start), to: toDay(addDays(sat, 1)) };
    }
    case 'next7':
      return { from: toDay(t), to: toDay(addDays(t, 6)) };
    case 'month':
      return { from: toDay(t), to: toDay(new Date(t.getFullYear(), t.getMonth() + 1, 0)) };
    default:
      return {};
  }
}

/** "5 – 6 Dec" style label for a preset's range. */
export function presetRangeLabel(p: DatePreset) {
  const { from, to } = presetRange(p);
  if (!from || !to) return 'Anytime';
  const a = parseDay(from);
  const b = parseDay(to);
  if (from === to) return `${a.getDate()} ${MO[a.getMonth()]}`;
  return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ` ${MO[a.getMonth()]}`} – ${b.getDate()} ${MO[b.getMonth()]}`;
}

export const presetPhrase = (p: DatePreset) =>
  ({ today: 'today', tomorrow: 'tomorrow', weekend: 'this weekend', next7: 'in the next 7 days', month: 'this month', any: 'any date' })[p];

export const RANGES = [2, 5, 10, 25] as const;
export type RangeKm = (typeof RANGES)[number];
export const nextRange = (r: number) => RANGES.find((x) => x > r);
