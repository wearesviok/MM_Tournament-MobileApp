import { Redirect } from 'expo-router';

/** Old or unknown links under /profile go to My Account. */
export default function UnknownProfilePage() {
  return <Redirect href="/profile" />;
}
