import { useLocalSearchParams } from 'expo-router';
import { TournamentDetailScreen } from '@/screens/join/TournamentDetailScreen';
import { PublicTournamentScreen } from '@/screens/organise/PublicTournamentScreen';
import { TournamentHubScreen } from '@/screens/tournament/TournamentHubScreen';
import { tournamentById } from '@/data';
import { currentTournament, isOrganiserTournamentId } from '@/services/tournaments';

/**
 * Organiser tournaments have their own public page. Of the rest, one open for registration uses the Join detail
 * screen, and one already being played (or over) its fixtures, results and table.
 */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (isOrganiserTournamentId(id ?? '')) return <PublicTournamentScreen />;
  return !currentTournament(id ?? '') && tournamentById(id ?? '') ? <TournamentHubScreen /> : <TournamentDetailScreen />;
}
