import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

export type ProfileLink = {
  key: 'myTournaments' | 'myChallenges' | 'challengeHistory';
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  href: '/profile/tournaments' | '/my-challenges' | '/challenge-history';
};

/**
 * Profile menu items (Profile page + Passport). Signed-in players only:
 * guests get none, so these never render for them.
 */
export function profileLinks(isGuest: boolean, t: (k: 'profile.myTournaments' | 'profile.myChallenges' | 'profile.challengeHistory') => string): ProfileLink[] {
  if (isGuest) return [];
  return [
    { key: 'myTournaments', label: t('profile.myTournaments'), icon: 'trophy-outline', href: '/profile/tournaments' },
    { key: 'myChallenges', label: t('profile.myChallenges'), icon: 'flash-outline', href: '/my-challenges' },
    { key: 'challengeHistory', label: t('profile.challengeHistory'), icon: 'time-outline', href: '/challenge-history' },
  ];
}
