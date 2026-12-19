import { useLocalSearchParams } from 'expo-router';
import { GroupDetailsScreen } from '@/screens/messages/GroupDetailsScreen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupDetailsScreen key={id} id={String(id)} />;
}
