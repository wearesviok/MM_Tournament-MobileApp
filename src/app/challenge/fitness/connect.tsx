import { FitnessConnectScreen } from '@/screens/challenges/FitnessConnectScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Connect fitness data">
      <FitnessConnectScreen />
    </Signed>
  );
}
