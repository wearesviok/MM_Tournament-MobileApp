import { FitnessCreateScreen } from '@/screens/challenges/FitnessCreateScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Fitness challenge">
      <FitnessCreateScreen />
    </Signed>
  );
}
