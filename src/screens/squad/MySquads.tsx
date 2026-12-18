import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { UserBadge } from '@/components/ui/UserBadge';
import { ROLE_LABEL, sportLabel } from '@/config/squad';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { FriendCard, FriendLists, MySquadsOverview } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { usePlayerActions } from './actions';
import { playerBadges, squadBadges } from './cards';
import { BLOCK_GAP, EmptyNote, ErrorNote, Label, LIMIT_MESSAGE, Loading, page, PAGE_PAD, pageBottom, sq, SquadTop, useFromTop } from './kit';
import { card, SquadCard, SquadCrest } from './SquadCard';

export type MineTab = 'squads' | 'players';
const AMBER = '#B45309';

const openPlayer = (id: string) => router.push({ pathname: '/squad/player/[id]', params: { id } });
const openSquad = (id: string) => router.push({ pathname: '/squad/[id]', params: { id } });
const placeLine = (f: FriendCard) => [sportLabel(f.sport.sport), f.sport.position, f.location.city].filter(Boolean).join(' · ');

/**
 * My Squads, with two inner tabs under a switch:
 * Squads (invitations first, then my squads) and Players (connection requests, requests sent, my players).
 * The page's top part and the switch scroll with each tab's list.
 */
export function MySquads({
  pageTop,
  on,
  data,
  friends,
  error,
  reload,
  isGuest,
  tab,
  onTab,
  onFindPlayers,
}: {
  pageTop: ReactNode;
  on: boolean;
  data: MySquadsOverview | null;
  friends: FriendLists | null;
  error: string | null;
  reload: () => void;
  isGuest: boolean;
  tab: MineTab;
  onTab: (t: MineTab) => void;
  onFindPlayers: () => void;
}) {
  const { requireAuth } = useLoginGate();
  const dock = useTabBarSpace();

  if (isGuest)
    return (
      <ScrollView contentContainerStyle={[page.content, page.stack, pageBottom(dock)]} showsVerticalScrollIndicator={false}>
        <SquadTop>{pageTop}</SquadTop>
        <EmptyNote title="Your squads live here" body="Sign in to create a squad, answer invitations and manage your team." action="Sign in" onAction={() => requireAuth('squad')} />
      </ScrollView>
    );

  const top = (
    <SquadTop>
      {pageTop}
      <InnerTabs value={tab} onChange={onTab} squads={data?.limits.squads ?? null} players={friends?.friends.length ?? null} playersDot={(friends?.incoming.length ?? 0) > 0} />
    </SquadTop>
  );
  return (
    <View style={styles.root}>
      <View style={styles.root}>
        <View style={[StyleSheet.absoluteFill, tab !== 'squads' && styles.hidden]} pointerEvents={tab === 'squads' ? 'auto' : 'none'} aria-hidden={tab !== 'squads'}>
          <SquadsTab top={top} on={on && tab === 'squads'} data={data} error={error} reload={reload} />
        </View>
        <View style={[StyleSheet.absoluteFill, tab !== 'players' && styles.hidden]} pointerEvents={tab === 'players' ? 'auto' : 'none'} aria-hidden={tab !== 'players'}>
          <PlayersTab top={top} on={on && tab === 'players'} friends={friends} mySports={data?.mySports.map((x) => x.sport) ?? []} error={error} reload={reload} onFindPlayers={onFindPlayers} />
        </View>
      </View>
    </View>
  );
}

/** "Squads {n}" | "Players {n}": grey track, navy pill on the selected half. Same place and size on both tabs. */
function InnerTabs({
  value,
  onChange,
  squads: nSquads,
  players,
  playersDot,
}: {
  value: MineTab;
  onChange: (t: MineTab) => void;
  squads: number | null;
  players: number | null;
  playersDot: boolean;
}) {
  const items: { v: MineTab; label: string; n: number | null; dot?: boolean }[] = [
    { v: 'squads', label: 'Squads', n: nSquads },
    { v: 'players', label: 'Players', n: players, dot: playersDot },
  ];
  return (
    <View style={styles.switchWrap}>
      <View style={styles.track} accessibilityRole="tablist" accessibilityLabel="My Squads sections">
        {items.map((it) => {
          const on = it.v === value;
          return (
            <Pressable
              key={it.v}
              onPress={() => {
                if (on) return;
                select();
                onChange(it.v);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              aria-selected={on}
              accessibilityLabel={`${it.label}${it.n === null ? '' : `, ${it.n}`}${it.dot ? ', new requests' : ''}`}
              style={[styles.opt, on && styles.optOn]}
            >
              <T size={15} w={800} color={on ? sq.white : sq.navy} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {it.label}
              </T>
              {it.n !== null ? (
                <View style={[styles.count, { backgroundColor: on ? card.lime : '#DCE2EE' }]}>
                  <T size={12} w={800} color={sq.navy} maxFontSizeMultiplier={1.2}>
                    {it.n}
                  </T>
                  {it.dot ? <View style={[styles.dot, { borderColor: on ? sq.navy : '#EEF1F8' }]} /> : null}
                </View>
              ) : it.dot ? (
                <View style={[styles.dot, styles.dotInline]} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Runs an action with a busy key and a toast, then reloads My Squads. */
function useAct(reload: () => void) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const act = useCallback(
    async (key: string, fn: () => Promise<unknown>, ok: string) => {
      setBusy(key);
      try {
        await fn();
        toast.show(ok);
      } catch (e) {
        toast.show(squadErrorText(e));
      } finally {
        setBusy(null);
        reload();
      }
    },
    [toast, reload],
  );
  return { busy, act, toast };
}

function SquadsTab({ top, on, data, error, reload }: { top: ReactNode; on: boolean; data: MySquadsOverview | null; error: string | null; reload: () => void }) {
  const dockSpace = useTabBarSpace();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useFromTop(on, () => list.current?.scrollTo({ y: 0, animated: false }));
  const { busy, act, toast } = useAct(reload);
  const atLimit = !!data && data.limits.squads >= data.limits.maxSquads;
  return (
    <ScrollView ref={list} contentContainerStyle={[page.content, pageBottom(dockSpace)]} showsVerticalScrollIndicator={false}>
      <View style={page.stack}>
        {top}
        {error ? (
          <ErrorNote text={error} onRetry={reload} />
        ) : !data ? (
          <Loading />
        ) : (
          <>
            {data.invitations.length > 0 ? (
              <>
                <Label>{`Invitations · ${data.invitations.length}`}</Label>
                <View style={page.rows}>
                  {data.invitations.map((i) => (
                    <TwoButtonRow
                      key={i.id}
                      lead={<SquadCrest name={i.squad.name} initials={i.squad.initials} color={i.squad.color} logo={i.squad.logo} size={44} />}
                      title={`${i.squad.name} invited you`}
                      sub={`${sportLabel(i.squad.sport)} · ${i.position ?? 'Player'}`}
                      onOpen={() => openSquad(i.squad.id)}
                      noLabel={`Decline ${i.squad.name}`}
                      yesLabel={`Accept ${i.squad.name}`}
                      busy={busy === `i:${i.id}`}
                      onNo={() => act(`i:${i.id}`, () => squads.respondInvitation(i.id, false), 'Invitation declined')}
                      onYes={() => (atLimit ? toast.show(LIMIT_MESSAGE) : act(`i:${i.id}`, () => squads.respondInvitation(i.id, true), `You joined ${i.squad.name}`))}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {data.outgoing.length > 0 ? (
              <>
                <Label>{`Join requests sent · ${data.outgoing.length}`}</Label>
                <View style={page.rows}>
                  {data.outgoing.map((r) => (
                    <TwoButtonRow
                      key={r.id}
                      lead={
                        <View style={styles.pending}>
                          <Ionicons name="time-outline" size={20} color={AMBER} />
                        </View>
                      }
                      title={r.squadName}
                      sub={`Waiting for the captain${r.position ? ` · ${r.position}` : ''}`}
                      noLabel={`Cancel request to ${r.squadName}`}
                      busy={busy === `o:${r.id}`}
                      onNo={() => act(`o:${r.id}`, () => squads.cancelJoinRequest(r.id), 'Request cancelled')}
                    />
                  ))}
                </View>
              </>
            ) : null}

            <Label>{`My squads · ${data.limits.squads} of ${data.limits.maxSquads} squads used`}</Label>
            <View style={page.rows}>
              {data.squads.length === 0 ? (
                <EmptyNote title="You're not in a squad yet" body="Create one above, or find a squad in Explore Teams and ask to join." />
              ) : (
                data.squads.map((s) => {
                  const lead = s.my.role === 'admin' || s.my.role === 'captain';
                  const waiting = lead ? data.requests.filter((r) => r.squadId === s.id).length : 0;
                  const status = waiting
                    ? { text: `${waiting} join request${waiting === 1 ? '' : 's'}`, color: card.red }
                    : s.slots === 0
                      ? { text: `Full · ${s.members}/${s.maxMembers}`, color: card.grey }
                      : s.lookingForPlayers
                        ? { text: `Looking for ${s.slots} player${s.slots === 1 ? '' : 's'}`, color: card.green }
                        : { text: s.position ? `You play ${s.position}` : 'Any position', color: card.muted };
                  return (
                    <SquadCard
                      key={s.id}
                      who={{ kind: 'squad', name: s.name, initials: s.initials, color: s.color, logo: s.logo }}
                      name={s.name}
                      badges={squadBadges(s)}
                      sub={`${ROLE_LABEL[s.my.role!]} · ${s.members}/${s.maxMembers} members`}
                      status={status}
                      wins={s.wins}
                      points={s.points}
                      onOpen={() => openSquad(s.id)}
                      openLabel={`Open ${s.name}, ${sportLabel(s.sport)}, you are ${ROLE_LABEL[s.my.role!].toLowerCase()}`}
                      action={{ kind: 'open', label: `Open ${s.name}`, onPress: () => openSquad(s.id) }}
                    />
                  );
                })
              )}
            </View>

            <T size={12} w={500} color={card.muted} align="center">
              You can be in up to {data.limits.maxSquads} squads across all sports and roles.
            </T>
          </>
        )}
      </View>
    </ScrollView>
  );
}

/** "Plays for {squad}": the squad that shares one of my sports first, then "+n" for the rest. */
function playsFor(f: FriendCard, mySports: string[]) {
  if (f.squads.length === 0) return { text: 'No squad yet', color: card.grey };
  const first = f.squads.find((x) => mySports.includes(x.sport)) ?? f.squads[0]!;
  const more = f.squads.length - 1;
  return { text: `Plays for ${first.name}${more > 0 ? ` +${more}` : ''}`, color: card.green };
}

function PlayersTab({
  top,
  on,
  friends,
  mySports,
  error,
  reload,
  onFindPlayers,
}: {
  top: ReactNode;
  on: boolean;
  friends: FriendLists | null;
  mySports: string[];
  error: string | null;
  reload: () => void;
  onFindPlayers: () => void;
}) {
  const dockSpace = useTabBarSpace();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useFromTop(on, () => list.current?.scrollTo({ y: 0, animated: false }));
  const { busy, act } = useAct(reload);
  const actions = usePlayerActions(reload);
  const empty = !!friends && friends.incoming.length + friends.sent.length + friends.friends.length === 0;
  return (
    <ScrollView ref={list} contentContainerStyle={[page.content, pageBottom(dockSpace)]} showsVerticalScrollIndicator={false}>
      <View style={page.stack}>
        {top}
        {error ? (
          <ErrorNote text={error} onRetry={reload} />
        ) : !friends ? (
          <Loading />
        ) : empty ? (
          <EmptyNote title="No players yet" body="Connect with players in Find Players and they show up here." action="Find players" onAction={onFindPlayers} />
        ) : (
          <>
            {friends.incoming.length > 0 ? (
              <>
                <Label>{`Requests · ${friends.incoming.length}`}</Label>
                <View style={page.rows}>
                  {friends.incoming.map((f) => (
                    <TwoButtonRow
                      key={f.id}
                      lead={<UserBadge user={f} size={44} />}
                      title={`${f.name} wants to connect`}
                      sub={placeLine(f)}
                      onOpen={() => openPlayer(f.id)}
                      openLabel={`Open ${f.name}'s profile`}
                      noLabel={`Decline ${f.name}`}
                      yesLabel={`Accept ${f.name}`}
                      busy={busy === `fr:${f.id}`}
                      onNo={() => act(`fr:${f.id}`, () => squads.respondFriendRequest(f.id, false), 'Request declined')}
                      onYes={() => act(`fr:${f.id}`, () => squads.respondFriendRequest(f.id, true), `You and ${f.name} are connected`)}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {friends.sent.length > 0 ? (
              <>
                <Label>{`Requests sent · ${friends.sent.length}`}</Label>
                <View style={page.rows}>
                  {friends.sent.map((f) => (
                    <SquadCard
                      key={f.id}
                      who={{ kind: 'person', user: f }}
                      name={f.name}
                      badges={playerBadges(f.sports)}
                      sub={placeLine(f)}
                      status={{ text: 'Waiting for them to accept', color: AMBER }}
                      wins={f.sport.wins}
                      points={f.sport.points}
                      onOpen={() => openPlayer(f.id)}
                      action={{
                        kind: 'sent',
                        label: 'Request sent. Tap to cancel',
                        busy: busy === `fs:${f.id}`,
                        onPress: () => act(`fs:${f.id}`, () => squads.cancelFriendRequest(f.id), 'Request cancelled'),
                      }}
                    />
                  ))}
                </View>
              </>
            ) : null}

            <View style={styles.headRow}>
              <Label>{`My players · ${friends.friends.length}`}</Label>
              <Pressable onPress={onFindPlayers} accessibilityRole="button" accessibilityLabel="Find players" style={styles.link}>
                <T size={14} w={800} color="#2350B8">
                  + Find players
                </T>
              </Pressable>
            </View>
            <View style={page.rows}>
              {friends.friends.length === 0 ? (
                <T size={13} w={500} color={card.muted}>
                  No connections yet.
                </T>
              ) : (
                friends.friends.map((f) => (
                  <SquadCard
                    key={f.id}
                    who={{ kind: 'person', user: f }}
                    name={f.name}
                    badges={playerBadges(f.sports)}
                    sub={placeLine(f)}
                    status={playsFor(f, mySports)}
                    wins={f.sport.wins}
                    points={f.sport.points}
                    onOpen={() => openPlayer(f.id)}
                    action={{ kind: 'message', label: `Message ${f.name}`, busy: actions.busy === `m:${f.id}`, onPress: () => actions.message(f) }}
                  />
                ))
              )}
            </View>

            <T size={12} w={500} color={card.muted} align="center">
              Players you connected with in Find Players. Connecting doesn&apos;t add them to a squad: invite them from a squad.
            </T>
          </>
        )}
      </View>
    </ScrollView>
  );
}

/** Invitation-style card (same shape as SquadCard): crest or badge · title/sub · grey ✕ and navy ✓ (38 pt circles, 46 pt tap areas). */
function TwoButtonRow({
  lead,
  title,
  sub,
  onOpen,
  openLabel,
  noLabel,
  yesLabel,
  onNo,
  onYes,
  busy,
}: {
  lead: React.ReactNode;
  title: string;
  sub: string;
  onOpen?: () => void;
  openLabel?: string;
  noLabel: string;
  yesLabel?: string;
  onNo: () => void;
  onYes?: () => void;
  busy?: boolean;
}) {
  const text = (
    <View style={styles.flex}>
      <T size={15} w={700} color={card.ink} numberOfLines={2}>
        {title}
      </T>
      <T size={13} w={500} color={card.muted} numberOfLines={1}>
        {sub}
      </T>
    </View>
  );
  return (
    <View style={styles.row}>
      {onOpen ? (
        <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={openLabel ?? `Open ${title}`} style={styles.rowOpen}>
          {lead}
          {text}
        </Pressable>
      ) : (
        <View style={styles.rowOpen}>
          {lead}
          {text}
        </View>
      )}
      {busy ? (
        <ActivityIndicator color={sq.navy} />
      ) : (
        <>
          <Pressable onPress={onNo} accessibilityRole="button" accessibilityLabel={noLabel} hitSlop={4} style={[styles.round, styles.no]}>
            <Ionicons name="close" size={18} color={card.ink} />
          </Pressable>
          {onYes ? (
            <Pressable onPress={onYes} accessibilityRole="button" accessibilityLabel={yesLabel} hitSlop={4} style={[styles.round, styles.yes]}>
              <Ionicons name="checkmark" size={18} color={card.lime} />
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { opacity: 0 },
  flex: { flex: 1, minWidth: 0 },
  // The switch: one block gap under the tab boxes, fixed above both inner tabs.
  switchWrap: { paddingHorizontal: PAGE_PAD, paddingTop: BLOCK_GAP },
  track: { flexDirection: 'row', height: 52, padding: 4, borderRadius: 26, backgroundColor: '#EEF1F8' },
  opt: { flex: 1, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  optOn: { backgroundColor: sq.navy },
  count: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  // Red dot on the count bubble's corner: Players has requests waiting.
  dot: { position: 'absolute', top: -3, right: -3, width: 10, height: 10, borderRadius: 5, backgroundColor: card.red, borderWidth: 1.5, borderColor: '#EEF1F8' },
  dotInline: { position: 'relative', top: 0, right: 0 },
  // Label + "+ Find players": the 44 pt link must not add height to the block gap.
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -14 },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingLeft: 8 },
  // Same card look as SquadCard (radius, border, shadow, padding).
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: sq.white,
    borderWidth: 1,
    borderColor: card.border,
    boxShadow: '0px 2px 8px rgba(10,20,51,0.05)',
  },
  rowOpen: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  round: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  no: { backgroundColor: '#ECEFF5' },
  yes: { backgroundColor: sq.navy },
  pending: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' },
});
