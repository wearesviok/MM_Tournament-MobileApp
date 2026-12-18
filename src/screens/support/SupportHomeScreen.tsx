import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import type { SupportRequestSummary, SupportTopic } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { fk, FlowHeader } from '@/screens/organise/flowKit';
import { useOrganiseSession } from '@/screens/organise/kit';
import { useOnNotification } from '@/services/notifyCenter';
import { organise } from '@/services/organise';
import { refreshSupportUnread } from '@/services/support';
import { SUPPORT_REPLY_TIME, SUPPORT_TOPICS, topicOf } from '@/support/config';
import { Faq } from './Faq';
import { NavRow, SupportStatusPill } from './parts';

/** /support (mm://support): pick a topic, or open one of your requests. */
export function SupportHomeScreen() {
  const dockSpace = useTabBarSpace();
  const { me } = useOrganiseSession();
  const [list, setList] = useState<SupportRequestSummary[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!me) return setList([]);
    try {
      setList(await organise.supportRequests());
      refreshSupportUnread();
    } catch {
      setList((l) => l ?? []);
    }
  }, [me]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useOnNotification(
    useCallback(
      (fresh) => {
        if (fresh.some((n) => n.link?.startsWith('/support'))) load();
      },
      [load],
    ),
  );
  const pull = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const start = (topic: SupportTopic) => {
    if (!me) router.push({ pathname: '/onboarding/phone', params: { returnTo: `/support/new?topic=${topic}` } });
    else router.push({ pathname: '/support/new', params: { topic } });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader title="Help & support" sub={SUPPORT_REPLY_TIME} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={fk.navy} />}
      >
        <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header">
          What do you need help with?
        </T>
        <View style={styles.card}>
          {SUPPORT_TOPICS.map((t, i) => (
            <NavRow key={t.id} icon={t.icon} title={t.title} line={t.line} onPress={() => start(t.id)} divider={i > 0} />
          ))}
        </View>

        <Faq />

        {list?.length ? (
          <>
            <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header" style={styles.section}>
              Your requests
            </T>
            <View style={styles.card}>
              {list.map((r, i) => (
                <NavRow
                  key={r.id}
                  title={r.title}
                  line={`${topicOf(r.topic).title} · ${r.number}`}
                  a11y={`${r.title}. ${topicOf(r.topic).title}, request ${r.number}. Status: ${r.status === 'sent' ? 'Sent' : r.status === 'replied' ? 'Replied' : 'Closed'}${r.unread ? `. ${r.unread} new ${r.unread === 1 ? 'reply' : 'replies'}` : ''}`}
                  divider={i > 0}
                  onPress={() => router.push({ pathname: '/support/[id]', params: { id: r.id } })}
                  trailing={
                    <View style={styles.trail}>
                      {r.unread ? <View style={styles.dot} /> : null}
                      <SupportStatusPill s={r.status} />
                    </View>
                  }
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
      <AppDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  body: { padding: 14, gap: 10 },
  section: { marginTop: 10 },
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, paddingHorizontal: 14 },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: fk.blue },
});
