import { useLocalSearchParams } from 'expo-router';
import { TournamentDetailScreen } from '@/screens/join/TournamentDetailScreen';
import { PublicTournamentScreen } from '@/screens/organise/PublicTournamentScreen';
import { isOrganiserTournamentId } from '@/services/tournaments';

/** Organiser tournaments have their own public page; the rest use the Join detail screen. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return isOrganiserTournamentId(id ?? '') ? <PublicTournamentScreen /> : <TournamentDetailScreen />;
}
