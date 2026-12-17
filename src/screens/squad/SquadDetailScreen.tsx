import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { positionsFor, ROLE_LABEL, SQUAD_LIMITS, sportLabel, type SquadRole } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { Invitation, InviteLink, JoinRequest, SquadDetail, SquadMember } from '@/squad/types';
import { useToast } from '@/state/toast';
import { UserBadge } from '@/components/ui/UserBadge';
import { copyText, openChat, shareToWhatsApp, useSquadActions } from './actions';
import { memberLine, membersCaptainFirst, playerBadges } from './cards';
import { card, SquadCard } from './SquadCard';
import { Btn, Card, Crest, EmptyNote, ErrorNote, H, HeaderIcon, Label, Loading, locationLine, OptionSheet, Pill, SectionLabel, sq, Stat, Toggle, useSquadSession } from './kit';

/** Ask before destructive actions (window.confirm on web, where Alert has no buttons). */
function confirm(title: string, body: string, ok: string, run: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${body}`)) run();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: ok, style: 'destructive', onPress: run },
  ]);
}

const PREVIEW_MEMBERS = 4;

type Manage = { invites: Invitation[]; requests: JoinRequest[]; link: InviteLink | null };

export function SquadDetailScreen({ id }: { id: string }) {
  const dockSpace = useTabBarSpace();
  const toast = useToast();
  const { me } = useSquadSession();
  const [d, setD] = useState<SquadDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [m, setM] = useState<Manage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [memberSheet, setMemberSheet] = useState<SquadMember | null>(null);
  const [roleSheet, setRoleSheet] = useState<SquadMember | null>(null);
  const [posSheet, setPosSheet] = useState<SquadMember | null>(null);
  const [linkSheet, setLinkSheet] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const detail = await squads.getSquad(id);
      setD(detail);
      if (detail.can.manage || detail.can.invite) {
        const [inv, req, link] = await Promise.all([
          squads.listSquadInvitations(id, { pageSize: 50 }),
          detail.can.manage ? squads.listJoinRequests(id, { pageSize: 50 }) : Promise.resolve({ items: [] as JoinRequest[] }),
          squads.getActiveInviteLink(id),
        ]);
        setM({ invites: inv.items, requests: req.items, link });
      } else setM(null);
    } catch (e) {
      setError(squadErrorText(e));
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const actions = useSquadActions(() => void load());

  const act = useCallback(
    async (key: string, fn: () => Promise<unknown>, ok?: string, after?: () => void) => {
      setBusy(key);
      try {
        await fn();
        if (ok) toast.show(ok);
        if (after) after();
        else await load();
      } catch (e) {
        toast.show(squadErrorText(e));
        void load();
      } finally {
        setBusy(null);
      }
    },
    [toast, load],
  );

  if (!d)
    return (
      <View style={styles.root}>
        <Header d={null} />
        <View style={styles.body}>{error ? <ErrorNote text={error} onRetry={load} /> : <Loading />}</View>
      </View>
    );

  const admin = d.my.role === 'admin';
  const mine = d.my.status === 'member';
  const archived = d.status === 'archived';

  const leave = () =>
    confirm(
      `Leave ${d.name}?`,
      d.members === 1 ? 'You are the last member, so the squad will be archived.' : 'You lose access to the squad chat straight away.',
      'Leave',
      () => act('leave', () => squads.leaveSquad(d.id), `You left ${d.name}`, () => router.back()),
    );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: dockSpace }} style={styles.scroll}>
        <Header d={d} onShare={() => actions.share(d)} onEdit={d.can.manage ? () => router.push({ pathname: '/squad/[id]/edit', params: { id: d.id } }) : undefined} />
        <View style={styles.body}>
          {archived ? <ErrorNote text="This squad is archived: it has no members." /> : null}
          <Card style={styles.statsCard}>
            <Stat label="Points" value={d.points} />
            <Stat label="Matches" value={d.matches} />
            <Stat label="Wins" value={d.wins} />
            <Stat label="Rank" value={d.rank ? `#${d.rank}` : '–'} />
          </Card>
          <T size={11.5} color={sq.muted} style={styles.note}>
            Team stats count verified results only. Rank is among {sportLabel(d.sport)} squads.
          </T>

          <View style={styles.pills}>
            <Pill label={d.visibility === 'public' ? 'Public' : 'Private'} tone="navy" icon={d.visibility === 'public' ? 'globe-outline' : 'lock-closed'} />
            <Pill label={d.recruitment === 'open' ? 'Recruitment open' : 'Recruitment closed'} tone={d.recruitment === 'open' ? 'green' : 'grey'} />
            {d.lookingForPlayers ? <Pill label="Looking for players" tone="lime" /> : null}
            <Pill label={d.category} />
            {mine ? <Pill label={`You: ${ROLE_LABEL[d.my.role!]}`} tone="lime" /> : null}
          </View>

          {d.description ? (
            <T size={14} color={sq.text} lh={20} style={styles.desc}>
              {d.description}
            </T>
          ) : null}

          <Card style={styles.capCard}>
            <View style={styles.rowBetween}>
              <T size={14} w={800} color={sq.text}>
                {d.members}/{d.maxMembers} members
              </T>
              <T size={14} w={800} color={d.slots === 0 ? sq.red : sq.green}>
                {d.slots === 0 ? 'Full · 0 slots' : `${d.slots} slot${d.slots === 1 ? '' : 's'} open`}
              </T>
            </View>
            {d.slots === 0 ? (
              <T size={12.5} color={sq.muted}>
                Recruitment and join requests are off while the squad is full. They reopen when someone leaves.
              </T>
            ) : d.openPositions.length ? (
              <View style={styles.pills}>
                {d.openPositions.map((p) => (
                  <Pill key={p.position} label={`${p.position} · ${p.needed}`} tone="amber" />
                ))}
              </View>
            ) : (
              <T size={12.5} color={sq.muted}>
                Any position welcome.
              </T>
            )}
          </Card>

          {/* Primary actions for non-members */}
          {!mine && !archived ? (
            <View style={styles.actionsRow}>
              {d.my.status === 'invited' ? (
                <Btn flex label="You're invited: answer in My Squads" kind="navy" onPress={() => router.push({ pathname: '/players', params: { section: 'mine' } })} />
              ) : d.my.status === 'requested' ? (
                <Btn flex label="Request sent" kind="outline" disabled onPress={() => {}} />
              ) : d.visibility === 'private' ? (
                <Btn flex label="Invite only" kind="outline" disabled onPress={() => {}} />
              ) : (
                <Btn flex label={d.slots === 0 ? 'Squad full' : d.recruitment === 'closed' ? 'Not recruiting' : d.requiresApproval ? 'Request to join' : 'Join squad'} onPress={() => actions.request(d)} disabled={!d.can.requestToJoin} busy={actions.busy === `j:${d.id}`} />
              )}
              <Btn kind="outline" icon="chatbubble-outline" label="Message" onPress={() => actions.message(d)} disabled={d.visibility === 'private'} busy={actions.busy === `m:${d.id}`} />
            </View>
          ) : null}
          {mine && d.conversationId ? <Btn icon="chatbubbles" kind="navy" label="Open squad chat" onPress={() => openChat(d.conversationId!, d.name)} /> : null}

          {/* Manage */}
          {m && !archived ? (
            <>
              {d.can.manage ? (
                <Card style={styles.manage}>
                  <H size={15}>Recruitment</H>
                  <Toggle label="Recruitment open" hint={d.slots === 0 ? 'Closed automatically: the squad is full.' : undefined} value={d.recruitment === 'open'} disabled={d.slots === 0 || !!busy} onChange={(on) => act('rec', () => squads.updateSquad(d.id, { recruitment: on ? 'open' : 'closed' }))} />
                  <Toggle label="Looking for players" value={d.lookingForPlayers} disabled={d.slots === 0 || !!busy} onChange={(on) => act('look', () => squads.updateSquad(d.id, { lookingForPlayers: on }))} />
                  <Btn small kind="outline" icon="create-outline" label="Edit squad, positions, size" onPress={() => router.push({ pathname: '/squad/[id]/edit', params: { id: d.id } })} />
                </Card>
              ) : null}

              <SectionLabel right={<Btn small icon="person-add" label="Find players" onPress={() => router.push({ pathname: '/players', params: { section: 'players', sport: d.sport } })} />}>Invite</SectionLabel>
              <Card style={styles.manage}>
                <View style={styles.rowBetween}>
                  <T size={14.5} w={800} color={sq.text}>
                    Invite link
                  </T>
                  {m.link ? <Pill label={m.link.expiresAt ? `Expires ${new Date(m.link.expiresAt).toLocaleDateString()}` : 'No expiry'} /> : null}
                </View>
                {m.link ? (
                  <>
                    <T size={12.5} color={sq.muted} numberOfLines={1} selectable>
                      {m.link.url}
                    </T>
                    <T size={12} color={sq.muted}>
                      {m.link.usage.opens} opens · {m.link.usage.joins} joined · {m.link.usage.requests} requests · {m.link.usage.rejected} blocked
                      {m.link.maxUses ? ` · max ${m.link.maxUses}` : ''}
                      {m.link.requiresApproval ? ' · needs approval' : ''}
                    </T>
                    <View style={styles.actionsRow}>
                      <Btn small flex icon="logo-whatsapp" label="WhatsApp" onPress={() => shareToWhatsApp(`Join ${d.name} on Mera Maidaan: ${m.link!.url}`)} />
                      <Btn
                        small
                        flex
                        kind="outline"
                        icon="copy-outline"
                        label="Copy"
                        onPress={async () => {
                          await copyText(m.link!.url);
                          toast.show('Link copied');
                        }}
                      />
                      {d.can.manage ? <Btn small kind="danger" label="Revoke" onPress={() => confirm('Revoke this link?', 'Anyone holding it will no longer be able to use it.', 'Revoke', () => act('revoke', () => squads.revokeInviteLink(m.link!.id), 'Link revoked'))} busy={busy === 'revoke'} /> : null}
                    </View>
                  </>
                ) : (
                  <T size={12.5} color={sq.muted} lh={17}>
                    {d.can.manage ? 'Create a secure link to share on WhatsApp. It still respects capacity, the 5-squad limit and approval.' : 'No active link. Ask the admin to create one.'}
                  </T>
                )}
                {d.can.manage ? <Btn small kind={m.link ? 'ghost' : 'navy'} icon="link" label={m.link ? 'New link (revokes this one)' : 'Create invite link'} onPress={() => setLinkSheet(true)} /> : null}
              </Card>

              {m.requests.length > 0 && (
                <>
                  <SectionLabel>{`Join requests · ${m.requests.length}`}</SectionLabel>
                  {m.requests.map((r) => (
                    <Card key={r.id} style={[styles.manage, styles.inline]}>
                      <UserBadge user={r.user} size={38} />
                      <View style={styles.flex}>
                        <T size={14.5} w={800} color={sq.text} onPress={() => router.push({ pathname: '/squad/player/[id]', params: { id: r.user.id } })}>
                          {r.user.name}
                        </T>
                        <T size={12} color={sq.muted}>
                          {r.position ?? 'Any position'}
                          {r.via === 'link' ? ' · via link' : ''}
                        </T>
                      </View>
                      <Btn small kind="outline" label="Reject" onPress={() => act(`r:${r.id}`, () => squads.decideJoinRequest(r.id, false), 'Request rejected')} />
                      <Btn small label="Approve" onPress={() => act(`r:${r.id}`, () => squads.decideJoinRequest(r.id, true), `${r.user.name} joined`)} busy={busy === `r:${r.id}`} disabled={d.slots === 0} />
                    </Card>
                  ))}
                </>
              )}

              {m.invites.filter((i) => i.status === 'pending').length > 0 && (
                <>
                  <SectionLabel>Pending invitations</SectionLabel>
                  <T size={11.5} color={sq.muted} style={styles.note}>
                    Pending invitations don&apos;t take a slot. Only accepted players count.
                  </T>
                  {m.invites
                    .filter((i) => i.status === 'pending')
                    .map((i) => (
                      <Card key={i.id} style={[styles.manage, styles.inline]}>
                        <UserBadge user={i.invitee} size={36} />
                        <View style={styles.flex}>
                          <T size={14.5} w={800} color={sq.text}>
                            {i.invitee.name}
                          </T>
                          <T size={12} color={sq.muted}>
                            {i.position ?? 'Any position'} · expires {new Date(i.expiresAt).toLocaleDateString()}
                          </T>
                        </View>
                        <Btn small kind="outline" label="Cancel" onPress={() => act(`c:${i.id}`, () => squads.cancelInvitation(i.id), 'Invitation cancelled')} busy={busy === `c:${i.id}`} />
                      </Card>
                    ))}
                </>
              )}
            </>
          ) : null}

          {/* Members: the shared card. Captain view: Remove on each member, a star on the leaders. */}
          {d.memberList === null ? (
            <>
              <Label style={styles.section}>Captain &amp; members</Label>
              <EmptyNote title="Members are hidden" body="This is a private squad. Only members can see who's in it." />
            </>
          ) : (
            <>
              <View style={[styles.rowBetween, styles.section]}>
                <Label>{d.can.manage ? `Members · ${d.members}` : 'Captain & members'}</Label>
                <T size={12} w={500} color={card.muted}>
                  {d.members} / {d.maxMembers}
                </T>
              </View>
              {membersCaptainFirst(d.memberList)
                .slice(0, d.can.manage || showAll ? undefined : PREVIEW_MEMBERS)
                .map((mem, i) => {
                  const line = memberLine(mem, d.sport);
                  const self = mem.id === me?.id;
                  const leader = mem.role === 'admin' || mem.role === 'captain';
                  const openProfile = () => router.push({ pathname: '/squad/player/[id]', params: { id: mem.id } });
                  const manage = d.can.manage && !self ? () => setMemberSheet(mem) : undefined;
                  return (
                    <SquadCard
                      key={mem.id}
                      who={{ kind: 'person', user: mem }}
                      name={self ? `${mem.name} (you)` : mem.name}
                      badges={playerBadges(mem.sports)}
                      sub={line.sub}
                      status={line.status}
                      rank={i + 1}
                      wins={line.wins}
                      points={line.points}
                      onOpen={openProfile}
                      onLongPress={manage}
                      extraActions={manage ? [{ name: 'manage', label: `Manage ${mem.name}: role and position`, run: manage }] : undefined}
                      action={
                        !d.can.manage
                          ? undefined
                          : leader
                            ? { kind: 'captain', label: `${ROLE_LABEL[mem.role]}${self ? ' (you)' : ''}`, onPress: () => (manage ? manage() : toast.show(`You are the ${ROLE_LABEL[mem.role].toLowerCase()}`)) }
                            : {
                                kind: 'remove',
                                label: `Remove ${mem.name}`,
                                busy: busy === `rm:${mem.id}`,
                                onPress: () => confirm(`Remove ${mem.name}?`, 'They lose access to the squad chat straight away.', 'Remove', () => act(`rm:${mem.id}`, () => squads.removeMember(d.id, mem.id), `${mem.name} removed from the squad`)),
                              }
                      }
                    />
                  );
                })}
              {!d.can.manage && !showAll && d.memberList.length > PREVIEW_MEMBERS ? (
                <Pressable onPress={() => setShowAll(true)} accessibilityRole="button" accessibilityLabel={`Show ${d.memberList.length - PREVIEW_MEMBERS} more members`} style={styles.more}>
                  <T size={13} w={600} color={card.muted} align="center">
                    + {d.memberList.length - PREVIEW_MEMBERS} more members
                  </T>
                </Pressable>
              ) : null}
              {d.can.manage ? (
                <T size={12} w={500} color={card.muted} align="center">
                  Press and hold a member to change their role or position.
                </T>
              ) : null}
            </>
          )}

          {mine && !archived ? (
            <View style={styles.danger}>
              <Btn kind="outline" icon="swap-horizontal" label="Change my position" onPress={() => setPosSheet(d.memberList?.find((x) => x.id === me?.id) ?? null)} />
              {admin && d.members > 1 ? (
                <T size={12} color={sq.muted} align="center">
                  You&apos;re the admin. Make someone else admin (press and hold a member) before you leave.
                </T>
              ) : null}
              <Btn kind="danger" icon="exit-outline" label="Leave squad" onPress={leave} disabled={!d.can.leave} busy={busy === 'leave'} />
              {admin ? <Btn kind="ghost" label="Archive squad" onPress={() => confirm(`Archive ${d.name}?`, 'All members are removed, the chat closes and invite links stop working.', 'Archive', () => act('arch', () => squads.archiveSquad(d.id), 'Squad archived', () => router.back()))} /> : null}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Member management */}
      <BottomSheet visible={!!memberSheet} onClose={() => setMemberSheet(null)} title={memberSheet?.name}>
        {memberSheet && (
          <View style={styles.sheet}>
            <Btn kind="outline" icon="person-outline" label="View profile" onPress={() => (setMemberSheet(null), router.push({ pathname: '/squad/player/[id]', params: { id: memberSheet.id } }))} />
            {admin ? <Btn kind="outline" icon="ribbon-outline" label={`Role: ${ROLE_LABEL[memberSheet.role]}`} onPress={() => (setRoleSheet(memberSheet), setMemberSheet(null))} /> : null}
            <Btn kind="outline" icon="football-outline" label={`Position: ${memberSheet.position ?? 'not set'}`} onPress={() => (setPosSheet(memberSheet), setMemberSheet(null))} />
            {admin ? (
              <Btn
                kind="navy"
                icon="key-outline"
                label="Make admin"
                onPress={() => {
                  const target = memberSheet;
                  setMemberSheet(null);
                  confirm(`Make ${target.name} admin?`, 'There is one admin per squad. You become a player.', 'Make admin', () => act('ta', () => squads.transferAdmin(d.id, target.id), `${target.name} is now the admin`));
                }}
              />
            ) : null}
            {memberSheet.role !== 'admin' ? (
              <Btn
                kind="danger"
                icon="person-remove-outline"
                label="Remove from squad"
                onPress={() => {
                  const target = memberSheet;
                  setMemberSheet(null);
                  confirm(`Remove ${target.name}?`, 'They lose access to the squad chat straight away.', 'Remove', () => act('rm', () => squads.removeMember(d.id, target.id), `${target.name} removed`));
                }}
              />
            ) : null}
          </View>
        )}
      </BottomSheet>
      <OptionSheet<SquadRole>
        visible={!!roleSheet}
        title={roleSheet ? `${roleSheet.name}'s role` : ''}
        value={roleSheet?.role ?? 'player'}
        onClose={() => setRoleSheet(null)}
        options={(['captain', 'vice_captain', 'player'] as const).map((r) => ({ label: ROLE_LABEL[r], v: r, hint: r === 'captain' ? 'One captain per squad: the current one becomes a player.' : undefined }))}
        onPick={(role) => roleSheet && act('role', () => squads.setMemberRole(d.id, roleSheet.id, role), `${roleSheet.name} is now ${ROLE_LABEL[role]}`)}
      />
      <OptionSheet<string | null>
        visible={!!posSheet}
        title={posSheet ? `${posSheet.id === me?.id ? 'Your' : `${posSheet.name}'s`} position` : ''}
        value={posSheet?.position ?? null}
        onClose={() => setPosSheet(null)}
        options={[{ label: 'No position', v: null }, ...positionsFor(d.sport).map((p) => ({ label: p, v: p as string | null }))]}
        onPick={(position) => posSheet && act('pos', () => squads.setMemberPosition(d.id, posSheet.id, position), 'Position updated')}
      />
      <LinkSheet visible={linkSheet} d={d} onClose={() => setLinkSheet(false)} onCreate={(input) => act('link', () => squads.createInviteLink(d.id, input), 'New invite link ready')} />
      {actions.positionsSheet}
      <AppDock />
    </View>
  );
}

function Header({ d, onShare, onEdit }: { d: SquadDetail | null; onShare?: () => void; onEdit?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <View style={styles.rowBetween}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/players'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.round}>
          <Ionicons name="chevron-back" size={22} color={sq.white} />
        </Pressable>
        <View style={styles.inlineGap}>
          {onEdit ? <HeaderIcon icon="create-outline" label="Edit squad" onPress={onEdit} /> : null}
          {onShare ? <HeaderIcon icon="share-social-outline" label="Share squad" onPress={onShare} /> : null}
        </View>
      </View>
      {d ? (
        <View style={styles.hero}>
          <Crest name={d.name} initials={d.initials} color={d.color} logo={d.logo} size={68} />
          <View style={styles.flex}>
            <H size={26} color={sq.white}>
              {d.name}
            </H>
            <T size={13} w={600} color={sq.mutedOnNavy}>
              {sportLabel(d.sport)} · {locationLine(d.location)}
            </T>
            <T size={13} w={600} color={sq.mutedOnNavy}>
              Captain: {d.captain?.name ?? '—'}
            </T>
          </View>
        </View>
      ) : (
        <View style={styles.heroBlank} />
      )}
    </View>
  );
}

function LinkSheet({ visible, d, onClose, onCreate }: { visible: boolean; d: SquadDetail; onClose: () => void; onCreate: (i: { expiresInDays: number | null; maxUses: number | null; requiresApproval: boolean }) => void }) {
  const [days, setDays] = useState<number | null>(7);
  const [maxUses, setMaxUses] = useState<number | null>(null);
  const [approval, setApproval] = useState(d.requiresApproval);
  const forced = d.visibility === 'private';
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Create invite link">
      <View style={styles.sheet}>
        <T size={13} w={800} color={sq.text} upper em={0.06}>
          Expires
        </T>
        <View style={styles.pills}>
          {SQUAD_LIMITS.linkExpiryChoicesDays.map((n) => (
            <Pressable key={String(n)} onPress={() => setDays(n)} style={[styles.choice, days === n && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: days === n }}>
              <T size={13} w={800} color={sq.text}>
                {n === null ? 'Never' : n === 1 ? '1 day' : `${n} days`}
              </T>
            </Pressable>
          ))}
        </View>
        <T size={13} w={800} color={sq.text} upper em={0.06}>
          Max uses
        </T>
        <View style={styles.pills}>
          {[null, 1, 5, 10, 25].map((n) => (
            <Pressable key={String(n)} onPress={() => setMaxUses(n)} style={[styles.choice, maxUses === n && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: maxUses === n }}>
              <T size={13} w={800} color={sq.text}>
                {n === null ? 'Unlimited' : n}
              </T>
            </Pressable>
          ))}
        </View>
        <Toggle label="Admin approves each join" hint={forced ? 'Always on for private squads: a link only sends a request.' : undefined} value={forced || approval} disabled={forced} onChange={setApproval} />
        <T size={12} color={sq.muted} lh={17}>
          Creating a new link revokes the old one. Links never bypass capacity, the 5-squad limit, privacy or duplicate checks.
        </T>
        <Btn
          label="Create link"
          onPress={() => {
            onClose();
            onCreate({ expiresInDays: days, maxUses, requiresApproval: forced || approval });
          }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  scroll: { backgroundColor: sq.page },
  flex: { flex: 1 },
  header: { backgroundColor: sq.navy, paddingHorizontal: 18, paddingBottom: 40 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: sq.white12, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  heroBlank: { height: 80 },
  inlineGap: { flexDirection: 'row', gap: 8 },
  body: { backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, padding: 18, gap: 10 },
  statsCard: { flexDirection: 'row', paddingVertical: 12 },
  note: { marginTop: -4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  desc: { marginTop: 2 },
  capCard: { gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  manage: { gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  danger: { gap: 10, marginTop: 18 },
  section: { marginTop: 12 },
  more: { minHeight: 44, justifyContent: 'center' },
  sheet: { gap: 10, paddingBottom: 8 },
  choice: { height: 36, paddingHorizontal: 12, borderRadius: sq.radius, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, justifyContent: 'center' },
  choiceOn: { backgroundColor: sq.lime, borderColor: sq.lime },
});
