import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppNotification } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, EmptyNote, ErrorNote, Loading, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useOrganiseSession } from './kit';

const when = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/** /notifications: tournament updates (registrations, fixtures, results, announcements, MM decisions). */
export function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { me, hydrated } = useOrganiseSession();
  const [list, setList] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meId = me?.id ?? null;
  const load = useCallback(() => {
    if (!meId) return;
    organise
      .myNotifications()
      .then(setList)
      .catch((e) => setError(errorText(e)));
  }, [meId]);
  useFocusEffect(load);

  const open = (n: AppNotification) => {
    if (!n.read) organise.markNotificationsRead([n.id]).catch(() => {});
    if (n.link) router.push(n.link as never);
  };
  const unread = list?.filter((n) => !n.read).length ?? 0;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title="Notifications"
        sub={unread ? `${unread} unread` : undefined}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        right={unread ? <Btn small kind="ghost" label="Mark all read" onPress={() => organise.markNotificationsRead().then(load)} /> : undefined}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        {!hydrated ? (
          <Loading />
        ) : !me ? (
          <EmptyNote title="Log in to see your notifications" action="Log in" onAction={() => router.push('/auth/sign-in')} />
        ) : error ? (
          <ErrorNote text={error} onRetry={load} />
        ) : !list ? (
          <Loading />
        ) : !list.length ? (
          <EmptyNote title="You’re all caught up" body="Registrations, fixtures, results and announcements show up here." />
        ) : (
          list.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => open(n)}
              accessibilityRole="button"
              accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}`}
              style={[styles.item, !n.read && styles.unread]}
            >
              <View style={[styles.dot, n.read && styles.dotRead]} />
              <View style={styles.flex}>
                <T size={14.5} w={n.read ? 600 : 800} color={sq.text}>
                  {n.title}
                </T>
                {n.body ? (
                  <T size={13} color={sq.muted} lh={18} numberOfLines={3}>
                    {n.body}
                  </T>
                ) : null}
                <T size={11.5} color={sq.muted}>
                  {when(n.at)}
                </T>
              </View>
              {n.link ? <Ionicons name="chevron-forward" size={18} color={sq.muted} /> : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 8 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, padding: 14 },
  unread: { borderColor: sq.navy },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: sq.red },
  dotRead: { backgroundColor: 'transparent' },
});
