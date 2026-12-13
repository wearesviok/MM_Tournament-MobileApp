import { useLocalSearchParams } from 'expo-router';
import { PlayerProfileScreen } from '@/screens/squad/PlayerProfileScreen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlayerProfileScreen key={id} id={String(id)} />;
}
