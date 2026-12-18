import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ConversationSummary, Message } from '@/messaging/port';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squadMessages, squads } from '@/services/squads';
import { fontFamily } from '@/theme';
import { UserBadge } from '@/components/ui/UserBadge';
import { defaultNameColor, LIME_NAME_COLOR } from '@/config/squad';
import type { UserAvatar } from '@/squad/types';
import { ErrorNote, Loading, sq, SquadHeader, useSquadSession } from './kit';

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
  const badges = useSenderBadges(msgs, me?.id ?? null);

  const load = useCallback(async () => {
    try {
      const [c, page] = await Promise.all([squadMessages.get(id), squadMessages.list(id)]);
      setConv(c);
      setMsgs(page.messages);
      squadMessages.markRead(id).catch(() => {});
      setError(null);
    } catch (e) {
      setError(squadErrorText(e));
    }
  }, [id]);
  // First load right away, then poll (the in-app adapter has no push; the real Messages service would).
  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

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
      <SquadHeader kicker={conv ? (conv.key?.startsWith('opponent:') ? 'Team chat' : conv.kind === 'group' ? `Squad chat · ${conv.memberCount} members` : 'Direct message') : 'Messages'} title={title || conv?.title || 'Chat'} />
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
            renderItem={({ item }) => {
              const mine = item.senderId === me?.id;
              const group = conv?.kind === 'group';
              const who = { id: item.senderId, name: item.senderName, avatar: badges[item.senderId] };
              const nameColor = who.avatar?.nameColor ?? defaultNameColor(who.id);
              const bubble = (
                <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  {!mine && group ? (
                    <T size={11.5} w={800} color={sameColor(nameColor, LIME_NAME_COLOR) ? sq.navy : nameColor}>
                      {item.senderName}
                    </T>
                  ) : null}
                  <T size={14.5} color={mine ? sq.navy : sq.text} lh={20}>
                    {item.text}
                  </T>
                  <T size={10.5} color={sq.muted} align="right">
                    {new Date(item.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </T>
                </View>
              );
              if (mine) return bubble;
              return (
                <View style={styles.theirRow}>
                  <UserBadge user={who} size={28} />
                  {bubble}
                </View>
              );
            }}
          />
        ) : (
          <View style={styles.flex} />
        )}
        {conv && !conv.archived ? (
          <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
            <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={sq.muted} style={styles.input} multiline maxLength={2000} accessibilityLabel="Message" />
            <Pressable onPress={send} disabled={!text.trim() || sending} style={[styles.send, (!text.trim() || sending) && styles.dim]} accessibilityRole="button" accessibilityLabel="Send">
              <Ionicons name="send" size={18} color={sq.navy} />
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  flex: { flex: 1 },
  body: { flex: 1, backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingTop: 12 },
  list: { padding: 16, gap: 8, flexGrow: 1 },
  bubble: { maxWidth: '80%', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: sq.lime, borderBottomRightRadius: 4 },
  theirRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, alignSelf: 'flex-start', maxWidth: '88%' },
  theirs: { alignSelf: 'flex-start', backgroundColor: sq.white, borderWidth: 1, borderColor: sq.border, borderBottomLeftRadius: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 10, backgroundColor: sq.white, borderTopWidth: 1, borderTopColor: sq.border },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 21, backgroundColor: sq.page, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontFamily: fontFamily.body, fontSize: 15, color: sq.text },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.45 },
});
