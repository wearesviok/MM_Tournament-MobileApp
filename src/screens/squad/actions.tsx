import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { positionsFor, sportLabel } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { FriendStatus, SquadCard } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { Btn, Crest, EmptyNote, Loading, sq } from './kit';

export const openChat = (conversationId: string, title: string) => router.push({ pathname: '/squad/chat/[id]', params: { id: conversationId, title } });

/** Share text to WhatsApp, falling back to the system share sheet (web / no WhatsApp). */
export async function shareToWhatsApp(text: string) {
  const url = `whatsapp://send?text=${encodeURIComponent(text)}`;
  try {
    if (Platform.OS !== 'web' && (await Linking.canOpenURL(url))) return Linking.openURL(url);
  } catch {}
  if (Platform.OS === 'web') return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
  return Share.share({ message: text });
}
export async function copyText(text: string) {
  await Clipboard.setStringAsync(text);
}

/** Player row/profile actions. Every one goes through the login gate and the backend. */
export function usePlayerActions(onChange?: () => void) {
  const { requireAuth } = useLoginGate();
  const toast = useToast();
  const [inviteFor, setInviteFor] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(
    async (key: string, fn: () => Promise<unknown>, ok?: string) => {
      setBusy(key);
      try {
        await fn();
        if (ok) toast.show(ok);
        onChange?.();
      } catch (e) {
        toast.show(squadErrorText(e));
      } finally {
        setBusy(null);
      }
    },
    [toast, onChange],
  );

  const friend = useCallback(
    (p: { id: string; name: string; friend: FriendStatus }) =>
      requireAuth('squad', () => {
        if (p.friend === 'friends') return;
        if (p.friend === 'requested') return void run(`f:${p.id}`, () => squads.cancelFriendRequest(p.id), 'Request cancelled');
        if (p.friend === 'incoming') return void run(`f:${p.id}`, () => squads.respondFriendRequest(p.id, true), `You and ${p.name} are connected`);
        void run(`f:${p.id}`, () => squads.sendFriendRequest(p.id), `Friend request sent to ${p.name}`);
      }),
    [requireAuth, run],
  );
  const message = useCallback(
    (p: { id: string; name: string }) =>
      requireAuth('squad', () =>
        void run(`m:${p.id}`, async () => {
          const r = await squads.openDirectMessage(p.id);
          openChat(r.conversationId, r.title);
        }),
      ),
    [requireAuth, run],
  );
  const invite = useCallback((p: { id: string; name: string }) => requireAuth('squad', () => setInviteFor(p)), [requireAuth]);

  const sheet = <InviteSheet player={inviteFor} onClose={() => setInviteFor(null)} onSent={onChange} />;
  return { friend, message, invite, busy, sheet };
}

export const friendLabel = (f: FriendStatus) => (f === 'friends' ? 'Friends' : f === 'requested' ? 'Requested' : f === 'incoming' ? 'Accept request' : 'Add friend');

/** Squad row/detail actions. */
export function useSquadActions(onChange?: () => void) {
  const { requireAuth } = useLoginGate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [positionsOf, setPositionsOf] = useState<SquadCard | null>(null);

  const request = useCallback(
    (s: SquadCard, position?: string | null) =>
      requireAuth('squad', async () => {
        setBusy(`j:${s.id}`);
        try {
          const r = await squads.requestToJoin(s.id, { position: position ?? null });
          toast.show(r.outcome === 'joined' ? `Welcome to ${s.name}!` : `Request sent to ${s.name}`);
          onChange?.();
        } catch (e) {
          toast.show(squadErrorText(e));
        } finally {
          setBusy(null);
        }
      }),
    [requireAuth, toast, onChange],
  );
  const message = useCallback(
    (s: SquadCard) =>
      requireAuth('squad', async () => {
        setBusy(`m:${s.id}`);
        try {
          const r = await squads.messageSquad(s.id);
          openChat(r.conversationId, r.title);
        } catch (e) {
          toast.show(squadErrorText(e));
        } finally {
          setBusy(null);
        }
      }),
    [requireAuth, toast],
  );
  /** Shares the squad's public page (not the invite link: that one is admin-only). */
  const share = useCallback(async (s: SquadCard) => {
    const text = `${s.name} · ${sportLabel(s.sport)} squad in ${s.location.city} on Mera Maidaan\nhttps://meramaidaan.app/squad/${s.id}`;
    await Share.share({ message: text }).catch(() => {});
  }, []);
  const positions = useCallback((s: SquadCard) => setPositionsOf(s), []);
  const positionsSheet = (
    <BottomSheet visible={!!positionsOf} onClose={() => setPositionsOf(null)} title={positionsOf ? `${positionsOf.name}: open positions` : undefined}>
      {positionsOf && (
        <View style={styles.sheetBody}>
          {positionsOf.slots === 0 ? (
            <EmptyNote title="This squad is full" body="No open positions until someone leaves." />
          ) : positionsOf.requiredPositions.length === 0 ? (
            <EmptyNote title={`${positionsOf.slots} open slot${positionsOf.slots === 1 ? '' : 's'}`} body="The admin hasn't asked for specific positions: any position is welcome." />
          ) : (
            positionsOf.requiredPositions.map((p) => (
              <View key={p.position} style={styles.posRow}>
                <T size={15} w={700} color={sq.text} style={styles.flex}>
                  {p.position}
                </T>
                <T size={13} w={700} color={sq.muted}>
                  {p.count} wanted
                </T>
                {positionsOf.visibility === 'public' && positionsOf.my.status === 'none' && positionsOf.recruitment === 'open' ? (
                  <Btn
                    small
                    label="Ask to join"
                    onPress={() => {
                      const s = positionsOf;
                      setPositionsOf(null);
                      request(s, p.position);
                    }}
                  />
                ) : null}
              </View>
            ))
          )}
        </View>
      )}
    </BottomSheet>
  );
  return { request, message, share, positions, positionsSheet, busy };
}

/** Pick which of my squads (and which position) to invite a player into. The player still has to accept. */
export function InviteSheet({ player, onClose, onSent }: { player: { id: string; name: string } | null; onClose: () => void; onSent?: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<SquadCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<{ squad: SquadCard; position: string | null } | null>(null);
  const [sending, setSending] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  if (player && loadedFor !== player.id) {
    setLoadedFor(player.id);
    setList(null);
    setPick(null);
    setError(null);
    squads
      .invitableSquadsFor(player.id)
      .then(setList)
      .catch((e) => setError(squadErrorText(e)));
  }

  const send = async () => {
    if (!player || !pick) return;
    setSending(true);
    try {
      await squads.invitePlayer(pick.squad.id, { userId: player.id, position: pick.position });
      toast.show(`Invitation sent. ${player.name} needs to accept it.`);
      onSent?.();
      onClose();
      setLoadedFor(null);
    } catch (e) {
      toast.show(squadErrorText(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet
      visible={!!player}
      onClose={() => {
        onClose();
        setLoadedFor(null);
      }}
      title={player ? `Invite ${player.name}` : undefined}
    >
      <View style={styles.sheetBody}>
        {error ? (
          <T size={14} color={sq.red}>
            {error}
          </T>
        ) : list === null ? (
          <Loading />
        ) : list.length === 0 ? (
          <EmptyNote title="No squad to invite into" body="You need to be an admin, captain or vice captain of a squad with free slots, in a sport this player can add." />
        ) : (
          <ScrollView style={styles.list}>
            {list.map((s) => {
              const on = pick?.squad.id === s.id;
              return (
                <View key={s.id}>
                  <Pressable onPress={() => setPick({ squad: s, position: s.requiredPositions[0]?.position ?? null })} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.squadRow, on && styles.squadOn]}>
                    <Crest name={s.name} initials={s.initials} color={s.color} logo={s.logo} size={38} />
                    <View style={styles.flex}>
                      <T size={15} w={800} color={sq.text}>
                        {s.name}
                      </T>
                      <T size={12.5} color={sq.muted}>
                        {sportLabel(s.sport)} · {s.members}/{s.maxMembers} · {s.slots} slot{s.slots === 1 ? '' : 's'} left
                      </T>
                    </View>
                  </Pressable>
                  {on ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                      {[null, ...positionsFor(s.sport)].map((p) => (
                        <Pressable key={p ?? 'any'} onPress={() => setPick({ squad: s, position: p })} style={[styles.chip, pick?.position === p && styles.chipOn]} accessibilityRole="radio" accessibilityState={{ checked: pick?.position === p }}>
                          <T size={12.5} w={700} color={sq.text}>
                            {p ?? 'Any position'}
                          </T>
                        </Pressable>
                      ))}
                    </ScrollView>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        )}
        <T size={12} color={sq.muted} lh={17}>
          Players are never added directly. They get an invitation and join only if they accept. It expires in 7 days.
        </T>
        <Btn label="Send invitation" onPress={send} disabled={!pick} busy={sending} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheetBody: { gap: 12, paddingBottom: 8 },
  list: { maxHeight: 360 },
  squadRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: sq.radius, borderWidth: 1.5, borderColor: sq.border, marginBottom: 8 },
  squadOn: { borderColor: sq.navy, backgroundColor: sq.page },
  chips: { gap: 6, paddingBottom: 10 },
  chip: { height: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border },
  chipOn: { backgroundColor: sq.lime, borderColor: sq.lime },
  posRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: sq.border },
});
