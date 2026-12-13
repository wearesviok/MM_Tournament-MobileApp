import { useLocalSearchParams } from 'expo-router';
import { JoinLinkScreen } from '@/screens/squad/JoinLinkScreen';

export default function Route() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <JoinLinkScreen key={token} token={String(token)} />;
}
