import { WelcomeBackStep } from '@/screens/onboarding/WelcomeBackStep';
import { WelcomeStep } from '@/screens/onboarding/WelcomeStep';
import { useSession } from '@/state/session';

/** A login saved on this phone gets "Welcome back"; everyone else gets Welcome. */
export default function Route() {
  const { saved } = useSession();
  return saved ? <WelcomeBackStep saved={saved} /> : <WelcomeStep />;
}
