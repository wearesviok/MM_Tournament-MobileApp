import { PlayersScreen } from '@/screens/challenges/PlayersScreen';
import { Signed } from '@/screens/challenges/Signed';

export default function Route() {
  return (
    <Signed title="Player challenge">
      <PlayersScreen />
    </Signed>
  );
}
