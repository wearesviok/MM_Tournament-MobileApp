import { Redirect } from 'expo-router';

/** /challenge is the Challenge tab. */
export default function Route() {
  return <Redirect href="/(tabs)/challenges" />;
}
