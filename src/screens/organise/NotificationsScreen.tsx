import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { fill } from '@/account/format';
import { NOTIF_TABS, notifTab, type ActivityItem, type NotifTab } from '@/account/lists';
import { useT } from '@/i18n';
import type { AppNotification, NotificationTone } from '@/organise/types';
import { TabChips } from '@/screens/account/kit';
import { loadActivity } from '@/services/account';
import { T } from '@/screens/onboarding/kit';
import { Btn, EmptyNote, Loading, SubHeader } from '@/screens/squad/kit';
import { markRead, refreshNotifications, useNotificationCenter } from '@/services/notifyCenter';
import { useLoginGate } from '@/state/loginGate';
import { fk } from './flowKit';
import { useOrganiseSession } from './kit';

export const when = (iso: string, now = Date.now()) => {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins} min`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/** Round icon per tone (board TNotifs): green tick, amber clock, blue info, red alert, each on its tint. */
const TONE: Record<NotificationTone, { icon: keyof typeof Ionicons.glyphMap; fg: string; bg: string }> = {
  ok: { icon: 'checkmark', fg: fk.greenText, bg: fk.greenTint },
  wait: { icon: 'time-outline', fg: fk.amber, bg: fk.amberTint },
  info: { icon: 'information', fg: fk.blue, bg: '#E6EEFB' },
  bad: { icon: 'alert', fg: fk.red, bg: fk.redTint },
};

/** /notifications (board TNotifs): verification and tournament updates. Tap marks read and opens the linked screen. */
export function NotificationsScreen() {
  const dockSpace = useTabBarSpace();
  const { requireAuth } = useLoginGate();
  const { me, hydrated } = useOrganiseSession();
  const { list, unread } = useNotificationCenter();
  useFocusEffect(useCallback(() => void refreshNotifications(), []));
  const { dict } = useT();
  const N = dict.account.notif;
  const [tab, setTab] = useState<NotifTab>('all');
  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  const [activityFailed, setActivityFailed] = useState(false);
  const pickTab = (k: NotifTab) => {
    setTab(k);
    if (k !== 'activity' || !me) return;
    setActivityFailed(false);
    loadActivity()
      .then(setActivity)
      .catch(() => setActivityFailed(true));
  };
  const shown = list && tab !== 'all' && tab !== 'activity' ? list.filter((n) => notifTab(n.event) === tab) : list;

  const open = (n: AppNotification) => {
    if (!n.read) markRead([n.id]).catch(() => {});
    if (n.link) router.push(n.link as never);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title="Notifications"
        sub={unread ? `${unread} new` : undefined}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        right={
          me ? (
            <Pressable onPress={() => router.push('/profile/settings')} accessibilityRole="button" accessibilityLabel={N.settings} style={styles.gear}>
              <Ionicons name="settings-outline" size={21} color={fk.navy} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]}>
        {!hydrated ? (
          <Loading />
        ) : !me ? (
          <EmptyNote title="Sign in to see your notifications" action="Sign in" onAction={() => requireAuth('account')} />
        ) : (
          <TabChips<NotifTab> tabs={NOTIF_TABS.map((k) => ({ key: k, label: N.tabs[k] }))} value={tab} onChange={pickTab} gutter={18} />
        )}
        {!hydrated || !me ? null : tab === 'activity' ? (
          <ActivityList items={activity} failed={activityFailed} />
        ) : !shown ? (
          <Loading />
        ) : !shown.length ? (
          tab === 'all' ? (
            <EmptyNote title={N.emptyTitle} body={N.emptySub} action={N.settings} onAction={() => router.push('/profile/settings')} />
          ) : (
            <EmptyNote title={N.nothing} />
          )
        ) : (
          <>
            {[
              { title: N.new, items: shown.filter((n) => !n.read) },
              { title: N.earlier, items: shown.filter((n) => n.read) },
            ].map((g) =>
              g.items.length ? (
                <View key={g.title} style={styles.group}>
                  <View style={styles.groupHead}>
                    <T size={16} w={800} color={fk.navy} accessibilityRole="header">
                      {g.title}
                    </T>
                    {g.title === N.new ? <Btn small kind="ghost" label={N.markAll} onPress={() => markRead().catch(() => {})} /> : null}
                  </View>
                  {g.items.map((n) => (
                    <NotificationRow key={n.id} n={n} onOpen={open} />
                  ))}
                </View>
              ) : null,
            )}
          </>
        )}
      </ScrollView>
      <AppDock />
    </View>
  );
}

function NotificationRow({ n, onOpen }: { n: AppNotification; onOpen: (n: AppNotification) => void }) {
  const tone = TONE[n.tone ?? 'info'];
  return (
    <Pressable
      onPress={() => onOpen(n)}
      accessibilityRole="button"
      accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}. ${when(n.at)}`}
      style={({ pressed }) => [styles.item, !n.read && styles.unread, pressed && styles.pressed]}
    >
      <View style={[styles.icon, { backgroundColor: tone.bg }]}>
        <Ionicons name={tone.icon} size={18} color={tone.fg} />
      </View>
      <View style={styles.flex}>
        <View style={styles.top}>
          <T size={15} w={800} color={fk.navy} style={styles.flex} numberOfLines={2}>
            {n.title}
          </T>
          <T size={12} w={600} color={fk.label}>
            {when(n.at)}
          </T>
          {!n.read ? <View style={styles.dot} /> : null}
        </View>
        {n.body ? (
          <T size={13} w={500} color={fk.meta} lh={18} numberOfLines={3}>
            {n.body}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

const ACTIVITY_ICON: Record<ActivityItem['kind'], keyof typeof Ionicons.glyphMap> = {
  entered: 'trophy-outline',
  challenged: 'flash-outline',
  paid: 'card-outline',
  withdrew: 'exit-outline',
};

/** Activity: what the player did (entries, challenges, payments, withdrawals). */
function ActivityList({ items, failed }: { items: ActivityItem[] | null; failed: boolean }) {
  const { dict } = useT();
  const N = dict.account.notif;
  if (failed) return <EmptyNote title={dict.account.pageError} />;
  if (!items) return <Loading />;
  if (!items.length) return <EmptyNote title={N.noActivity} body={N.noActivitySub} />;
  return (
    <>
      <T size={13} w={600} color={fk.label}>
        {N.activityTitle}
      </T>
      {items.map((a) => {
        const text = a.kind === 'paid' ? fill(N.paid, { amount: a.amount, name: a.name }) : fill(N[a.kind], { name: a.name });
        return (
          <View key={a.id} style={styles.item} accessible accessibilityLabel={`${text}. ${when(a.at)}`}>
            <View style={[styles.icon, { backgroundColor: '#E8EDFB' }]}>
              <Ionicons name={ACTIVITY_ICON[a.kind]} size={18} color={fk.navy} />
            </View>
            <View style={styles.flex}>
              <View style={styles.top}>
                <T size={15} w={700} color={fk.navy} style={styles.flex}>
                  {text}
                </T>
                <T size={12} w={600} color={fk.label}>
                  {when(a.at)}
                </T>
              </View>
            </View>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  body: { padding: 18, gap: 8 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent', padding: 14 },
  unread: { backgroundColor: fk.white, borderColor: fk.line },
  pressed: { opacity: 0.85 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 8, marginBottom: 8 },
  groupHead: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: fk.blue },
});
