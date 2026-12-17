import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { clock, fill, shortDate, sportName, verifyText, whenText } from '@/account/format';
import { ACCOUNT_PHASE, managementRows, pickRole, roleRows, rowTag, todoCount, type AccountOverview, type AccountRole, type RowId, type StatId } from '@/account/model';
import { counts, dayEntry, dayKey, matchDays, nextMatch, reportFor, sinceThen, type DayKey } from '@/account/report';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { useT } from '@/i18n';
import { loadAccount, loadLastRole, saveLastRole, type AccountLoad } from '@/services/account';
import { useNotificationCenter } from '@/services/notifyCenter';
import { refreshSupportUnread, useSupportUnread } from '@/services/support';
import { useSession, type MockUser } from '@/state/session';
import { ac } from '@/theme';
import { LogoutDialog, RoleSheet } from './AccountDialogs';
import { AT } from './AccountText';
import { CalendarDialog, ReportBox, WeekStrip } from './DateReport';
import { AccountRow, ExpandCard } from './ExpandCard';
import { OfflineNote } from './kit';
import { MyAvatar } from './MyAvatar';
import { PhotoSheet } from './PhotoSheet';
import { PlayerVisual } from './PlayerVisual';
import { ConfirmSheet } from './pageParts';
import { ShareReportDialog } from './ShareReport';
import { StatCards } from './StatCards';

type RNView = ComponentRef<typeof View>;

type Icon = ComponentProps<typeof Ionicons>['name'];

const ROW_ICON: Record<RowId, Icon> = {
  management: 'clipboard-outline',
  organisers: 'business-outline',
  assigned: 'flag-outline',
  details: 'person-outline',
  sports: 'football-outline',
  tournaments: 'trophy-outline',
  matches: 'calendar-outline',
  performance: 'stats-chart-outline',
  teams: 'people-outline',
  awards: 'medal-outline',
  challenges: 'flash-outline',
  social: 'person-add-outline',
  notifications: 'notifications-outline',
  payments: 'card-outline',
  settings: 'settings-outline',
  help: 'help-circle-outline',
};
const ROW_HREF: Partial<Record<RowId, Href>> = {
  management: '/organise',
  organisers: '/profile/organisers',
  details: '/profile/details',
  sports: '/profile/sports',
  tournaments: '/profile/tournaments',
  matches: '/profile/matches',
  performance: '/profile/performance',
  teams: '/profile/teams',
  awards: '/profile/awards',
  challenges: '/profile/challenges',
  social: '/profile/social',
  payments: '/profile/payments',
  notifications: '/notifications',
  settings: '/profile/settings',
  help: '/support',
};
const ROLE_ICON: Record<AccountRole, Icon> = { player: 'person-outline', organiser: 'clipboard-outline', referee: 'flag-outline' };

/** Both expandable cards start closed and keep their state while the app is open (coming back from a page included). */
const expanded = { role: false, manage: false };


/** Return screen-reader focus to the control that opened a pop-up. */
const focusBack = (ref: React.RefObject<RNView | null>) =>
  setTimeout(() => {
    const el = ref.current;
    if (!el) return;
    if (Platform.OS === 'web') {
      (el as unknown as { focus?: () => void }).focus?.();
      return;
    }
    const node = findNodeHandle(el);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, 350);

/** /profile for a signed-in player: My Account. */
export function AccountScreen({ user }: { user: MockUser }) {
  const insets = useSafeAreaInsets();
  const [load, setLoad] = useState<AccountLoad | null>(null);
  const [failed, setFailed] = useState<'offline' | 'error' | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [today, setToday] = useState<DayKey>(() => dayKey(new Date()));
  const [selected, setSelected] = useState<DayKey>(today);
  const [remembered, setRemembered] = useState<AccountRole | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [outOpen, setOutOpen] = useState(false);
  const [openRole, setOpenRole] = useState(expanded.role);
  const [openManage, setOpenManage] = useState(expanded.manage);
  const { resetOnboarding } = useSession();
  // Same as the old Profile "Sign out": back to the splash and onboarding, as on a fresh install.
  const logOut = () => {
    resetOnboarding();
    router.dismissAll();
    router.replace('/');
  };
  const monthRef = useRef<RNView>(null);
  const nameRef = useRef<RNView>(null);
  const outRef = useRef<RNView>(null);

  const userKey = `${user.id}|${user.name}|${user.photo ?? ''}|${user.sports.map((s) => s.sport).join(',')}`;
  const fetch = useCallback(async () => {
    try {
      const r = await loadAccount({ ...user, sports: user.sports });
      setLoad(r);
      setFailed(null);
    } catch (e) {
      setFailed(e instanceof Error && e.name === 'OfflineError' ? 'offline' : 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey]);
  useFocusEffect(
    useCallback(() => {
      // The local day can change while the app is open: today's totals follow it.
      const now = dayKey(new Date());
      setToday((prev) => {
        if (prev !== now) setSelected((s) => (s === prev ? now : s));
        return now;
      });
      fetch();
      refreshSupportUnread();
    }, [fetch]),
  );
  useEffect(() => {
    loadLastRole().then(setRemembered);
  }, []);
  const refresh = async () => {
    setRefreshing(true);
    await fetch();
    setRefreshing(false);
  };

  const a = load?.data;
  if (!a) {
    return (
      <Page insets={insets} refreshing={refreshing} onRefresh={refresh}>
        {failed ? <LoadError kind={failed} onRetry={fetch} /> : <AccountSkeleton />}
      </Page>
    );
  }
  const role = pickRole(a.roles, remembered);
  const setRole = (r: AccountRole) => {
    setRemembered(r);
    saveLastRole(r);
    setRoleOpen(false);
    focusBack(nameRef);
  };
  return (
    <Page insets={insets} refreshing={refreshing} onRefresh={refresh}>
      {load.stale ? <OfflineNote savedAt={load.savedAt} /> : null}
      <Main
        user={user}
        a={a}
        role={role}
        today={today}
        selected={selected}
        setSelected={setSelected}
        openRole={openRole}
        openManage={openManage}
        toggleRole={() => {
          expanded.role = !openRole;
          setOpenRole(!openRole);
        }}
        toggleManage={() => {
          expanded.manage = !openManage;
          setOpenManage(!openManage);
        }}
        onCalendar={() => setCalOpen(true)}
        onRoles={() => setRoleOpen(true)}
        onLogout={() => setOutOpen(true)}
        monthRef={monthRef}
        nameRef={nameRef}
        outRef={outRef}
        calOpen={calOpen}
        closeCalendar={() => {
          setCalOpen(false);
          focusBack(monthRef);
        }}
      />
      <RoleSheet
        open={roleOpen}
        roles={a.roles}
        role={role}
        onPick={setRole}
        onClose={() => {
          setRoleOpen(false);
          focusBack(nameRef);
        }}
      />
      <LogoutDialog
        open={outOpen}
        onStay={() => {
          setOutOpen(false);
          focusBack(outRef);
        }}
        onLogout={() => {
          setOutOpen(false);
          logOut();
        }}
      />
    </Page>
  );
}

function Page({ insets, refreshing, onRefresh, children }: { insets: { top: number; bottom: number }; refreshing: boolean; onRefresh: () => void; children: React.ReactNode }) {
  const dockSpace = useTabBarSpace();
  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="page" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={ac.pageTop} />
              <Stop offset="1" stopColor={ac.pageBottom} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#page)" />
        </Svg>
      </View>
      <ScrollView
        contentContainerStyle={[st.content, { paddingTop: insets.top + 16, paddingBottom: dockSpace }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {children}
      </ScrollView>
      <AppDock />
    </View>
  );
}

function Main({
  user,
  a,
  role,
  today,
  selected,
  setSelected,
  openRole,
  openManage,
  toggleRole,
  toggleManage,
  onCalendar,
  onRoles,
  onLogout,
  monthRef,
  nameRef,
  outRef,
  calOpen,
  closeCalendar,
}: {
  user: MockUser;
  a: AccountOverview;
  role: AccountRole;
  today: DayKey;
  selected: DayKey;
  setSelected: (k: DayKey) => void;
  openRole: boolean;
  openManage: boolean;
  toggleRole: () => void;
  toggleManage: () => void;
  onCalendar: () => void;
  onRoles: () => void;
  onLogout: () => void;
  monthRef: React.RefObject<RNView | null>;
  nameRef: React.RefObject<RNView | null>;
  outRef: React.RefObject<RNView | null>;
  calOpen: boolean;
  closeCalendar: () => void;
}) {
  const { t, dict } = useT();
  const A = dict.account;
  const { unread } = useNotificationCenter();
  const supportReplies = useSupportUnread();
  const rec = a.record;
  const report = useMemo(() => reportFor(rec, selected, today), [rec, selected, today]);
  const days = useMemo(() => matchDays(rec), [rec]);
  const upTo = t('account.upTo', { date: shortDate(A, report.asOf, today) });
  const hasAny = rec.matches.some(counts) || rec.upcoming.length > 0;
  const v = verifyText(A, a.verification);
  const verified = a.verification.player.state === 'verified';
  const go = (href: Href) => router.push(href);
  const [sharing, setSharing] = useState<'picture' | 'guardian' | null>(null);
  const shareRef = useRef<RNView>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const heroRef = useRef<RNView>(null);
  const endSharing = () => {
    setSharing(null);
    focusBack(shareRef);
  };

  // Report box and the calendar's day summary.
  const { played, scheduled } = dayEntry(rec, selected);
  const playedLine = played ? fill(A.report[played.outcome], { name: played.opponent }) : null;
  const sourceText = (s: 'challenge' | 'tournament') => A.report[s];
  let line: string;
  let sub: string;
  let onBox: (() => void) | undefined = () => go('/profile/matches');
  if (!hasAny) {
    line = A.report.noMatchesYet;
    sub = A.report.firstChallenge;
    onBox = () => go('/challenge/new');
  } else {
    line = playedLine
      ? `${playedLine} ›`
      : scheduled
        ? `${scheduled.title} ›`
        : selected === today
          ? A.report.noMatchToday
          : fill(A.report.noMatchOn, { date: shortDate(A, selected, today) });
    if (selected < today) {
      const s = sinceThen(rec, selected, today);
      sub = s.played ? fill(A.report.since, { n: s.played, w: s.won }) : A.report.same;
    } else if (selected === today) {
      const n = nextMatch(rec, today);
      sub = n ? fill(A.report.next, { when: whenText(A, n) }) : A.report.noNext;
    } else {
      sub = scheduled ? [scheduled.time ? clock(scheduled.time) : null, scheduled.detail].filter(Boolean).join(' · ') : A.report.future;
    }
    if (!played && !scheduled && selected !== today) onBox = undefined;
  }
  const calTitle = playedLine ?? scheduled?.title ?? A.calendar.noMatch;
  const calSub = played
    ? `${sportName(dict.sports as Record<string, string>, played.sport)} · ${sourceText(played.source)}`
    : scheduled
      ? [whenText(A, scheduled), scheduled.detail].join(' · ')
      : hasAny
        ? A.calendar.hint
        : A.calendar.hintNew;

  const openStat = (id: StatId) => go(id === 'tournaments' ? '/profile/tournaments' : id === 'challenges' ? '/profile/challenges' : id === 'awards' ? '/profile/awards' : '/profile/performance');

  const tagText = (id: RowId) => {
    const tag = rowTag(id, a);
    if (!tag) return id === 'help' && supportReplies ? fill(supportReplies === 1 ? A.tag.reply : A.tag.replies, { n: supportReplies }) : null;
    if (tag.kind === 'verify') return A.tag.verify;
    if (tag.kind === 'invites') return fill(tag.n === 1 ? A.tag.invite : A.tag.invites, { n: tag.n });
    return fill(A.tag[tag.kind], { n: tag.n });
  };
  const subText = (id: RowId): string => {
    switch (id) {
      case 'sports':
        return a.sports.length ? a.sports.map((s) => sportName(dict.sports as Record<string, string>, s)).join(', ') : A.rows.sportsNone;
      case 'tournaments':
        return rec.tournaments.length || rec.matches.some((m) => m.source === 'tournament') ? A.rows.tournamentsSub : A.rows.tournamentsNone;
      case 'matches':
        return hasAny ? A.rows.matchesSub : A.rows.matchesNone;
      default:
        return A.rows[`${id}Sub` as keyof typeof A.rows];
    }
  };
  const row = (id: RowId) => (
    <AccountRow key={id} icon={ROW_ICON[id]} title={A.rows[id as keyof typeof A.rows]} sub={subText(id)} tag={tagText(id)} onPress={() => go(ROW_HREF[id] ?? '/profile')} />
  );
  const todo = todoCount(role, a);
  const multi = a.roles.length > 1;
  const roleName = A.role[role];

  return (
    <View style={st.stack}>
      {/* A. Header */}
      <View style={st.head}>
        <Pressable
          onPress={() => go('/profile/details?photo=change')}
          accessibilityRole="button"
          accessibilityLabel={t('account.photoA11y')}
          hitSlop={4}
          style={({ pressed }) => [st.avatarTap, pressed && st.avatarPressed]}
        >
          <MyAvatar user={user} size={50} />
          <View style={st.avatarCam}>
            <Ionicons name="camera" size={12} color={ac.navy} />
          </View>
        </Pressable>
        <Pressable
          ref={nameRef}
          onPress={multi ? onRoles : undefined}
          disabled={!multi}
          accessibilityRole={multi ? 'button' : 'text'}
          accessibilityLabel={
            multi ? t('account.nameA11y', { name: a.name, role: roleName }) : `${a.name}. ${verified ? fill(A.verifiedRole, { role: roleName }) : A.notVerified}. ${a.mmId}`
          }
          style={st.who}
        >
          <View style={st.nameRow}>
            <AT size={16} w={800} numberOfLines={1} style={st.shrink}>
              {a.name}
            </AT>
            {multi ? <Ionicons name="chevron-down" size={16} color={ac.navy} /> : null}
          </View>
          <View style={st.metaRow}>
            {verified ? (
              <View style={[st.chip, st.chipOk]}>
                <Ionicons name="checkmark" size={13} color={ac.navy} />
                <AT size={12} w={800} maxFontSizeMultiplier={1.3}>
                  {fill(A.verifiedRole, { role: roleName })}
                </AT>
              </View>
            ) : (
              <View style={[st.chip, st.chipNo]}>
                <AT size={12} w={800} maxFontSizeMultiplier={1.3}>
                  {A.notVerified}
                </AT>
              </View>
            )}
            <AT size={13} w={600} color={ac.text2} maxFontSizeMultiplier={1.3}>
              {a.mmId}
            </AT>
          </View>
        </Pressable>
        <Pressable onPress={() => go('/profile/settings')} accessibilityRole="button" accessibilityLabel={t('account.settings')} style={st.headBtn}>
          <Ionicons name="settings-outline" size={20} color={ac.white} />
        </Pressable>
        <Pressable
          onPress={() => go('/notifications')}
          accessibilityRole="button"
          accessibilityLabel={unread ? t('account.notificationsNew', { n: unread }) : t('account.notifications')}
          style={st.headBtn}
        >
          <Ionicons name="notifications-outline" size={20} color={ac.white} />
          {unread ? <View style={st.bellDot} /> : null}
        </Pressable>
      </View>

      {/* B. Title */}
      <AT size={40} w={800} em={-0.5} style={st.title} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {A.title}
      </AT>

      {/* C + D. Week strip with the calendar icon, report */}
      <WeekStrip selected={selected} matchDays={days} onPick={setSelected} onCalendar={onCalendar} calendarRef={monthRef} />
      <ReportBox line={line} sub={sub} onPress={onBox} showToday={selected < today && hasAny} onToday={() => setSelected(today)} />

      {/* E. Player visual + matches played + meter + Share */}
      <PlayerVisual user={user} onPhoto={() => setPhotoOpen(true)} photoRef={heroRef} report={report} upTo={upTo} sports={a.sports} onMatches={() => go('/profile/matches')} onShare={() => setSharing(a.share ? 'picture' : 'guardian')} shareRef={shareRef} />

      <PhotoSheet
        user={user}
        open={photoOpen}
        onClose={() => {
          setPhotoOpen(false);
          focusBack(heroRef);
        }}
      />

      {a.share ? <ShareReportDialog open={sharing === 'picture'} onClose={endSharing} who={a.share} cut={user.avatar?.kind === 'cutout'} whole={user.avatar?.kind === 'cutout' && user.avatar.whole} report={report} sports={a.sports} upTo={upTo} /> : null}
      <ConfirmSheet
        ask={sharing === 'guardian' ? { title: A.share.guardianTitle, body: A.share.guardianBody, action: A.share.guardianGo, run: () => go('/profile/guardian') } : null}
        onClose={endSharing}
      />

      {/* F. Verification */}
      {!v.complete ? (
        <Pressable
          onPress={() => go('/profile/details')}
          accessibilityRole="button"
          accessibilityLabel={t('account.verify.a11y', { title: v.title, left: v.left })}
          style={st.verify}
        >
          <View style={st.verifyRow}>
            <View style={st.flex}>
              <AT size={15} w={700}>
                {v.title}
              </AT>
              <AT size={13} color={ac.text2} style={st.mt1}>
                {v.left}
              </AT>
            </View>
            <AT size={14} w={700}>
              {A.verify.cta}
            </AT>
          </View>
          <View style={st.segs}>
            {Array.from({ length: v.total }, (_, i) => (
              <View key={i} style={[st.seg, { backgroundColor: i < v.done ? ac.lime : ac.segOff }]} />
            ))}
          </View>
        </Pressable>
      ) : null}

      {/* G. Four stat cards, for the chosen day */}
      <StatCards values={{ tournaments: report.tournaments, challenges: report.challenges, winRate: report.winRate, awards: report.awards }} onOpen={openStat} />

      {/* H. The role's card, I. Account Management */}
      <View style={st.cards}>
        <ExpandCard icon={ROLE_ICON[role]} title={A.card[role]} sub={A.card.roleSub} tag={todo ? fill(A.card.todo, { n: todo }) : null} open={openRole} onToggle={toggleRole}>
          {roleRows(role, ACCOUNT_PHASE).map(row)}
        </ExpandCard>
        <ExpandCard icon="options-outline" title={A.card.management} sub={ACCOUNT_PHASE === 'p2' ? A.card.managementSubPay : A.card.managementSub} open={openManage} onToggle={toggleManage}>
          {managementRows(ACCOUNT_PHASE).map(row)}
        </ExpandCard>
      </View>

      {/* J. Log out */}
      <Pressable ref={outRef} onPress={onLogout} accessibilityRole="button" style={st.logout}>
        <Ionicons name="log-out-outline" size={20} color={ac.white} />
        <AT size={16} w={700} color={ac.white}>
          {A.logout.button}
        </AT>
      </Pressable>

      <CalendarDialog open={calOpen} selected={selected} today={today} matchDays={days} dayTitle={calTitle} daySub={calSub} onPick={setSelected} onClose={closeCalendar} />
    </View>
  );
}

function LoadError({ kind, onRetry }: { kind: 'offline' | 'error'; onRetry: () => void }) {
  const { t } = useT();
  return (
    <View style={st.err} accessibilityRole="alert">
      <Ionicons name={kind === 'offline' ? 'cloud-offline-outline' : 'alert-circle-outline'} size={32} color={ac.navy} />
      <AT size={16} w={700} style={st.center}>
        {kind === 'offline' ? t('account.offline').split('.')[0] + '.' : t('account.error')}
      </AT>
      <Pressable onPress={onRetry} accessibilityRole="button" style={st.retry}>
        <AT size={15} w={700} color={ac.white}>
          {t('account.retry')}
        </AT>
      </Pressable>
    </View>
  );
}

function AccountSkeleton() {
  return (
    <SkeletonGroup style={st.stack}>
      <View style={st.head}>
        <Skeleton width={50} height={50} r={25} />
        <View style={st.flex}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="40%" height={12} style={st.mt6} />
        </View>
        <Skeleton width={46} height={46} r={23} />
        <Skeleton width={46} height={46} r={23} />
      </View>
      <Skeleton width="65%" height={40} style={st.mt6} />
      <Skeleton height={62} r={13} />
      <Skeleton height={64} r={16} />
      <Skeleton height={300} r={20} />
      <View style={st.skGrid}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width="47%" height={60} r={18} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.pageBottom },
  content: { paddingHorizontal: 14 },
  stack: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarTap: { width: 54, height: 54, justifyContent: 'center' },
  avatarPressed: { opacity: 0.75 },
  avatarCam: { position: 'absolute', right: -1, bottom: -1, width: 22, height: 22, borderRadius: 11, backgroundColor: ac.lime, borderWidth: 2, borderColor: ac.white, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, rowGap: 2, marginTop: 3 },
  chip: { minHeight: 20, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 3 },
  chipOk: { backgroundColor: ac.lime, paddingLeft: 5, paddingRight: 8 },
  chipNo: { backgroundColor: ac.tint, paddingHorizontal: 8 },
  headBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: ac.unread },
  title: { marginTop: 8, lineHeight: 42 },
  flex: { flex: 1, minWidth: 0 },
  mt1: { marginTop: 1 },
  mt6: { marginTop: 6 },
  verify: { marginTop: 8, backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border, borderRadius: 20, boxShadow: ac.card, padding: 14 },
  verifyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segs: { flexDirection: 'row', gap: 5, marginTop: 11 },
  seg: { flex: 1, height: 7, borderRadius: 4 },
  cards: { gap: 12, marginTop: 4 },
  logout: { marginTop: 12, minHeight: 52, borderRadius: 26, backgroundColor: ac.red, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  err: { alignItems: 'center', gap: 12, paddingVertical: 80 },
  center: { textAlign: 'center' },
  retry: { minHeight: 48, paddingHorizontal: 28, borderRadius: 24, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  skGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
});
