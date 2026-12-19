import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { UserBadge } from '@/components/ui/UserBadge';
import { TabChips } from '@/screens/account/kit';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';
import type { ChatRow } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { ch, fontFamily } from '@/theme';
import { TeamCrest } from '../challenges/TeamChallengeList';
import { openChat } from '../squad/actions';
import { EmptyNote, ErrorNote, Loading, SubHeader } from '../squad/kit';
import { SquadCrest } from '../squad/SquadCard';
import { GroupFace } from './GroupFace';
import { chatTime, inGroup, lastLine, unreadIn, type ChatTab } from './model';
import { useChats } from './useChats';

const TABS: { key: ChatTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'player', label: 'Players' },
  { key: 'team', label: 'Teams' },
  { key: 'group', label: 'Groups' },
];
const FIND: Record<ChatTab, string> = { all: 'Search all chats', player: 'Search players', team: 'Search teams', group: 'Search groups' };
const GUTTER = 18;

/** Messages, laid out like Notifications: everything you wrote to players, teams and groups anywhere in the app. Header, buttons, search, chats. */
export function MessagesScreen() {
  const space = useTabBarSpace();
  const { requireAuth } = useLoginGate();
  const { rows, error, reload, isGuest } = useChats();
  const [group, setGroup] = useState<ChatTab>('all');
  const [q, setQ] = useState('');
  const list = rows ? inGroup(rows, group, q) : [];
  const unread = unreadIn(rows ?? [], 'all');
  const find = FIND[group];

  const top = (
    <View style={styles.top}>
      <TabChips<ChatTab>
        tabs={TABS.map((x) => ({ ...x, count: unreadIn(rows ?? [], x.key) || undefined }))}
        value={group}
        onChange={(v) => {
          setGroup(v);
          setQ('');
        }}
        gutter={GUTTER}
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
      {group === 'group' && !isGuest && (
        <Pressable onPress={() => router.push('/squad/chat/new')} accessibilityRole="button" accessibilityLabel="New group" style={({ pressed }) => [styles.newGroup, pressed && styles.pressed]}>
          <View style={styles.plus}>
            <Ionicons name="add" size={28} color={ch.navy} />
          </View>
          <View style={styles.flex}>
            <T size={15.5} w={800} color={ch.white}>
              New group
            </T>
            <T size={13} w={500} color={ch.mutedOnNavy}>
              Add players and start a chat
            </T>
          </View>
        </Pressable>
      )}
      {isGuest ? (
        <EmptyNote title="Your chats live here" body="Sign in to write to players and teams." action="Sign in" onAction={() => requireAuth('squad')} />
      ) : error ? (
        <ErrorNote text={error} onRetry={reload} />
      ) : !rows ? (
        <Loading />
      ) : list.length === 0 ? (
        q.trim() ? (
          <EmptyNote title="No chats match" body="Try another name." />
        ) : group === 'all' ? (
          <EmptyNote title="No messages yet" body="Chats with players and teams show here." action="Find players" onAction={() => router.push('/players?section=players')} />
        ) : group === 'player' ? (
          <EmptyNote title="No messages with players yet" body="Open a player and tap the message button." action="Find players" onAction={() => router.push('/players?section=players')} />
        ) : group === 'group' ? (
          <EmptyNote title="No groups yet" body="Groups you make or are added to show here." />
        ) : (
          <EmptyNote title="No messages with teams yet" body="Open a team and tap Message." action="Find teams" onAction={() => router.push('/players?section=teams')} />
        )
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="Messages" sub={unread ? `${unread} new` : undefined} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <FlatList
        data={list}
        keyExtractor={(r) => r.conversationId}
        ListHeaderComponent={top}
        renderItem={({ item }) => <Row r={item} />}
        contentContainerStyle={{ paddingTop: GUTTER, paddingBottom: space + 12 }}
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
      {r.group === 'group' ? <GroupFace users={r.faces} size={46} /> : r.squad ? <SquadCrest name={r.squad.name} initials={r.squad.initials} color={r.squad.color} logo={r.squad.logo} size={46} /> : r.opponent ? <TeamCrest {...r.opponent} size={46} /> : r.user ? <UserBadge user={r.user} size={46} /> : null}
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
  root: { flex: 1, backgroundColor: fk.page },
  flex: { flex: 1, minWidth: 0 },
  top: { paddingHorizontal: GUTTER, gap: 12, marginBottom: 12 },
  search: { height: 52, borderRadius: 26, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 },
  input: { flex: 1, minWidth: 0, height: 50, fontFamily: fontFamily.body, fontSize: 15, color: ch.text },
  row: { marginHorizontal: GUTTER, marginBottom: 10, minHeight: 72, borderRadius: 18, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, boxShadow: ch.rowShadow, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  newGroup: { minHeight: 72, borderRadius: 18, backgroundColor: ch.navy, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  plus: { width: 46, height: 46, borderRadius: 23, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  end: { alignItems: 'flex-end', alignSelf: 'stretch', gap: 4, paddingTop: 3 },
  count: { minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 5, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
});
