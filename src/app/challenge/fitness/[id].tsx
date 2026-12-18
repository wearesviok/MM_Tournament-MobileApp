import { FitnessDetailScreen } from '@/screens/challenges/FitnessDetailScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Fitness challenge">
      <FitnessDetailScreen />
    </Signed>
  );
}
