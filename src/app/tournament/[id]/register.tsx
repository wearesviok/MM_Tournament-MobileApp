import { GuardianGate } from '@/screens/account/GuardianGate';
import { RegisterScreen } from '@/screens/join/RegisterScreen';

/** Under-18 players need guardian consent before entering (My Account › Personal Information). */
export default function RegisterRoute() {
  return (
    <GuardianGate>
      <RegisterScreen />
    </GuardianGate>
  );
}
