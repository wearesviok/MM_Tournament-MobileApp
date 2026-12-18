import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { NeuTabs } from '@/components/ui/NeuTabs';
import { PageBackground } from '@/components/ui/PageBackground';
import { PageTop } from '@/components/ui/PageTop';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { UserBadge } from '@/components/ui/UserBadge';
import { T } from '@/screens/onboarding/kit';
import type { ChatRow } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { ch, fontFamily, lv } from '@/theme';
import { TeamCrest } from '../challenges/TeamChallengeList';
import { openChat } from '../squad/actions';
import { EmptyNote, ErrorNote, Loading } from '../squad/kit';
import { SquadCrest } from '../squad/SquadCard';
import { chatTime, inGroup, lastLine, unreadIn } from './model';
import { useChats } from './useChats';

type Group = ChatRow['group'];

/** Messages: everything you wrote to players and teams anywhere in the app, in two groups. */
export function MessagesScreen() {
  const space = useTabBarSpace();
  const { requireAuth } = useLoginGate();
  const { rows, error, reload, isGuest } = useChats();
  const [group, setGroup] = useState<Group>('player');
  const [q, setQ] = useState('');
  const list = rows ? inGroup(rows, group, q) : [];
  const find = group === 'player' ? 'Search players' : 'Search teams';

  const top = (
    <View style={styles.top}>
      <NeuTabs<Group>
        value={group}
        onChange={(v) => {
          setGroup(v);
          setQ('');
        }}
        items={[
          { v: 'player', label: 'PLAYERS', icon: 'person', count: unreadIn(rows ?? [], 'player') },
          { v: 'team', label: 'TEAMS', icon: 'shield', count: unreadIn(rows ?? [], 'team') },
        ]}
      />
      <View style={styles.search}>
        <Ionicons name="search-outline" size={20} color={ch.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={find} placeholderTextColor={ch.muted} returnKeyType="search" autoCorrect={false} accessibilityLabel={find} style={styles.input} />
        {!!q && (
          <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search text">
            <Ionicons name="close-circle" size={18} color={ch.muted} />
          </Pressable>
        )}
      </View>
      {isGuest ? (
        <EmptyNote title="Your chats live here" body="Sign in to write to players and teams." action="Sign in" onAction={() => requireAuth('squad')} />
      ) : error ? (
        <ErrorNote text={error} onRetry={reload} />
      ) : !rows ? (
        <Loading />
      ) : list.length === 0 ? (
        q.trim() ? (
          <EmptyNote title="No chats match" body="Try another name." />
        ) : group === 'player' ? (
          <EmptyNote title="No messages with players yet" body="Open a player and tap the message button." action="Find players" onAction={() => router.push('/players?section=players')} />
        ) : (
          <EmptyNote title="No messages with teams yet" body="Open a team and tap Message." action="Find teams" onAction={() => router.push('/players?section=teams')} />
        )
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      <PageTop title="Messages" about="Chats with players and teams, in one place.">
        <View style={styles.bar}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <Ionicons name="arrow-back" size={22} color={ch.navy} />
          </Pressable>
        </View>
      </PageTop>
      <FlatList
        data={list}
        keyExtractor={(r) => r.conversationId}
        ListHeaderComponent={top}
        renderItem={({ item }) => <Row r={item} />}
        contentContainerStyle={{ paddingBottom: space + 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
      <AppDock />
    </View>
  );
}

function Row({ r }: { r: ChatRow }) {
  const fresh = r.unread > 0;
  const line = lastLine(r);
  return (
    <Pressable
      onPress={() => openChat(r.conversationId, r.title)}
      accessibilityRole="button"
      accessibilityLabel={`${r.title}. ${line}${fresh ? `. ${r.unread} unread` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {r.squad ? <SquadCrest name={r.squad.name} initials={r.squad.initials} color={r.squad.color} logo={r.squad.logo} size={46} /> : r.opponent ? <TeamCrest {...r.opponent} size={46} /> : r.user ? <UserBadge user={r.user} size={46} /> : null}
      <View style={styles.flex}>
        <T size={15.5} w={fresh ? 800 : 700} color={ch.text} numberOfLines={1}>
          {r.title}
        </T>
        <T size={13} w={fresh ? 700 : 500} color={fresh ? ch.text : ch.muted} numberOfLines={1}>
          {line}
        </T>
      </View>
      <View style={styles.end}>
        <T size={12} w={600} color={ch.muted}>
          {r.last ? chatTime(r.last.sentAt) : ''}
        </T>
        {fresh && (
          <View style={styles.count}>
            <T size={12} w={800} color={ch.lime} maxFontSizeMultiplier={1}>
              {r.unread}
            </T>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  flex: { flex: 1, minWidth: 0 },
  // As tall as the profile header, so the page's name sits where it does on the other pages.
  bar: { height: 64, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: ch.card, alignItems: 'center', justifyContent: 'center', boxShadow: ch.rowShadow },
  top: { paddingHorizontal: 20, gap: 14, marginBottom: 12 },
  search: { height: 52, borderRadius: 26, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 },
  input: { flex: 1, minWidth: 0, height: 50, fontFamily: fontFamily.body, fontSize: 15, color: ch.text },
  row: { marginHorizontal: 20, marginBottom: 10, minHeight: 72, borderRadius: 18, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, boxShadow: ch.rowShadow, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  pressed: { opacity: 0.75 },
  end: { alignItems: 'flex-end', alignSelf: 'stretch', gap: 4, paddingTop: 3 },
  count: { minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 5, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
});
