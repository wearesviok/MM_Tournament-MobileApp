import { useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '@/screens/squad/ChatScreen';

export default function Route() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  return <ChatScreen key={id} id={String(id)} title={title} />;
}
