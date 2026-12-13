import { useLocalSearchParams } from 'expo-router';
import { CreateSquadScreen } from '@/screens/squad/CreateSquadScreen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CreateSquadScreen key={id} editId={String(id)} />;
}
