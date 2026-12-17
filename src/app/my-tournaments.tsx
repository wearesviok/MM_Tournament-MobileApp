import { Redirect, useLocalSearchParams } from 'expo-router';

/** Old links (and meramaidaan://my-tournaments) open Profile › My tournaments; registrations show under Playing. */
export default function MyTournamentsRedirect() {
  const { sub } = useLocalSearchParams<{ sub?: string }>();
  return <Redirect href={{ pathname: '/profile/tournaments', params: sub ? { filter: 'playing' } : {} }} />;
}
