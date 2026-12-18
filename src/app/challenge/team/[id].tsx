import { useLocalSearchParams } from 'expo-router';
import { TeamDetailScreen } from '@/screens/challenges/TeamDetailScreen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TeamDetailScreen key={id} id={String(id)} />;
}
