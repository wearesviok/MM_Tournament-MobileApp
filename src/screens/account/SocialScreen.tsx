import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { fill } from '@/account/format';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Chip } from '@/components/ui/Chip';
import { UserBadge } from '@/components/ui/UserBadge';
import { PLAYER_LINK_BASE, REPORT_REASONS } from '@/config/squad';
import { useT } from '@/i18n';
import { copyText, openChat } from '@/screens/squad/actions';
import { loadSettings, saveSettings } from '@/services/account';
import { loadSocial } from '@/services/accountPages';
import { squadErrorText, squads } from '@/services/squads';
import type { PlayerCard, ReportReason } from '@/squad/types';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, SectionHead, SwitchRow, TabChips, usePageLoad } from './kit';
import { ConfirmSheet, Row, ShowMore, useBusy, useParts, type Confirm } from './pageParts';
import { sportLabel } from './SportsScreen';

type Tab = 'friends' | 'followers' | 'following';
type Person = Pick<PlayerCard, 'id' | 'name' | 'initials' | 'avatar' | 'location' | 'sports' | 'canMessage'>;
/** What the "⋯" menu may offer for this person. */
type Menu = { p: Person; connected: boolean; followed: boolean };

const openPlayer = (id: string) => router.push({ pathname: '/squad/player/[id]', params: { id } });
const findPlayers = () => router.push({ pathname: '/(tabs)/players', params: { section: 'players' } });

/** My Account › Social & Connections: the Squad tab's own connections and follows. */
export function SocialScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const S = A.social;
  const toast = useToast();
  const load = usePageLoad(`social:${user.id}`, () => loadSocial(user));
  const { busy, run } = useBusy();
  const [tab, setTab] = useState<Tab>('friends');
  const [ask, setAsk] = useState<Confirm | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [report, setReport] = useState<Person | null>(null);
  const d = load.data;

  /** One request, then the fresh lists. The server's own words say what went wrong. */
  const act = (key: string, fn: () => Promise<unknown>, ok?: string) =>
    run(key, async () => {
      try {
        await fn();
        if (ok) toast.show(ok);
      } catch (e) {
        toast.show(squadErrorText(e));
      }
      await load.reload();
    });
  const message = (p: Person) =>
    run(`m:${p.id}`, async () => {
      try {
        const r = await squads.openDirectMessage(p.id);
        openChat(r.conversationId, r.title);
      } catch (e) {
        toast.show(squadErrorText(e));
      }
    });
  const unfollow = (p: Person) =>
    setAsk({ title: fill(S.unfollowTitle, { name: p.name }), body: S.unfollowBody, action: S.unfollow, run: () => act(`u:${p.id}`, () => squads.unfollowPlayer(p.id)) });
  const remove = (p: Person) =>
    setAsk({ title: fill(S.removeTitle, { name: p.name }), body: S.removeBody, action: S.remove, danger: true, run: () => act(`r:${p.id}`, () => squads.removeFriend(p.id)) });
  const block = (p: Person) =>
    setAsk({ title: fill(S.blockTitle, { name: p.name }), body: S.blockBody, action: S.block, danger: true, run: () => act(`b:${p.id}`, () => squads.blockPlayer(p.id), fill(S.blocked, { name: p.name })) });

  const setPublic = (on: boolean) =>
    run('public', async () => {
      try {
        const s = await loadSettings(user);
        await saveSettings(user, { ...s, publicProfile: on });
      } catch {
        toast.show(A.couldNotSave);
      }
      await load.reload();
    });
  const share = async () => {
    const url = `${PLAYER_LINK_BASE}${encodeURIComponent(user.id)}`;
    if (Platform.OS === 'web') {
      await copyText(url).then(() => toast.show(S.linkCopied), () => toast.show(url));
      return;
    }
    await Share.share({ message: fill(S.shareText, { url }) }).catch(() => {});
  };

  const incoming = d?.friends.incoming ?? [];
  const sent = d?.friends.sent ?? [];
  const counts = { friends: d?.friends.friends.length ?? 0, followers: d?.follows.followers.length ?? 0, following: d?.follows.following.length ?? 0 };
  const followingIds = new Set(d?.follows.following.map((p) => p.id));
  const friendIds = new Set(d?.friends.friends.map((p) => p.id));
  const openMenu = (p: Person) => setMenu({ p, connected: friendIds.has(p.id), followed: followingIds.has(p.id) });

  return (
    <AccountPage title={S.title} load={load}>
      {d ? (
        <>
          <Pressable onPress={findPlayers} accessibilityRole="button" style={({ pressed }) => [st.search, pressed && st.pressed]}>
            <Ionicons name="search" size={18} color={ac.icon} />
            <AT size={15} color={ac.text2}>
              {S.search}
            </AT>
          </Pressable>
          <TabChips<Tab> tabs={(['friends', 'followers', 'following'] as const).map((k) => ({ key: k, label: S.tabs[k], count: counts[k] }))} value={tab} onChange={setTab} />

          {tab === 'friends' ? (
            <>
              {incoming.length + sent.length ? (
                <>
                  <SectionHead title={S.requests} />
                  <Card>
                    {incoming.map((p, i) => (
                      <PersonRow
                        key={p.id}
                        p={p}
                        last={i === incoming.length - 1 && !sent.length}
                        right={
                          <View style={st.two}>
                            <Btn label={S.accept} a11y={`${S.accept}, ${p.name}`} small disabled={!!busy} busy={busy === `a:${p.id}`} onPress={() => act(`a:${p.id}`, () => squads.respondFriendRequest(p.id, true), fill(S.connected, { name: p.name }))} />
                            <Btn label={S.decline} a11y={`${S.decline}, ${p.name}`} small kind="outline" disabled={!!busy} busy={busy === `d:${p.id}`} onPress={() => act(`d:${p.id}`, () => squads.respondFriendRequest(p.id, false))} />
                          </View>
                        }
                      />
                    ))}
                    {sent.map((p, i) => (
                      <PersonRow
                        key={p.id}
                        p={p}
                        sub={S.sent}
                        last={i === sent.length - 1}
                        right={<Btn label={S.cancel} a11y={`${S.cancel}, ${p.name}`} small kind="tint" disabled={!!busy} busy={busy === `c:${p.id}`} onPress={() => act(`c:${p.id}`, () => squads.cancelFriendRequest(p.id))} />}
                      />
                    ))}
                  </Card>
                </>
              ) : null}
              {d.friends.friends.length ? (
                <>
                  {incoming.length + sent.length ? <SectionHead title={S.connections} /> : null}
                  <People
                    list={d.friends.friends}
                    onMenu={openMenu}
                    right={(p) => (p.canMessage ? <Btn label={S.message} a11y={`${S.message}, ${p.name}`} small kind="tint" disabled={!!busy} busy={busy === `m:${p.id}`} onPress={() => message(p)} /> : null)}
                  />
                </>
              ) : incoming.length ? null : (
                <EmptyBlock icon="people-outline" title={S.empty} sub={S.emptySub} action={S.find} onAction={findPlayers} />
              )}
            </>
          ) : null}

          {tab === 'followers' ? (
            d.follows.followers.length ? (
              <People
                list={d.follows.followers}
                onMenu={openMenu}
                right={(p) =>
                  p.iFollow ? (
                    <Btn label={S.following} a11y={`${S.following}, ${p.name}`} small kind="outline" disabled={!!busy} onPress={() => unfollow(p)} />
                  ) : (
                    <Btn label={S.followBack} a11y={`${S.followBack}, ${p.name}`} small disabled={!!busy} busy={busy === `fb:${p.id}`} onPress={() => act(`fb:${p.id}`, () => squads.followPlayer(p.id))} />
                  )
                }
              />
            ) : (
              <EmptyBlock icon="people-outline" title={S.noFollowers} sub={S.followSub} />
            )
          ) : null}
          {tab === 'following' ? (
            d.follows.following.length ? (
              <People
                list={d.follows.following}
                onMenu={openMenu}
                right={(p) => <Btn label={S.following} a11y={`${S.following}, ${p.name}`} small kind="outline" disabled={!!busy} onPress={() => unfollow(p)} />}
              />
            ) : (
              <EmptyBlock icon="people-outline" title={S.noFollowing} sub={S.followSub} action={S.find} onAction={findPlayers} />
            )
          ) : null}

          <SectionHead title={S.whoTitle} />
          <Card>
            <SwitchRow title={S.publicProfile} sub={d.publicProfile ? S.publicOn : S.publicOff} value={d.publicProfile} onChange={setPublic} disabled={busy === 'public'} />
            <Row title={S.preview} sub={S.previewSub} onPress={() => router.push('/profile/public')} />
            <Row title={S.share} sub={d.publicProfile ? S.shareSub : S.shareOff} onPress={d.publicProfile ? share : undefined} last />
          </Card>

          <MenuSheet
            menu={menu}
            onClose={() => setMenu(null)}
            onOpen={(p) => openPlayer(p.id)}
            onRemove={remove}
            onUnfollow={unfollow}
            onBlock={block}
            onReport={setReport}
          />
          <ConfirmSheet ask={ask} onClose={() => setAsk(null)} />
          <ReportSheet person={report} onClose={() => setReport(null)} />
        </>
      ) : null}
    </AccountPage>
  );
}

const personLine = (p: Person) => [p.sports[0] ? sportLabel(p.sports[0].sport) : '', p.location.city].filter(Boolean).join(' · ');

function PersonRow({ p, sub, right, last }: { p: Person; sub?: string; right: React.ReactNode; last?: boolean }) {
  return <Row left={<UserBadge user={p} size={42} />} title={p.name} sub={sub ?? personLine(p)} onPress={() => openPlayer(p.id)} right={right ?? null} last={last} />;
}

function People<P extends Person>({ list, right, onMenu }: { list: P[]; right: (p: P) => React.ReactNode; onMenu: (p: P) => void }) {
  const { dict } = useT();
  const { shown, more } = useParts(list);
  return (
    <>
      <Card>
        {shown.map((p, i) => (
          <PersonRow
            key={p.id}
            p={p}
            last={i === shown.length - 1}
            right={
              <View style={st.two}>
                {right(p)}
                <Pressable onPress={() => onMenu(p)} accessibilityRole="button" accessibilityLabel={fill(dict.account.social.menuA11y, { name: p.name })} style={st.dots}>
                  <Ionicons name="ellipsis-horizontal" size={20} color={ac.navy} />
                </Pressable>
              </View>
            }
          />
        ))}
      </Card>
      <ShowMore more={more} />
    </>
  );
}

function MenuSheet({ menu, onClose, onOpen, onRemove, onUnfollow, onBlock, onReport }: { menu: Menu | null; onClose: () => void } & Record<'onOpen' | 'onRemove' | 'onUnfollow' | 'onBlock' | 'onReport', (p: Person) => void>) {
  const { dict } = useT();
  const S = dict.account.social;
  const [shown, setShown] = useState(menu);
  if (menu && menu !== shown) setShown(menu);
  if (!shown) return null;
  const items = [
    { label: S.openProfile, run: onOpen },
    ...(shown.connected ? [{ label: S.remove, run: onRemove }] : []),
    ...(shown.followed ? [{ label: S.unfollow, run: onUnfollow }] : []),
    { label: S.block, run: onBlock },
    { label: S.report, run: onReport },
  ];
  return (
    <BottomSheet visible={!!menu} onClose={onClose} title={shown.p.name} swipeToClose>
      {items.map((x, i) => (
        <Row
          key={x.label}
          title={x.label}
          onPress={() => {
            onClose();
            x.run(shown.p);
          }}
          last={i === items.length - 1}
        />
      ))}
    </BottomSheet>
  );
}

const NOTE_MAX = 300;
function ReportSheet({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const { dict } = useT();
  const S = dict.account.social;
  const toast = useToast();
  const [shown, setShown] = useState(person);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const { busy, run } = useBusy();
  if (person && person !== shown) {
    setShown(person);
    setReason(null);
    setNote('');
  }
  const send = () =>
    run('send', async () => {
      if (!shown || !reason) return;
      try {
        await squads.reportPlayer(shown.id, { reason, note: note.trim() || undefined });
        toast.show(S.reported);
        onClose();
      } catch (e) {
        toast.show(squadErrorText(e)); // keeps what was typed
      }
    });
  return (
    <BottomSheet visible={!!person} onClose={onClose} title={shown ? fill(S.reportTitle, { name: shown.name }) : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.form}>
        <AT size={14} color={ac.text2} lh={1.4}>
          {S.reportSub}
        </AT>
        <View style={st.chips} accessibilityRole="radiogroup">
          {REPORT_REASONS.map((r) => (
            <Chip key={r} label={S.reasons[r]} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </View>
        <AT size={14} w={700}>
          {S.reportNote}
        </AT>
        <TextInput value={note} onChangeText={setNote} maxLength={NOTE_MAX} multiline accessibilityLabel={S.reportNote} style={st.note} />
        <Btn label={S.sendReport} onPress={send} disabled={!reason} busy={!!busy} />
      </ScrollView>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  search: { minHeight: 48, borderRadius: 24, backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  pressed: { opacity: 0.75 },
  two: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dots: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 12, paddingBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { minHeight: 88, borderRadius: 14, borderWidth: 1, borderColor: ac.border, padding: 12, fontSize: 16, color: ac.navy, textAlignVertical: 'top' },
});
