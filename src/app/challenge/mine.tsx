import { ManageScreen } from '@/screens/challenges/ManageScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="My challenges">
      <ManageScreen />
    </Signed>
  );
}
