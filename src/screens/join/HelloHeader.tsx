import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { data, useAsync, type Area } from '@/data';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors } from '@/theme';
import { AreaSheet } from './parts';

export const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];

/**
 * Tournaments module header on white (same structure as the Home header):
 * avatar → Profile · "Tournaments" + tagline + area picker · search ·
 * notifications (lime unread dot on the navy bell).
 */
export function TournamentHeader({ onSearch }: { onSearch: () => void }) {
  const { user, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const j = useJoin();
  const [areaOpen, setAreaOpen] = useState(false);
  const stats = useAsync(() => data.getHomeStats(j.area), [j.area]);
  const unread = !isGuest && stats.status === 'success' ? (stats.data.unreadNotifications ?? 0) : 0;
  const firstName = isGuest || !user ? 'Guest' : (user.name.trim().split(/\s+/)[0] ?? 'Guest');

  return (
    <View>
      <ProfileHeader
        name={firstName}
        isGuest={isGuest}
        area={j.area}
        place={j.placeLabel}
        unread={unread}
        title="Tournaments"
        tagline="Discover • Compete • Win"
        searchLabel="Search tournaments"
        dotColor={colors.lime}
        onLight
        onAvatar={() => (isGuest ? requireAuth('account', () => router.push('/profile')) : router.push('/profile'))}
        onLocation={() => setAreaOpen(true)}
        onSearch={onSearch}
        onNotifications={() => router.push('/notifications')}
      />
      <AreaSheet
        visible={areaOpen}
        areas={AREAS}
        value={j.area}
        usingGps={!!j.gps}
        onPick={(a) => {
          j.pickArea(a);
          setAreaOpen(false);
        }}
        onGps={() => {
          j.useMyLocation();
          setAreaOpen(false);
        }}
        onClose={() => setAreaOpen(false)}
      />
    </View>
  );
}
