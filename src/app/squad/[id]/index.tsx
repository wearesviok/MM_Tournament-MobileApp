import { useLocalSearchParams } from 'expo-router';
import { SquadDetailScreen } from '@/screens/squad/SquadDetailScreen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SquadDetailScreen key={id} id={String(id)} />;
}
