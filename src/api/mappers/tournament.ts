import { refCache } from '@/data/refCache';
import type { Area, Sport, Tournament, TournamentFormat, TournamentStatus } from '@/data/types';

/** The fields of the server's tournament that the hub and Home cards use. */
export type ApiTournamentCard = {
  id: string;
  name: string;
  sport: string;
  organiser: { name: string };
  startDate: string;
  endDate: string;
  venue: { name: string; area: string };
  format: string;
  entryMode: 'team' | 'solo' | 'both';
  fee: number;
  feeUnit: Tournament['feeUnit'];
  slotsTotal: number;
  slotsFilled: number;
  prizeSplit: number[];
  rules: string[];
  registrationClosesAt: string;
  phase: 'registration_open' | 'registration_closed' | 'live' | 'completed' | 'cancelled';
};

const STATUS: Record<ApiTournamentCard['phase'], TournamentStatus> = {
  registration_open: 'registration-open',
  registration_closed: 'registration-closed',
  live: 'ongoing',
  completed: 'completed',
  cancelled: 'registration-closed',
};
const PLACES = ['Winner', 'Runner-up', '3rd'];

const formatOf = (label: string): TournamentFormat =>
  /group|league.*knock/i.test(label) ? 'league-knockout' : /round.?robin/i.test(label) ? 'round-robin' : /league/i.test(label) ? 'league' : 'knockout';

export function tournamentFromApi(t: ApiTournamentCard): Tournament {
  const groundId = `venue:${t.venue.name}`;
  const area = t.venue.area as Area;
  refCache.grounds.set(groundId, { id: groundId, name: t.venue.name, area, landmark: t.venue.area });
  return {
    id: t.id,
    name: t.name,
    sport: t.sport as Sport,
    format: formatOf(t.format),
    startDate: t.startDate,
    endDate: t.endDate,
    registrationCloses: t.registrationClosesAt,
    groundId,
    venueName: t.venue.name,
    area,
    entryFee: t.fee,
    feeUnit: t.feeUnit,
    slotsTotal: t.slotsTotal,
    slotsFilled: t.slotsFilled,
    ageGroup: 'Open', // the server's tournament has no single age group
    participation: t.feeUnit === 'pair' ? 'doubles' : t.entryMode === 'team' ? 'team' : 'solo',
    isMeraMaidaanRun: false,
    organiser: t.organiser.name,
    prizes: t.prizeSplit.flatMap((p, i) => (p > 0 ? [`${PLACES[i]}: ₹${p.toLocaleString('en-IN')}`] : [])),
    rules: t.rules,
    status: STATUS[t.phase],
    teamIds: [],
  };
}
