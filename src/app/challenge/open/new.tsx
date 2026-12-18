import { OpenCreateScreen } from '@/screens/challenges/OpenCreateScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="New open challenge">
      <OpenCreateScreen />
    </Signed>
  );
}
