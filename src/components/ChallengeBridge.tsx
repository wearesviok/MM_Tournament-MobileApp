import { useEffect } from 'react';
import { AppState } from 'react-native';
import { bindFitnessUser, syncHealth } from '@/services/fitnessChallenges';
import { bindOpenUser } from '@/services/openChallenges';
import { useSession } from '@/state/session';

/**
 * Mounted once in the root layout: gives the Open and Fitness challenge services the signed-in player (which also
 * adds their challenges to My challenges, History and Profile) and refreshes connected health data on return to the app.
 */
export function ChallengeBridge() {
  const { user, isGuest } = useSession();
  const who = isGuest ? null : user;
  useEffect(() => {
    bindOpenUser(who);
    bindFitnessUser(who).then(() => syncHealth());
  }, [who]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && void syncHealth());
    return () => sub.remove();
  }, []);
  return null;
}
