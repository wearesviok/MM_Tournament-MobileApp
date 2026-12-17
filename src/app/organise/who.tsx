import { router } from 'expo-router';
import { OrganiseStart } from '@/screens/organise/StartScreen';
import { canSeeAdminConsole } from '@/services/organise';

/** /organise/who: the start screen ("Organising as"), opened from "New tournament" once you have tournaments. */
export default function OrganiseWho() {
  return (
    <OrganiseStart onBack={() => (router.canGoBack() ? router.back() : router.replace('/organise'))} admin={canSeeAdminConsole() ? () => router.push('/mm-admin') : undefined} />
  );
}
