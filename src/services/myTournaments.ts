import { ymd } from '@/organise/rules';
import { mergeMyTournaments, playerStatus, type MyTournamentRow } from '@/organise/myTournaments';
import { organise } from '@/services/organise';
import { myCompleted, myUpcoming } from '@/services/tournaments';

/** Solo entries are stored as "You": show the dates instead of a name. */
const who = (team?: string, player?: string) => team ?? (player && player !== 'You' ? player : null);

/**
 * Profile › My tournaments. `GET /me/tournaments` returns tournaments the person organises and the organise-run ones
 * they play in. Registrations made through Explore still live in the tournaments service in this build, so they are
 * merged in here; a real `/me/tournaments` returns all of them.
 */
export async function loadMyTournaments(): Promise<MyTournamentRow[]> {
  const today = ymd(new Date());
  const [mine, upcoming, done] = await Promise.all([
    organise.myTournaments(),
    myUpcoming().catch(() => []),
    myCompleted(0, 50)
      .then((r) => r.items)
      .catch(() => []),
  ]);
  const booked: MyTournamentRow[] = upcoming
    .filter((r) => r.status !== 'cancelled')
    .map((r) => {
      const start = r.tournament.startDate;
      const end = r.tournament.endDate ?? start;
      return {
        id: r.tournamentId,
        name: r.tournament.name,
        role: 'player',
        teamName: who(r.teamName, r.playerName),
        sport: r.tournament.sport,
        startDate: start,
        endDate: end,
        status: playerStatus(r.status === 'confirmed', start, end, today),
      };
    });
  const played: MyTournamentRow[] = done.map((c) => ({
    id: c.tournament.id,
    name: c.tournament.name,
    role: 'player',
    teamName: who(c.teamName, c.playerName),
    sport: c.tournament.sport,
    startDate: c.tournament.endDate,
    endDate: c.tournament.endDate,
    status: 'completed',
  }));
  return mergeMyTournaments(mine, booked, played);
}
