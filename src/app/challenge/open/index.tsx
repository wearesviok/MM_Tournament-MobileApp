import { OpenScreen } from '@/screens/challenges/OpenScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Open challenge">
      <OpenScreen />
    </Signed>
  );
}
