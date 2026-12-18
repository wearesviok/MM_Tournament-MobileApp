import { OpenDetailScreen } from '@/screens/challenges/OpenDetailScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Open challenge">
      <OpenDetailScreen />
    </Signed>
  );
}
