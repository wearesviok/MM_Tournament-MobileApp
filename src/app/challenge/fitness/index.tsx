import { FitnessScreen } from '@/screens/challenges/FitnessScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Fitness challenge">
      <FitnessScreen />
    </Signed>
  );
}
