import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserBadge } from '@/components/ui/UserBadge';
import { sportLabel } from '@/config/squad';
import { Btn } from '@/screens/account/kit';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { GroupPlayer } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { ch, fontFamily } from '@/theme';
import { EmptyNote, ErrorNote, Loading, SubHeader, useSquadSession } from '../squad/kit';

const MIN = 2;
/** "Cricket · Kakkanad", as much of it as I may see. */
export const aboutPlayer = (p: GroupPlayer) => [p.sport && sportLabel(p.sport), p.city].filter(Boolean).join(' · ');

/** Name a group, pick connected players, and go straight to its chat. */
export function NewGroupScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const { isGuest, me } = useSquadSession();
  const meId = me?.id;
  const [people, setPeople] = useState<GroupPlayer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [on, setOn] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!meId) return;
    squads
      .listGroupPlayers()
      .then((x) => {
        setPeople(x);
        setError(null);
      })
      .catch((e) => setError(squadErrorText(e)));
  }, [meId]);
  useEffect(load, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const r = await squads.createGroup({ name, userIds: on });
      router.replace({ pathname: '/squad/chat/[id]', params: { id: r.conversationId, title: r.title } });
    } catch (e) {
      toast.show(squadErrorText(e));
      setBusy(false);
    }
  };
  const ready = name.trim().length >= 2 && on.length >= MIN;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="New group" sub={on.length < MIN ? `Add at least ${MIN} players` : `${on.length} players added`} onBack={() => (router.canGoBack() ? router.back() : router.replace('/messages'))} />
      {isGuest ? (
        <View style={styles.pad}>
          <EmptyNote title="Groups are for players" body="Sign in to make one." action="Sign in" onAction={() => requireAuth('squad')} />
        </View>
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            data={people ?? []}
            keyExtractor={(p) => p.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.top}>
                <T size={14} w={700} color={ch.text}>
                  Group name
                </T>
                <TextInput value={name} onChangeText={setName} placeholder="Sunday Turf Boys" placeholderTextColor={ch.muted} maxLength={40} returnKeyType="done" accessibilityLabel="Group name" style={styles.input} />
                <T size={14} w={700} color={ch.text} accessibilityRole="header" style={styles.addTitle}>
                  Add players
                </T>
                {error ? (
                  <ErrorNote text={error} onRetry={load} />
                ) : !people ? (
                  <Loading />
                ) : !people.length ? (
                  <EmptyNote title="No connected players yet" body="You can add players you are connected with." action="Find players" onAction={() => router.push('/players?section=players')} />
                ) : null}
              </View>
            }
            renderItem={({ item: p }) => {
              const is = on.includes(p.id);
              const about = aboutPlayer(p);
              return (
                <Pressable
                  onPress={() => setOn(is ? on.filter((x) => x !== p.id) : [...on, p.id])}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: is }}
                  aria-checked={is}
                  accessibilityLabel={`${p.name}${about ? `. ${about}` : ''}`}
                  style={[styles.row, is && styles.rowOn]}
                >
                  <UserBadge user={p} size={46} />
                  <View style={styles.flex}>
                    <T size={15.5} w={700} color={ch.text} numberOfLines={1}>
                      {p.name}
                    </T>
                    {!!about && (
                      <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                        {about}
                      </T>
                    )}
                  </View>
                  <View style={[styles.tick, is && styles.tickOn]}>{is && <Ionicons name="checkmark" size={18} color={ch.lime} />}</View>
                </Pressable>
              );
            }}
          />
          <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
            <Btn kind="lime" label="Create group" onPress={create} disabled={!ready} busy={busy} />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  pad: { padding: 18 },
  list: { padding: 18, gap: 10 },
  top: { gap: 8 },
  input: { height: 52, borderRadius: 18, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.card, paddingHorizontal: 18, fontFamily: fontFamily.bodySemiBold, fontSize: 16, color: ch.text, outlineWidth: 0 },
  addTitle: { marginTop: 10 },
  row: { minHeight: 66, borderRadius: 18, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.card, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 14 },
  rowOn: { borderColor: ch.navy },
  tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#7C88A8', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  foot: { backgroundColor: ch.card, borderTopWidth: 1, borderTopColor: ch.border, paddingTop: 14, paddingHorizontal: 18 },
});
