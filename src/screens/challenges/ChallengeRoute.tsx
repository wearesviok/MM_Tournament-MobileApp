import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { bindFitnessUser, getFitness } from '@/services/fitnessChallenges';
import { bindOpenUser, getOpenChallenge } from '@/services/openChallenges';
import { challengeById, type TeamChallengeRow } from '@/services/teamChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { ChallengeDetailsScreen } from './ChallengeDetailsScreen';
import { PlayerStatusScreen } from './PlayerStatusScreen';

type Found = { to: 'open' | 'fitness' } | { to: 'player'; row: TeamChallengeRow } | { to: 'details' };
/** /challenge/[id] for every type: open and fitness challenges have their own page; a player challenge shows its status until the match is on. */
export function ChallengeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, isGuest } = useSession();
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const who = isGuest ? null : user;
      bindOpenUser(who);
      await bindFitnessUser(who);
      const next: Found = (await getOpenChallenge(String(id), who?.id))
        ? { to: 'open' }
        : getFitness().challenges.some((c) => c.id === id)
          ? { to: 'fitness' }
          : await challengeById(String(id)).then((row) => (row?.category === 'player' && (row.status === 'pending' || row.needsConfirm) && row.status !== 'expired' ? { to: 'player', row } : { to: 'details' }));
      if (alive) setFound(next);
    })();
    return () => {
      alive = false;
    };
  }, [id, user, isGuest]);
  if (!found) return <View style={{ flex: 1, backgroundColor: ch.page }} />;
  if (found.to === 'open') return <Redirect href={{ pathname: '/challenge/open/[id]', params: { id: String(id) } }} />;
  if (found.to === 'fitness') return <Redirect href={{ pathname: '/challenge/fitness/[id]', params: { id: String(id) } }} />;
  if (found.to === 'player' && (found.row.status === 'pending' || found.row.needsConfirm)) return <PlayerStatusScreen row={found.row} onRow={(row) => setFound({ to: 'player', row })} />;
  return <ChallengeDetailsScreen />;
}
