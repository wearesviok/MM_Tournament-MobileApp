import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

export type ProfileLink = { key: 'myTournaments' | 'myChallenges'; label: string; icon: ComponentProps<typeof Ionicons>['name']; href: '/my-tournaments' | '/my-challenges' };

/**
 * Profile menu items (Profile page + Passport). Signed-in players only:
 * guests get none, so these never render for them.
 */
export function profileLinks(isGuest: boolean, t: (k: 'profile.myTournaments' | 'profile.myChallenges') => string): ProfileLink[] {
  if (isGuest) return [];
  return [
    { key: 'myTournaments', label: t('profile.myTournaments'), icon: 'trophy-outline', href: '/my-tournaments' },
    { key: 'myChallenges', label: t('profile.myChallenges'), icon: 'flash-outline', href: '/my-challenges' },
  ];
}
