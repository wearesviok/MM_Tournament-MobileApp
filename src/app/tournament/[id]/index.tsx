import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { TournamentDetailScreen } from '@/screens/join/TournamentDetailScreen';
import { PublicTournamentScreen } from '@/screens/organise/PublicTournamentScreen';
import { TournamentHubScreen } from '@/screens/tournament/TournamentHubScreen';
import { tournamentById } from '@/data';
import { pageFor } from '@/services/tournaments';
import { jt } from '@/theme';

/**
 * Organiser tournaments have their own public page; the tournament server's use the Join detail screen until they are
 * being played (or over), then fixtures, results and table. So do other ids that a match card mentioned.
 */
export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const server = id.startsWith('trn_');
  const [found, setFound] = useState<{ id: string; page: Awaited<ReturnType<typeof pageFor>> } | null>(null);
  useEffect(() => {
    if (!server) return;
    let alive = true;
    pageFor(id).then(
      (page) => alive && setFound({ id, page }),
      () => alive && setFound({ id, page: 'join' }), // offline: its page says it isn't available
    );
    return () => {
      alive = false;
    };
  }, [id, server]);

  if (server) {
    const page = found?.id === id ? found.page : null;
    if (page === 'hub') return <TournamentHubScreen />;
    if (page === 'join') return <TournamentDetailScreen />;
    if (page === 'organiser') return <PublicTournamentScreen />;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={jt.blue} />
      </View>
    );
  }
  return tournamentById(id) ? <TournamentHubScreen /> : <TournamentDetailScreen />;
}
