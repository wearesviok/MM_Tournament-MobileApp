import { ChallengesScreen } from '@/screens/challenges/ChallengesScreen';
import { PlaceholderScreen } from '@/screens/PlaceholderScreen';
import { useSession } from '@/state/session';

/** Signed in: search, recent + rematch, explore teams. Guests keep the existing page. */
export default function Route() {
  const { isGuest } = useSession();
  return isGuest ? <PlaceholderScreen title="Team challenges" back /> : <ChallengesScreen />;
}
