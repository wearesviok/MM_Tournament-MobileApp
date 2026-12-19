import { catalogById } from '@/data/sportsCatalog';
import type { FeeUnit, JoinTournament, QuickFilters } from '@/services/tournaments';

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
/** "1 player", "8–11 players". */
export const teamSize = (min: number, max: number) => (min === max ? `${min} player${min === 1 ? '' : 's'}` : `${min}–${max} players`);
/** "1.2 km", "14 km"; under 100 m reads "<0.1 km", never "0.0 km". */
export const km = (n: number) => `${n < 0.1 ? '<0.1' : n < 10 ? n.toFixed(1) : Math.round(n)} km`;

/** " · 3.2 km" after a venue, or nothing when the organiser didn't put it on the map. */
export const away = (t: { distanceKm: number; venue: { approx?: boolean } }) => (t.venue.approx ? '' : ` · ${km(t.distanceKm)}`);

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

/** Entry fee choices in the filters. */
export const FEES: { label: string; v?: number }[] = [{ label: 'Any' }, { label: 'Up to ₹500', v: 500 }, { label: 'Up to ₹1,000', v: 1000 }, { label: 'Up to ₹2,500', v: 2500 }];

/** What is filtered now, one entry per choice, each with how to take it off. */
export function activeFilters(sport: string | undefined, f: QuickFilters): { label: string; off: 'sport' | keyof QuickFilters }[] {
  return [
    ...(sport ? [{ label: catalogById(sport)?.name ?? sport, off: 'sport' as const }] : []),
    ...(f.maxFee ? [{ label: FEES.find((x) => x.v === f.maxFee)?.label ?? `Up to ${inr(f.maxFee)}`, off: 'maxFee' as const }] : []),
    ...(f.level ? [{ label: f.level, off: 'level' as const }] : []),
    ...(f.entry ? [{ label: f.entry === 'solo' ? 'Solo entry' : 'Team entry', off: 'entry' as const }] : []),
    ...(f.prize20k ? [{ label: 'Prize ₹20k+', off: 'prize20k' as const }] : []),
  ];
}
