import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MyTournamentRow } from '@/organise/myTournaments';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';
import { loadMyTournaments } from '@/services/myTournaments';
import { useOnNotification } from '@/services/notifyCenter';
import { mt, RowsCard } from './parts';

/**
 * Profile › My tournaments: up to three rows, most relevant first, and "See all". Refreshes when Profile comes into
 * focus and after any notification (tournament updates arrive as notifications).
 */
export function ProfileMyTournaments() {
  const [rows, setRows] = useState<MyTournamentRow[] | null>(null);
  const load = useCallback(() => {
    loadMyTournaments()
      .then(setRows)
      .catch(() => setRows((r) => r ?? []));
  }, []);
  useFocusEffect(load);
  useOnNotification(useCallback(() => load(), [load]));

  return (
    <View style={st.section}>
      <View style={st.head}>
        <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header">
          My tournaments
        </T>
        {rows?.length ? (
          <Pressable onPress={() => router.push('/profile/tournaments')} accessibilityRole="link" hitSlop={10}>
            <T size={14} w={800} color={fk.blue}>
              See all
            </T>
          </Pressable>
        ) : null}
      </View>
      {rows === null ? (
        <View style={[st.card, st.placeholder]} />
      ) : rows.length ? (
        <RowsCard rows={rows.slice(0, 3)} />
      ) : (
        <View style={[st.card, st.empty]}>
          <T size={15} w={800} color={fk.navy}>
            No tournaments yet
          </T>
          <View style={st.links}>
            <Pressable onPress={() => router.push('/(tabs)/tournaments')} accessibilityRole="link" hitSlop={8}>
              <T size={14} w={800} color={fk.blue}>
                Find one
              </T>
            </Pressable>
            <Pressable onPress={() => router.push('/organise')} accessibilityRole="link" hitSlop={8}>
              <T size={14} w={800} color={fk.blue}>
                Organise
              </T>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  section: { gap: 10, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: mt.border, borderRadius: 18, paddingHorizontal: 14 },
  placeholder: { height: 64 },
  empty: { paddingVertical: 16, gap: 8 },
  links: { flexDirection: 'row', gap: 20 },
});
