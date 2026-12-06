import {
  haversineKm,
  type JoinTournament,
  type JoinTournamentItem,
  type LatLng,
  type ListParams,
  type Registration,
  type RegStatus,
  type UpcomingEntry,
} from '@/services/tournaments.model';

/** A registration as the tournament backend sends it: status may use underscores or unknown values. */
export type ApiRegistration = Omit<Registration, 'status'> & { status: string };
/** A tournament as the backend sends it: optional lists may be missing, distance may be absent. */
export type ApiTournament = Omit<JoinTournament, 'rules' | 'registeredPreview' | 'prizeSplit'> &
  Partial<Pick<JoinTournament, 'rules' | 'registeredPreview' | 'prizeSplit'>> & { distanceKm?: number };
export type ApiUpcoming = ApiRegistration & { tournament: ApiTournament; partnerInvite?: boolean };

type Query = Record<string, string | number | boolean | undefined>;

/** Flattens ListParams into GET /tournaments query keys. False booleans and an empty `q` are left out. */
export function listQuery(p: ListParams): Query {
  const f = p.filters ?? {};
  const flag = (b: boolean | undefined) => (b ? true : undefined);
  const q = p.q?.trim();
  const out: Query = {
    lat: p.lat,
    lng: p.lng,
    rangeKm: p.rangeKm,
    dateFrom: p.dateFrom,
    dateTo: p.dateTo,
    sport: p.sport,
    q: q ? q : undefined,
    solo: flag(f.solo),
    beginner: flag(f.beginner),
    prize20k: flag(f.prize20k),
    maxFee: f.maxFee,
    level: f.level,
    entry: f.entry,
    sort: p.sort,
    page: p.page,
    pageSize: p.pageSize,
  };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

export function tournamentItemFromApi(t: ApiTournament, from?: LatLng): JoinTournamentItem {
  const hasCoords = Number.isFinite(t.venue?.lat) && Number.isFinite(t.venue?.lng);
  const distanceKm = typeof t.distanceKm === 'number' ? t.distanceKm : from && hasCoords ? haversineKm(from, t.venue) : 0;
  return {
    ...t,
    rules: t.rules ?? [],
    registeredPreview: t.registeredPreview ?? [],
    prizeSplit: t.prizeSplit ?? [0, 0, 0],
    distanceKm,
  };
}

const PASS: readonly RegStatus[] = ['payment-pending', 'confirmed', 'squad-short', 'partner-pending', 'waitlisted', 'cancelled'];

/** Backend status → app status. `rejected` shows as cancelled; unknowns are not shown (null). */
export function normaliseRegStatus(s: string): RegStatus | null {
  const v = s.trim().toLowerCase().replace(/_/g, '-');
  if (v === 'rejected') return 'cancelled';
  return (PASS as readonly string[]).includes(v) ? (v as RegStatus) : null;
}

export function registrationFromApi(r: ApiRegistration): Registration | null {
  const status = normaliseRegStatus(r.status);
  return status ? { ...r, status } : null;
}

/** GET /me/registrations?status=upcoming → soonest first; unknown statuses dropped. Unpaid holds stay (Pay now). */
export function upcomingFromApi(list: ApiUpcoming[], from?: LatLng): UpcomingEntry[] {
  const out: UpcomingEntry[] = [];
  for (const row of list) {
    const { tournament, partnerInvite, ...reg } = row;
    const r = registrationFromApi(reg);
    if (!r) continue;
    out.push({ ...r, tournament: tournamentItemFromApi(tournament, from), partnerInvite: partnerInvite ?? false });
  }
  const key = (e: UpcomingEntry) => `${e.tournament.startDate}${e.tournament.startTime}`;
  return out.sort((a, b) => key(a).localeCompare(key(b)));
}
