import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { TournamentDetailScreen } from '@/screens/join/TournamentDetailScreen';
import { PublicTournamentScreen } from '@/screens/organise/PublicTournamentScreen';
import { TournamentHubScreen } from '@/screens/tournament/TournamentHubScreen';
import { tournamentById } from '@/data';
import { isOurTournament, whoseTournament } from '@/services/tournaments';
import { jt } from '@/theme';

/**
 * Organiser tournaments have their own public page; the tournament server's use the Join detail screen. Other ids: one
 * already being played (or over) shows its fixtures, results and table.
 */
export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const server = id.startsWith('trn_');
  const [found, setFound] = useState<{ id: string; whose: 'ours' | 'organiser' } | null>(null);
  useEffect(() => {
    if (!server || isOurTournament(id)) return;
    let alive = true;
    whoseTournament(id).then(
      (whose) => alive && setFound({ id, whose }),
      () => alive && setFound({ id, whose: 'ours' }), // offline: its page says it isn't available
    );
    return () => {
      alive = false;
    };
  }, [id, server]);

  if (server) {
    const whose = isOurTournament(id) ? 'ours' : found?.id === id ? found.whose : null;
    if (whose === 'ours') return <TournamentDetailScreen />;
    if (whose === 'organiser') return <PublicTournamentScreen />;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={jt.blue} />
      </View>
    );
  }
  return tournamentById(id) ? <TournamentHubScreen /> : <TournamentDetailScreen />;
}
