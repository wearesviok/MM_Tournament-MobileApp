import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { UserBadge } from '@/components/ui/UserBadge';
import { Btn } from '@/screens/account/kit';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { ChatGroup, GroupPlayer } from '@/squad/types';
import { useToast } from '@/state/toast';
import { ch, fontFamily } from '@/theme';
import { ErrorNote, Loading, SubHeader, useSquadSession } from '../squad/kit';
import { GroupFace } from './GroupFace';
import { aboutPlayer } from './NewGroupScreen';

type Sheet = { kind: 'add' } | { kind: 'leave' } | { kind: 'remove'; player: GroupPlayer };

/** Who is in a group chat. Everyone can leave; its admin also renames it, adds connected players and removes members. */
export function GroupDetailsScreen({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { me } = useSquadSession();
  const meId = me?.id;
  const [group, setGroup] = useState<ChatGroup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [others, setOthers] = useState<GroupPlayer[] | null>(null);
  const [sheet, setSheet] = useState<Sheet>({ kind: 'add' });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    squads
      .getGroup(id)
      .then((g) => {
        setGroup(g);
        setError(null);
      })
      .catch((e) => setError(squadErrorText(e)));
    // A different account must ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, meId]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.show(squadErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  const show = (x: Sheet) => {
    setSheet(x);
    setOpen(true);
  };
  const loadOthers = () => squads.listGroupPlayers({ groupId: id }).then(setOthers);
  const openAdd = () => {
    setOthers(null);
    show({ kind: 'add' });
    loadOthers().catch((e) => {
      setOpen(false);
      toast.show(squadErrorText(e));
    });
  };
  const add = (p: GroupPlayer) =>
    run(async () => {
      setGroup(await squads.addToGroup(id, p.id));
      await loadOthers();
    });
  const save = () =>
    run(async () => {
      if (draft !== null && draft.trim() !== group?.name) setGroup(await squads.renameGroup(id, draft));
      setDraft(null);
    });
  const confirm = () =>
    run(async () => {
      if (sheet.kind === 'remove') {
        setGroup(await squads.removeFromGroup(id, sheet.player.id));
        setOpen(false);
      } else {
        await squads.leaveGroup(id);
        setOpen(false);
        toast.show('You left the group');
        router.dismissTo('/messages');
      }
    });

  const rest = group?.members.filter((m) => m.id !== meId) ?? [];
  const title = sheet.kind === 'add' ? 'Add players' : sheet.kind === 'leave' ? 'Leave this group?' : `Remove ${sheet.player.name}?`;
  const body =
    sheet.kind === 'add'
      ? others && !others.length
        ? 'No more connected players can be added.'
        : 'Players you are connected with.'
      : sheet.kind === 'remove'
        ? 'They will no longer see this chat.'
        : group?.isAdmin && rest[0]
          ? `${rest[0].name} will become the admin.`
          : 'You will no longer see this chat.';

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="Group details" onBack={() => (router.canGoBack() ? router.back() : router.replace('/messages'))} />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {error ? <ErrorNote text={error} onRetry={load} /> : null}
        {!group && !error ? <Loading /> : null}
        {group && (
          <>
            <View style={styles.hero}>
              <GroupFace users={rest.slice(0, 2)} size={64} />
              <View style={styles.flex}>
                {draft === null ? (
                  <>
                    <T size={20} w={800} color={ch.white} lh={25}>
                      {group.name}
                    </T>
                    <T size={13} w={600} color={ch.mutedOnNavy}>
                      {memberLine(group.members.length)}
                    </T>
                  </>
                ) : (
                  <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={save} autoFocus maxLength={40} returnKeyType="done" accessibilityLabel="Group name" style={styles.input} />
                )}
              </View>
              {group.isAdmin && (
                <Pressable onPress={draft === null ? () => setDraft(group.name) : save} disabled={busy} accessibilityRole="button" accessibilityLabel={draft === null ? 'Edit group name' : 'Save group name'} style={styles.edit}>
                  <T size={14} w={700} color={ch.white}>
                    {draft === null ? 'Edit' : 'Save'}
                  </T>
                </Pressable>
              )}
            </View>
            <View style={styles.head}>
              <T size={18} w={800} color={ch.text} accessibilityRole="header">
                Members
              </T>
              {group.isAdmin && (
                <Pressable onPress={openAdd} accessibilityRole="button" accessibilityLabel="Add players" style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
                  <Ionicons name="add" size={20} color={ch.navy} />
                  <T size={14} w={800} color={ch.navy}>
                    Add players
                  </T>
                </Pressable>
              )}
            </View>
            <View style={styles.card}>
              {group.members.map((m, i) => (
                <Person key={m.id} p={m} name={m.id === meId ? 'You' : m.name} admin={m.id === group.adminId} style={i ? styles.line : undefined}>
                  {group.isAdmin && m.id !== meId && (
                    <Pressable onPress={() => show({ kind: 'remove', player: m })} accessibilityRole="button" accessibilityLabel={`Remove ${m.name}`} style={styles.remove}>
                      <Ionicons name="close" size={22} color={ch.muted} />
                    </Pressable>
                  )}
                </Person>
              ))}
            </View>
            <Pressable onPress={() => show({ kind: 'leave' })} accessibilityRole="button" accessibilityLabel="Leave group" style={({ pressed }) => [styles.leave, pressed && styles.pressed]}>
              <T size={16} w={800} color={ch.loss}>
                Leave group
              </T>
            </Pressable>
          </>
        )}
      </ScrollView>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={title} hideClose>
        <View style={styles.sheet}>
          <T size={15} w={500} color={ch.muted} lh={21}>
            {body}
          </T>
          {sheet.kind === 'add' ? (
            others ? (
              <ScrollView style={styles.others}>
                {others.map((p) => (
                  <Person key={p.id} p={p} name={p.name}>
                    <Btn small kind="navy" label="Add" a11y={`Add ${p.name}`} disabled={busy} onPress={() => add(p)} />
                  </Person>
                ))}
              </ScrollView>
            ) : (
              <Loading />
            )
          ) : (
            <Btn kind="red" label={sheet.kind === 'leave' ? 'Leave group' : 'Remove'} busy={busy} onPress={confirm} />
          )}
          <Btn kind="outline" label={sheet.kind === 'add' ? 'Done' : 'Cancel'} onPress={() => setOpen(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

export const memberLine = (n: number) => `Group · ${n} member${n === 1 ? '' : 's'}`;

function Person({ p, name, admin, style, children }: { p: GroupPlayer; name: string; admin?: boolean; style?: object; children?: ReactNode }) {
  const about = aboutPlayer(p);
  return (
    <View style={[styles.person, style]}>
      <UserBadge user={p} size={42} />
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <T size={15.5} w={700} color={ch.text} numberOfLines={1} style={styles.name}>
            {name}
          </T>
          {admin && (
            <View style={styles.tag}>
              <T size={11} w={800} color={ch.lime}>
                Admin
              </T>
            </View>
          )}
        </View>
        {!!about && (
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            {about}
          </T>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  page: { padding: 18, gap: 12 },
  hero: { borderRadius: 22, backgroundColor: ch.navy, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  input: { height: 46, borderRadius: 14, borderWidth: 2, borderColor: ch.lime, backgroundColor: ch.card, paddingHorizontal: 12, fontFamily: fontFamily.bodySemiBold, fontSize: 16, color: ch.text, outlineWidth: 0 },
  edit: { height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: ch.white12, alignItems: 'center', justifyContent: 'center' },
  head: { marginTop: 6, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addBtn: { height: 44, borderRadius: 22, paddingLeft: 12, paddingRight: 16, backgroundColor: ch.lime, flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { borderRadius: 22, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.card, boxShadow: ch.rowShadow, paddingLeft: 14 },
  line: { borderTopWidth: 1, borderTopColor: ch.border },
  person: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flexShrink: 1 },
  tag: { borderRadius: 6, backgroundColor: ch.navy, paddingHorizontal: 6, paddingVertical: 1 },
  remove: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  leave: { height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: ch.loss, backgroundColor: ch.card, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  sheet: { gap: 10 },
  others: { maxHeight: 320 },
});
