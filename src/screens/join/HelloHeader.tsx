import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { data, useAsync, type Area } from '@/data';
import { T } from '@/screens/onboarding/kit';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { jt } from '@/theme';
import { AreaSheet } from './parts';

export const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];

/** Avatar: double ring (3 pt blue gap + 3 pt lime); initials when signed in. */
function Avatar({ initials }: { initials?: string }) {
  return (
    <View style={styles.avatarRing}>
      <View style={[styles.avatar, initials ? styles.avatarUser : null]}>
        {initials ? (
          <T size={20} w={900} color={jt.deep} maxFontSizeMultiplier={1}>
            {initials}
          </T>
        ) : (
          <Ionicons name="person" size={28} color={jt.blue} />
        )}
      </View>
    </View>
  );
}

/**
 * "Hello {name}" profile header on blue (Tournaments, Challenges): avatar →
 * Profile, area picker, search and notifications.
 */
export function HelloHeader({ onSearch, searchLabel = 'Search' }: { onSearch: () => void; searchLabel?: string }) {
  const { user, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const j = useJoin();
  const [areaOpen, setAreaOpen] = useState(false);
  const stats = useAsync(() => data.getHomeStats(j.area), [j.area]);
  const unread = !isGuest && stats.status === 'success' ? (stats.data.unreadNotifications ?? 0) : 0;
  const firstName = isGuest || !user ? 'Guest' : (user.name.trim().split(/\s+/)[0] ?? 'Guest');
  const initials =
    !isGuest && user
      ? user.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]!.toUpperCase())
          .join('')
      : undefined;

  return (
    <View style={styles.hello}>
      <Pressable
        onPress={() => (isGuest ? requireAuth('account', () => router.push('/profile')) : router.push('/profile'))}
        accessibilityRole="button"
        accessibilityLabel={isGuest ? 'Sign in' : 'Your profile'}
      >
        <Avatar initials={initials} />
      </Pressable>
      <View style={styles.flex}>
        <T size={22} w={900} color={jt.white} numberOfLines={1}>
          <T size={22} w={900} color={jt.lime}>
            Hello
          </T>{' '}
          {firstName}
        </T>
        <Pressable onPress={() => setAreaOpen(true)} accessibilityRole="button" accessibilityLabel={`Location: ${j.placeLabel}. Change`} hitSlop={8} style={styles.place}>
          <Ionicons name="location" size={16} color={jt.white} />
          <T size={14} w={600} color={jt.white90} numberOfLines={1} style={styles.shrink}>
            {j.placeLabel}
          </T>
          <Ionicons name="chevron-down" size={18} color={jt.lime} />
        </Pressable>
      </View>
      <Pressable onPress={onSearch} accessibilityRole="button" accessibilityLabel={searchLabel} style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}>
        <Ionicons name="search" size={22} color={jt.white} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}
      >
        <Ionicons name="notifications-outline" size={22} color={jt.white} />
        {unread > 0 && <View style={styles.dot} />}
      </Pressable>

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

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRing: { width: 74, height: 74, borderRadius: 37, borderWidth: 3, borderColor: jt.lime, padding: 3, backgroundColor: jt.blue },
  avatar: { flex: 1, borderRadius: 31, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center' },
  avatarUser: { backgroundColor: jt.lime },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, minHeight: 24 },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: jt.white14, alignItems: 'center', justifyContent: 'center' },
  roundPressed: { backgroundColor: jt.white24 },
  dot: { position: 'absolute', top: 13, right: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: jt.lime },
});
