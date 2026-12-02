import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionCard } from '@/components/ui/ActionCard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { GroupRow } from '@/components/ui/GroupRow';
import { LIVE_CARD_HEIGHT, LiveDot, LiveMatchCard, StartingSoonCard } from '@/components/ui/LiveMatchCard';
import { PressableScale } from '@/components/ui/Pressable';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { SportChip } from '@/components/ui/SportChip';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { TournamentRow } from '@/components/ui/TournamentRow';
import { data, useAsync, type Area, type Match, type Sport, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, gutter, radius, spacing, touch } from '@/theme';
import { formatINR } from '@/utils/format';

const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
const CHIP_SPORTS: Sport[] = ['cricket', 'football', 'badminton', 'pickleball', 'basketball', 'cycling'];
const MAX_ROWS = 3;
const CARD_GAP = spacing.md;

type ChipItem = { key: string; sport?: Sport; kind: 'all' | 'sport' | 'directory' };
const CHIPS: ChipItem[] = [
  { key: 'all', kind: 'all' },
  ...CHIP_SPORTS.map((s) => ({ key: s, sport: s, kind: 'sport' as const })),
  { key: 'directory', kind: 'directory' },
];

/**
 * Home: tournament-first. Navy top (header, hero, sport chips, Live Now),
 * then a light-grey sheet with four action cards, upcoming tournaments and
 * clubs & communities. Everything public is browsable as a guest.
 */
export function HomeScreen() {
  const { t } = useT();
  const { area, setArea, isGuest, user } = useSession();
  const { requireAuth } = useLoginGate();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const [sport, setSport] = useState<Sport | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);

  const feed = useAsync(() => data.getHomeFeed(area), [area]);
  const groups = useAsync(() => data.listGroups(area), [area]);

  const live = useMemo<Match[]>(
    () => (feed.status === 'success' ? feed.data.live.filter((m) => !sport || m.sport === sport) : []),
    [feed, sport],
  );
  const upcoming = useMemo<Tournament[]>(
    () => (feed.status === 'success' ? feed.data.upcomingTournaments.filter((x) => !sport || x.sport === sport) : []),
    [feed, sport],
  );
  // "From ₹X" only when real fee data exists.
  const minFee = useMemo(() => {
    if (feed.status !== 'success') return null;
    const fees = feed.data.upcomingTournaments.map((x) => x.entryFee).filter((f) => f > 0);
    return fees.length ? Math.min(...fees) : null;
  }, [feed]);

  const firstName = user?.name.split(' ')[0];
  const cardW = Math.round(width * 0.85);

  const openMatch = useCallback((id: string) => router.push({ pathname: '/match/[id]', params: { id } }), []);
  const openTournament = useCallback((id: string) => router.push({ pathname: '/tournament/[id]', params: { id } }), []);
  const openGroup = useCallback((id: string) => router.push({ pathname: '/groups/[id]', params: { id } }), []);
  const joinGroup = useCallback(
    (id: string) => requireAuth('joinGroup', () => router.push({ pathname: '/groups/[id]', params: { id } })),
    [requireAuth],
  );
  const organise = useCallback(() => requireAuth('createTournament', () => router.push('/organise')), [requireAuth]);

  const renderChip: ListRenderItem<ChipItem> = useCallback(
    ({ item }) => {
      if (item.kind === 'directory')
        return <SportChip label={t('home.allSports')} icon="grid" onPress={() => router.push('/sports')} accessibilityHint={t('home.allSportsHint')} />;
      if (item.kind === 'all') return <SportChip label={t('home.allChip')} icon="apps" selected={!sport} onPress={() => setSport(null)} />;
      const s = item.sport!;
      return <SportChip label={t(`sports.${s}`)} sport={s} selected={sport === s} onPress={() => setSport(sport === s ? null : s)} />;
    },
    [sport, t],
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.grow}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => {
              feed.reload();
              groups.reload();
            }}
            tintColor={colors.onNavy}
          />
        }
      >
        {/* ================= NAVY TOP ================= */}
        <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
          {/* 1. HEADER */}
          <View style={styles.header}>
            <PressableScale
              onPress={() =>
                isGuest ? router.push({ pathname: '/auth/sign-in', params: { returnTo: '/(tabs)' } }) : router.push('/profile')
              }
              accessibilityRole="button"
              accessibilityLabel={isGuest ? t('home.signInA11y') : t('home.accountA11y')}
              style={[styles.avatar, !isGuest && styles.avatarUser]}
            >
              {isGuest ? (
                <Ionicons name="person" size={20} color={colors.onNavy} />
              ) : (
                <Text variant="bodyStrong" color="onLime">
                  {firstName?.[0] ?? '?'}
                </Text>
              )}
            </PressableScale>
            <View style={styles.hello}>
              <Text variant="bodyStrong" color="onNavy" numberOfLines={1} ellipsizeMode="tail">
                <Text variant="bodyStrong" color="lime">
                  {t('home.hello')}
                </Text>{' '}
                {isGuest ? t('home.guestName') : firstName}
              </Text>
              <PressableScale
                onPress={() => setAreaOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('home.changeArea', { area })}
                style={styles.location}
                hitSlop={8}
              >
                <Ionicons name="location-sharp" size={13} color={colors.onNavySecondary} />
                <Text variant="bodyS" color="onNavySecondary" numberOfLines={1} ellipsizeMode="tail" style={styles.shrink}>
                  {area}
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.onNavySecondary} />
              </PressableScale>
            </View>
            <IconButton icon="search" label={t('home.search')} onPress={() => router.push('/search')} />
            <IconButton icon="notifications-outline" label={t('home.notifications')} onPress={() => router.push('/notifications')} />
          </View>

          {/* 2. HERO */}
          <View style={styles.hero}>
            <Text variant="displayL" color="onNavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header">
              {t('home.title')}
            </Text>
            <Text variant="body" color="onNavySecondary">
              {t('home.subtitle')}
            </Text>
          </View>

          {/* 3. SPORT CHIPS */}
          <FlatList
            data={CHIPS}
            keyExtractor={(c) => c.key}
            renderItem={renderChip}
            extraData={sport}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            style={styles.chipList}
          />

          {/* 4. LIVE NOW (or Starting soon) */}
          {feed.status === 'loading' ? (
            <View style={styles.liveBlock}>
              <SectionTitle title={t('home.liveNow')} onNavy />
              <View style={styles.pad}>
                <SkeletonGroup style={[styles.skelLive, { width: cardW }]}>
                  <Skeleton tone="navy" width="55%" height={12} />
                  <Skeleton tone="navy" width="80%" height={18} />
                  <Skeleton tone="navy" width="70%" height={18} />
                  <Skeleton tone="navy" width="45%" height={12} />
                </SkeletonGroup>
              </View>
            </View>
          ) : feed.status === 'error' ? (
            <View style={styles.liveBlock}>
              <SectionTitle title={t('home.liveNow')} onNavy />
              <RetryRow label={feed.offline ? t('home.offlineBanner') : t('home.liveError')} onRetry={feed.reload} onNavy />
            </View>
          ) : live.length > 0 ? (
            <View style={styles.liveBlock}>
              <SectionTitle
                title={t('home.liveNow')}
                onNavy
                leading={<LiveDot />}
                accessory={
                  <Text variant="bodyStrong" color="lime" accessibilityLabel={t('home.liveCountA11y', { n: live.length })}>
                    {live.length === 1 ? t('home.liveCountOne') : t('home.liveCount', { n: live.length })}
                  </Text>
                }
              />
              <Carousel
                items={live}
                cardW={cardW}
                keyOf={(m) => m.id}
                render={(m) => <LiveMatchCard match={m} width={cardW} onPress={openMatch} />}
              />
            </View>
          ) : upcoming.length > 0 ? (
            <View style={styles.liveBlock}>
              <SectionTitle title={t('home.startingSoon')} onNavy />
              <Carousel
                items={upcoming}
                cardW={cardW}
                keyOf={(x) => x.id}
                render={(x) => <StartingSoonCard tournament={x} width={cardW} onPress={openTournament} />}
              />
            </View>
          ) : null}
        </View>

        {/* ================= GREY SHEET ================= */}
        <View style={[styles.sheet, { paddingBottom: tabSpace }]}>
          {/* 5. ACTION CARDS (2 × 2) */}
          <View style={styles.grid}>
            <View style={styles.gridRow}>
              <ActionCard
                title={t('home.actionJoinTitle')}
                description={t('home.actionJoinBody')}
                icon="trophy"
                badgeIcon="account-plus"
                meta={minFee ? t('home.actionJoinMeta', { price: formatINR(minFee) }) : undefined}
                onPress={() => router.navigate('/(tabs)/tournaments')}
              />
              <ActionCard
                title={t('home.actionChallengeTitle')}
                description={t('home.actionChallengeBody')}
                icon="sword-cross"
                badgeIcon="flash"
                locked={isGuest}
                lockedLabel={t('home.signInRequired')}
                onPress={() => requireAuth('sendChallenge', () => router.push('/challenges'))}
              />
            </View>
            <View style={styles.gridRow}>
              <ActionCard
                title={t('home.actionPlayersTitle')}
                description={t('home.actionPlayersBody')}
                icon="account-search"
                badgeIcon="account-group"
                onPress={() => router.push('/players')}
              />
              <ActionCard
                title={t('home.actionOrganiseTitle')}
                description={t('home.actionOrganiseBody')}
                icon="clipboard-list-outline"
                badgeIcon="tournament"
                locked={isGuest}
                lockedLabel={t('home.signInRequired')}
                onPress={organise}
              />
            </View>
          </View>

          {/* 6. UPCOMING TOURNAMENTS */}
          <View style={styles.section}>
            <SectionTitle title={t('home.upcoming')} onSeeAll={() => router.navigate('/(tabs)/tournaments')} />
            <View style={styles.list}>
              {feed.status === 'loading' ? (
                [0, 1, 2].map((i) => <RowSkeleton key={i} />)
              ) : feed.status === 'error' ? (
                <RetryRow label={t('home.sectionError')} onRetry={feed.reload} />
              ) : upcoming.length > 0 ? (
                upcoming.slice(0, MAX_ROWS).map((x) => <TournamentRow key={x.id} tournament={x} onPress={openTournament} />)
              ) : (
                <View style={styles.empty}>
                  <Ionicons name="trophy-outline" size={24} color={colors.navy} />
                  <Text variant="bodyStrong" align="center">
                    {t('home.emptyTournaments', { area })}
                  </Text>
                  <Button label={t('home.organiseOne')} variant="secondary" size="sm" onPress={organise} style={styles.center} />
                </View>
              )}
            </View>
          </View>

          {/* 7. CLUBS AND COMMUNITIES */}
          <View style={styles.section}>
            <SectionTitle title={t('home.clubs')} onSeeAll={() => router.push('/groups')} />
            <View style={styles.list}>
              {groups.status === 'loading' ? (
                [0, 1, 2].map((i) => <RowSkeleton key={i} />)
              ) : groups.status === 'error' ? (
                <RetryRow label={t('home.sectionError')} onRetry={groups.reload} />
              ) : groups.data.length > 0 ? (
                groups.data.slice(0, MAX_ROWS).map((g) => <GroupRow key={g.id} group={g} onOpen={openGroup} onJoin={joinGroup} />)
              ) : (
                <PressableScale onPress={() => router.push('/groups')} accessibilityRole="button" style={styles.clubsBanner}>
                  <View style={styles.flex}>
                    <Text variant="h3" color="onLime">
                      {t('home.exploreClubs')}
                    </Text>
                    <Text variant="bodyS" color="onLime">
                      {t('home.exploreClubsBody')}
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={22} color={colors.navy} />
                </PressableScale>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <BottomSheet visible={areaOpen} onClose={() => setAreaOpen(false)} title={t('home.chooseArea')}>
        <ScrollView style={styles.areaList}>
          {AREAS.map((a) => (
            <PressableScale
              key={a}
              onPress={() => {
                setArea(a);
                setAreaOpen(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: a === area }}
              style={styles.areaItem}
            >
              <Ionicons name={a === area ? 'radio-button-on' : 'radio-button-off'} size={22} color={a === area ? colors.navy : colors.textMuted} />
              <Text variant={a === area ? 'bodyStrong' : 'body'} style={styles.flex}>
                {a}
              </Text>
              <Text variant="caption" color="textMuted">
                Ernakulam
              </Text>
            </PressableScale>
          ))}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

/* ---------------- pieces ---------------- */

function IconButton({ icon, label, onPress }: { icon: 'search' | 'notifications-outline'; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.iconBtn}>
      <Ionicons name={icon} size={22} color={colors.onNavy} />
    </PressableScale>
  );
}

function SectionTitle({
  title,
  onNavy,
  leading,
  accessory,
  onSeeAll,
}: {
  title: string;
  onNavy?: boolean;
  leading?: ReactNode;
  accessory?: ReactNode;
  onSeeAll?: () => void;
}) {
  const { t } = useT();
  return (
    <View style={styles.sectionHead}>
      {leading}
      <Text variant="sectionTitle" color={onNavy ? 'onNavy' : 'text'} accessibilityRole="header" style={styles.shrink}>
        {title}
      </Text>
      {accessory}
      <View style={styles.flex} />
      {onSeeAll && (
        <PressableScale onPress={onSeeAll} accessibilityRole="link" accessibilityLabel={`${t('common.seeAll')}: ${title}`} style={styles.seeAll} hitSlop={4}>
          <Text variant="bodySStrong" color={onNavy ? 'lime' : 'navy'}>
            {t('common.seeAll')}
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

/** Peeking carousel: ~85% wide cards, snap per card, lime-pill page dots. */
function Carousel<T>({ items, cardW, keyOf, render }: { items: T[]; cardW: number; keyOf: (x: T) => string; render: (x: T) => ReactNode }) {
  const [page, setPage] = useState(0);
  const step = cardW + CARD_GAP;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (p !== page) setPage(p);
  };
  return (
    <View>
      <FlatList
        data={items}
        keyExtractor={keyOf}
        renderItem={({ item }) => <>{render(item)}</>}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={styles.carousel}
        ItemSeparatorComponent={Gap}
        style={{ height: LIVE_CARD_HEIGHT }}
      />
      {items.length > 1 && (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {items.map((x, i) => (
            <View key={keyOf(x)} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

const Gap = () => <View style={{ width: CARD_GAP }} />;

function RetryRow({ label, onRetry, onNavy }: { label: string; onRetry: () => void; onNavy?: boolean }) {
  const { t } = useT();
  return (
    <View style={[styles.retry, onNavy ? styles.retryNavy : styles.retryLight]} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={onNavy ? colors.onNavySecondary : colors.danger} />
      <Text variant="bodyS" color={onNavy ? 'onNavySecondary' : 'text'} style={styles.flex}>
        {label}
      </Text>
      <PressableScale onPress={onRetry} accessibilityRole="button" style={styles.retryBtn} hitSlop={4}>
        <Text variant="bodySStrong" color={onNavy ? 'lime' : 'navy'}>
          {t('common.retry')}
        </Text>
      </PressableScale>
    </View>
  );
}

function RowSkeleton() {
  return (
    <SkeletonGroup style={styles.skelRow}>
      <Skeleton width={52} height={52} r={radius.md} />
      <View style={styles.skelBody}>
        <Skeleton width="75%" height={16} />
        <Skeleton width="50%" height={12} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  center: { alignSelf: 'center' },
  pad: { paddingHorizontal: gutter },
  top: { backgroundColor: colors.navy, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: gutter },
  avatar: {
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarUser: { backgroundColor: colors.lime },
  hello: { flex: 1, minWidth: 0 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', maxWidth: '100%' },
  iconBtn: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center' },
  hero: { paddingHorizontal: gutter, marginTop: spacing.xl, gap: spacing.xs },
  chipList: { marginTop: spacing.xl },
  chips: { paddingHorizontal: gutter, gap: spacing.sm },
  liveBlock: { marginTop: spacing.xxl },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: gutter, marginBottom: spacing.md, minHeight: touch.min },
  seeAll: { minHeight: touch.min, justifyContent: 'center' },
  carousel: { paddingHorizontal: gutter },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotOn: { width: 18, backgroundColor: colors.lime },
  skelLive: { height: LIVE_CARD_HEIGHT, borderRadius: radius.lg, backgroundColor: colors.navyRaised, padding: spacing.lg, justifyContent: 'space-between' },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.sheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: spacing.xxl,
  },
  grid: { paddingHorizontal: gutter, gap: spacing.md },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  section: { marginTop: spacing.xxxl },
  list: { paddingHorizontal: gutter, gap: spacing.md },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  clubsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.lime,
  },
  retry: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: gutter, paddingLeft: spacing.md, borderRadius: radius.md },
  retryNavy: { backgroundColor: 'rgba(255,255,255,0.08)' },
  retryLight: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, marginHorizontal: 0 },
  retryBtn: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: spacing.md },
  skelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  skelBody: { flex: 1, gap: spacing.sm },
  areaList: { maxHeight: 420 },
  areaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
});
