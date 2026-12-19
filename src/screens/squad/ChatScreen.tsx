import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ConversationSummary, Message } from '@/messaging/port';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squadMessages, squads } from '@/services/squads';
import { fontFamily } from '@/theme';
import { UserBadge } from '@/components/ui/UserBadge';
import { defaultNameColor, LIME_NAME_COLOR } from '@/config/squad';
import type { ChatGroup, UserAvatar } from '@/squad/types';
import { memberLine } from '../messages/GroupDetailsScreen';
import { GroupFace } from '../messages/GroupFace';
import { clock, firstUnread, layoutMessages } from '../messages/model';
import { ErrorNote, H, Loading, sq, SquadHeader, useSquadSession } from './kit';

const sameColor = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

/** Badges of the other people in the chat, fetched once per sender (privacy applies: hidden profiles keep the default colour). */
function useSenderBadges(msgs: Message[] | null, meId: string | null) {
  const [map, setMap] = useState<Record<string, UserAvatar>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const id of new Set((msgs ?? []).map((m) => m.senderId))) {
      if (id === meId || asked.current.has(id)) continue;
      asked.current.add(id);
      squads
        .getPlayer(id)
        .then((p) => setMap((m) => ({ ...m, [id]: p.avatar })))
        .catch(() => {});
    }
  }, [msgs, meId]);
  return map;
}

/** Minimal conversation view over the Messages integration layer (src/messaging). Access is checked on every call. */
export function ChatScreen({ id, title }: { id: string; title?: string }) {
  const insets = useSafeAreaInsets();
  const { me } = useSquadSession();
  const [conv, setConv] = useState<ConversationSummary | null>(null);
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Message>>(null);
  const meId = me?.id ?? null;
  const badges = useSenderBadges(msgs, meId);
  /** Set when a group players made: its members, for the header and the names. */
  const [group, setGroup] = useState<ChatGroup | null>(null);
  /** What was unread when the chat was opened: the "new messages" line stays above it while reading. */
  const [fresh, setFresh] = useState<{ from: string | null; count: number } | null>(null);
  const rows = useMemo(() => layoutMessages(msgs ?? [], fresh?.from ?? null), [msgs, fresh]);

  const load = useCallback(async () => {
    try {
      const [c, page] = await Promise.all([squadMessages.get(id), squadMessages.list(id)]);
      if (c.key?.startsWith('group:')) setGroup(await squads.getGroup(id));
      setConv(c);
      setFresh((x) => x ?? { from: firstUnread(page.messages, meId, c.unread), count: c.unread });
      setMsgs(page.messages);
      squadMessages.markRead(id).catch(() => {});
      setError(null);
    } catch (e) {
      setError(squadErrorText(e));
    }
  }, [id, meId]);
  // Load each time the chat comes into view, then poll (the in-app adapter has no push; the real Messages service would).
  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(load, 5000);
      return () => clearInterval(t);
    }, [load]),
  );

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const m = await squadMessages.send(id, body, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      setMsgs((x) => [...(x ?? []), m]);
      setText('');
    } catch (e) {
      setError(squadErrorText(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {group ? (
        <GroupHeader group={group} meId={meId} />
      ) : (
        <SquadHeader kicker={conv ? (conv.key?.startsWith('opponent:') ? 'Team chat' : conv.kind === 'group' ? `Squad chat · ${conv.memberCount} members` : 'Direct message') : 'Messages'} title={title || conv?.title || 'Chat'} />
      )}
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {error ? <ErrorNote text={error} onRetry={load} /> : null}
        {msgs === null && !error ? <Loading /> : null}
        {msgs ? (
          <FlatList
            ref={list}
            data={msgs}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <T size={13.5} color={sq.muted} align="center">
                No messages yet. Say hello.
              </T>
            }
            renderItem={({ item, index }) => {
              const at = rows[index]!;
              const mine = item.senderId === meId;
              const many = conv?.kind === 'group';
              const name = group?.members.find((m) => m.id === item.senderId)?.name ?? item.senderName;
              const who = { id: item.senderId, name, avatar: badges[item.senderId] };
              const nameColor = who.avatar?.nameColor ?? defaultNameColor(who.id);
              const bubble = (
                <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  {!mine && many && at.first ? (
                    <T size={12.5} w={800} color={sameColor(nameColor, LIME_NAME_COLOR) ? sq.navy : nameColor}>
                      {name}
                    </T>
                  ) : null}
                  <View style={styles.words}>
                    <T size={15} w={500} color={mine ? sq.navy : sq.text} lh={20} style={styles.text}>
                      {item.text}
                    </T>
                    <T size={11} w={600} color={mine ? ON_LIME : sq.muted} lh={16} style={styles.time}>
                      {clock(item.sentAt)}
                    </T>
                  </View>
                </View>
              );
              return (
                <View style={{ marginTop: at.first ? 10 : 3 }}>
                  {at.day && (
                    <T size={12} w={700} color={sq.muted} align="center" style={styles.day}>
                      {at.day}
                    </T>
                  )}
                  {at.isNew && (
                    <View style={styles.newLine}>
                      <View style={styles.rule} />
                      <T size={12} w={800} color={sq.navy}>
                        {fresh!.count === 1 ? '1 new message' : `${fresh!.count} new messages`}
                      </T>
                      <View style={styles.rule} />
                    </View>
                  )}
                  {mine ? (
                    bubble
                  ) : (
                    <View style={styles.theirRow}>
                      {at.last ? <UserBadge user={who} size={30} /> : <View style={styles.noFace} />}
                      {bubble}
                    </View>
                  )}
                </View>
              );
            }}
          />
        ) : (
          <View style={styles.flex} />
        )}
        {conv && !conv.archived ? (
          <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
            <TextInput value={text} onChangeText={setText} placeholder={group ? 'Message the group' : 'Message'} placeholderTextColor={sq.muted} style={styles.input} multiline maxLength={2000} accessibilityLabel="Message" />
            <Pressable onPress={send} disabled={!text.trim() || sending} style={[styles.send, (!text.trim() || sending) && styles.sendOff]} accessibilityRole="button" accessibilityLabel="Send">
              <Ionicons name="send" size={19} color={text.trim() ? sq.navy : sq.muted} />
            </Pressable>
          </View>
        ) : conv?.archived ? (
          <T size={13} color={sq.muted} align="center" style={{ paddingBottom: insets.bottom + 12 }}>
            This conversation is closed.
          </T>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

/** A player-made group's header: its picture, name and size. Tapping it opens the group's details. */
function GroupHeader({ group, meId }: { group: ChatGroup; meId: string | null }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.gHead, { paddingTop: insets.top + 10 }]}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/messages'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
        <Ionicons name="chevron-back" size={22} color={sq.white} />
      </Pressable>
      <Pressable
        onPress={() => router.push({ pathname: '/squad/chat/details/[id]', params: { id: group.conversationId } })}
        accessibilityRole="button"
        accessibilityLabel={`${group.name}, group details`}
        style={styles.gOpen}
      >
        <GroupFace users={group.members.filter((m) => m.id !== meId).slice(0, 2)} size={46} />
        <View style={styles.gName}>
          <H size={22} color={sq.white} upper={false} oneLine>
            {group.name}
          </H>
          <T size={13} w={600} color={sq.mutedOnNavy} numberOfLines={1}>
            {memberLine(group.members.length)}
          </T>
        </View>
        <Ionicons name="chevron-forward" size={20} color={sq.mutedOnNavy} />
      </Pressable>
    </View>
  );
}

/** Small text on a lime bubble (7:1). */
const ON_LIME = '#33405F';
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  flex: { flex: 1 },
  body: { flex: 1, backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingTop: 12 },
  gHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 40 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: sq.white12, alignItems: 'center', justifyContent: 'center' },
  gOpen: { flex: 1, minWidth: 0, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12 },
  gName: { flex: 1, minWidth: 0 },
  list: { padding: 16, paddingTop: 4, flexGrow: 1 },
  day: { marginTop: 8, marginBottom: 12 },
  newLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 12 },
  rule: { flex: 1, height: 1, backgroundColor: '#B9C3E2' },
  noFace: { width: 30 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'flex-end', columnGap: 10 },
  text: { flexGrow: 1, flexShrink: 1 },
  time: { marginLeft: 'auto' },
  mine: { alignSelf: 'flex-end', backgroundColor: sq.lime, borderBottomRightRadius: 4 },
  theirRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, alignSelf: 'flex-start', maxWidth: '88%' },
  theirs: { maxWidth: '100%', flexShrink: 1, backgroundColor: sq.white, borderWidth: 1, borderColor: sq.border, borderBottomLeftRadius: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 10, backgroundColor: sq.white, borderTopWidth: 1, borderTopColor: sq.border },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 23, backgroundColor: sq.page, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 13, fontFamily: fontFamily.body, fontSize: 15, color: sq.text },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: sq.grey },
});
