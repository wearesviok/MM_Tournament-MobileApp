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
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PitchArt } from '@/components/brand/HomeArt';
import { ActionCard } from '@/components/ui/ActionCard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ClubsBanner } from '@/components/ui/ClubsBanner';
import { GroupRow } from '@/components/ui/GroupRow';
import { LIVE_CARD_H, LiveCardSkeleton, LiveDot, LiveMatchCard, liveCardWidth, SOON_CARD_H, StartingSoonCard } from '@/components/ui/LiveMatchCard';
import { PageDots } from '@/components/ui/PageDots';
import { PressableScale } from '@/components/ui/Pressable';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { SportChip } from '@/components/ui/SportChip';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { TournamentRow } from '@/components/ui/TournamentRow';
import { data, useAsync, type Area, type Match, type Sport, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, radius, spacing, touch } from '@/theme';
import { formatINR } from '@/utils/format';

const PAD = 16;
const CARD_GAP = 10;
const MAX_ROWS = 3;
const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
const CHIP_SPORTS: Sport[] = ['cricket', 'football', 'badminton', 'pickleball', 'basketball', 'cycling'];

/** "25+" for big counts, exact below 25. */
const countLabel = (n?: number) => (n === undefined ? undefined : n >= 25 ? `${Math.floor(n / 5) * 5}+` : String(n));

/**
 * Home (final layout spec, 390 pt base).
 * A · navy: header, hero, LIVE NOW. carousel (or STARTING SOON.), page dots,
 *     sport chips, "Explore all sports".
 * B · white sheet: 2 × 2 action cards, upcoming tournaments, clubs & communities.
 * C · floating tab bar (see TabBar.tsx).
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
  const [page, setPage] = useState(0);

  const feed = useAsync(() => data.getHomeFeed(area), [area]);
  const stats = useAsync(() => data.getHomeStats(area), [area]);
  const groups = useAsync(() => data.listGroups(area), [area]);

  const live = useMemo<Match[]>(() => (feed.status === 'success' ? feed.data.live.filter((m) => !sport || m.sport === sport) : []), [feed, sport]);
  const upcoming = useMemo<Tournament[]>(
    () => (feed.status === 'success' ? feed.data.upcomingTournaments.filter((x) => !sport || x.sport === sport) : []),
    [feed, sport],
  );

  const cardW = liveCardWidth(width);
  const actionW = (width - PAD * 2 - 12) / 2;
  const st = stats.status === 'success' ? stats.data : undefined;
  const unread = !isGuest ? (st?.unreadNotifications ?? 0) : 0;
  const firstName = user?.name.split(' ')[0];

  const openMatch = useCallback((id: string) => router.push({ pathname: '/match/[id]', params: { id } }), []);
  const openTournament = useCallback((id: string) => router.push({ pathname: '/tournament/[id]', params: { id } }), []);
  const openGroup = useCallback((id: string) => router.push({ pathname: '/groups/[id]', params: { id } }), []);
  const joinGroup = useCallback((id: string) => requireAuth('joinGroup', () => router.push({ pathname: '/groups/[id]', params: { id } })), [requireAuth]);
  const organise = useCallback(() => requireAuth('createTournament', () => router.push('/organise')), [requireAuth]);
  const toggleSport = useCallback((sp: Sport) => {
    setSport((cur) => (cur === sp ? null : sp));
    setPage(0);
  }, []);

  const onCarouselScroll = (count: number) => (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / (cardW + CARD_GAP))));
    if (p !== page) setPage(p);
  };

  /* ---------- A4: what the carousel area shows ---------- */
  let liveArea: ReactNode = null;
  if (feed.status === 'loading') {
    liveArea = (
      <>
        <LiveHeader title={t('home.liveNow')} />
        <View style={styles.carousel}>
          <View style={{ paddingHorizontal: PAD }}>
            <LiveCardSkeleton width={cardW} />
          </View>
        </View>
      </>
    );
  } else if (feed.status === 'error') {
    liveArea = (
      <>
        <LiveHeader title={t('home.liveNow')} />
        <RetryRow label={feed.offline ? t('home.offlineBanner') : t('home.liveError')} onRetry={feed.reload} onNavy />
      </>
    );
  } else if (live.length > 0) {
    liveArea = (
      <>
        <LiveHeader
          title={t('home.liveNow')}
          right={
            <View style={styles.liveCount}>
              <LiveDot color={colors.live} />
              <Text variant="microBold" color="lime" style={styles.count} numberOfLines={1}>
                {live.length === 1 ? t('home.oneMatch') : t('home.matchesCount', { n: live.length })}
              </Text>
            </View>
          }
        />
        <FlatList
          data={live}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <LiveMatchCard match={item} width={cardW} onPress={openMatch} />}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + CARD_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onCarouselScroll(live.length)}
          scrollEventThrottle={32}
          ItemSeparatorComponent={Gap}
          contentContainerStyle={{ paddingHorizontal: PAD }}
          style={[styles.carousel, { height: LIVE_CARD_H }]}
        />
        <View style={styles.dots}>
          <PageDots count={live.length} active={page} />
        </View>
      </>
    );
  } else if (upcoming.length > 0) {
    // No live matches: hide LIVE NOW entirely; show "Starting soon" instead.
    liveArea = (
      <>
        <LiveHeader title={t('home.startingSoon')} />
        <FlatList
          data={upcoming}
          keyExtractor={(x) => x.id}
          renderItem={({ item }) => <StartingSoonCard tournament={item} width={cardW} onPress={openTournament} />}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + CARD_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onCarouselScroll(upcoming.length)}
          scrollEventThrottle={32}
          ItemSeparatorComponent={Gap}
          contentContainerStyle={{ paddingHorizontal: PAD }}
          style={[styles.carousel, { height: SOON_CARD_H }]}
        />
        <View style={styles.dots}>
          <PageDots count={upcoming.length} active={page} />
        </View>
      </>
    );
  }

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
              stats.reload();
              groups.reload();
            }}
            tintColor={colors.onNavy}
          />
        }
      >
        {/* ===================== A · NAVY ===================== */}
        <View style={styles.navy}>
          {/* A1 header */}
          <View style={[styles.header, { marginTop: insets.top + 12 }]}>
            <PressableScale
              onPress={() => (isGuest ? router.push({ pathname: '/auth/sign-in', params: { returnTo: '/(tabs)' } }) : router.push('/profile'))}
              accessibilityRole="button"
              accessibilityLabel={isGuest ? t('home.signInA11y') : t('home.accountA11y')}
              style={styles.avatar}
            >
              <Ionicons name="person" size={26} color={colors.navy} />
            </PressableScale>
            <View style={styles.greetingCol}>
              <Text variant="greeting" color="onNavy" numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={1.3}>
                <Text variant="greeting" color="lime">
                  {t('home.hello')}
                </Text>{' '}
                {isGuest ? t('home.guestName') : firstName}
              </Text>
              <PressableScale
                onPress={() => setAreaOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('home.changeArea', { area })}
                hitSlop={8}
                style={styles.location}
              >
                <Ionicons name="location-sharp" size={13} color={colors.onNavy} />
                <Text variant="bodyS" color="onNavy" numberOfLines={1} ellipsizeMode="tail" style={styles.locationText} maxFontSizeMultiplier={1.3}>
                  {area}
                </Text>
                <Ionicons name="chevron-down" size={13} color={colors.lime} />
              </PressableScale>
            </View>
            <HeaderButton icon="search" label={t('home.search')} onPress={() => router.push('/search')} />
            <HeaderButton
              icon="notifications-outline"
              label={unread ? t('home.notificationsUnread', { n: unread }) : t('home.notifications')}
              dot={unread > 0}
              onPress={() => router.push('/notifications')}
            />
          </View>

          {/* A2 hero */}
          <View style={styles.hero}>
            <Text variant="heroDisplay" color="onNavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header">
              {t('home.title')}
            </Text>
            <Text variant="body" color="onNavy" numberOfLines={2} style={styles.subtitle}>
              {t('home.subtitle')}
            </Text>
          </View>

          {/* A3–A5 live now / starting soon */}
          {liveArea}

          {/* A6 sport chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsWrap}>
            {CHIP_SPORTS.map((sp) => (
              <SportChip
                key={sp}
                sport={sp}
                label={t(`sports.${sp}`)}
                selected={sport === sp}
                hint={sport === sp ? t('home.sportHintClear') : t('home.sportHintSelect')}
                onPress={toggleSport}
              />
            ))}
          </ScrollView>

          {/* A7 explore all sports */}
          <PressableScale onPress={() => router.push('/sports')} accessibilityRole="link" style={styles.exploreAll} hitSlop={10}>
            <Text variant="linkItalic" color="onNavy" style={styles.underline} numberOfLines={1}>
              {t('home.exploreAllSports')}
            </Text>
          </PressableScale>
        </View>

        {/* ===================== B · WHITE SHEET ===================== */}
        <View style={[styles.sheet, { paddingBottom: tabSpace }]}>
          {stats.status === 'error' && <RetryRow label={t('home.statsError')} onRetry={stats.reload} />}

          {/* B1 action cards */}
          <View style={styles.grid}>
            <View style={styles.gridRow}>
              <ActionCard
                width={actionW}
                art="join"
                title={t('home.joinTitle')}
                subtitle={t('home.joinSub')}
                description={t('home.joinBody')}
                metaLabel={t('home.joinMetaLabel')}
                metaValue={st?.minEntryFee ? formatINR(st.minEntryFee) : undefined}
                metaLoading={stats.status === 'loading'}
                onPress={() => router.navigate('/(tabs)/tournaments')}
              />
              <ActionCard
                width={actionW}
                art="challenge"
                title={t('home.challengeTitle')}
                subtitle={t('home.challengeSub')}
                description={t('home.challengeBody')}
                metaLabel={t('home.challengeMetaLabel')}
                metaValue={countLabel(st?.activeTeams)}
                metaLoading={stats.status === 'loading'}
                isSample={st?.isSample}
                accessibilityHint={isGuest ? t('home.signInHint') : undefined}
                onPress={() => requireAuth('sendChallenge', () => router.push('/challenges'))}
              />
            </View>
            <View style={styles.gridRow}>
              <ActionCard
                width={actionW}
                art="players"
                title={t('home.playersTitle')}
                subtitle={t('home.playersSub')}
                description={t('home.playersBody')}
                metaLabel={t('home.playersMetaLabel')}
                metaValue={countLabel(st?.playersNearby)}
                metaLoading={stats.status === 'loading'}
                isSample={st?.isSample}
                onPress={() => router.push('/players')}
              />
              <ActionCard
                width={actionW}
                art="organise"
                title={t('home.organiseTitle')}
                subtitle={t('home.organiseSub')}
                description={t('home.organiseBody')}
                metaLabel={t('home.organiseMetaLabel')}
                metaValue={countLabel(st?.tournamentsThisMonth)}
                metaLoading={stats.status === 'loading'}
                isSample={st?.isSample}
                accessibilityHint={isGuest ? t('home.signInHint') : undefined}
                onPress={organise}
              />
            </View>
          </View>

          {/* B2 upcoming tournaments */}
          <View style={styles.upcoming}>
            <SectionHeader title={t('home.upcoming')} onSeeAll={() => router.navigate('/(tabs)/tournaments')} />
            <View style={styles.rows}>
              {feed.status === 'loading' ? (
                [0, 1, 2].map((i) => <RowSkeleton key={i} />)
              ) : feed.status === 'error' ? (
                <RetryRow label={t('home.sectionError')} onRetry={feed.reload} />
              ) : upcoming.length > 0 ? (
                upcoming.slice(0, MAX_ROWS).map((x) => <TournamentRow key={x.id} tournament={x} onPress={openTournament} />)
              ) : (
                <View style={styles.empty}>
                  <Text variant="bodySStrong" color="cardText" align="center" numberOfLines={2}>
                    {t('home.emptyTournaments', { area })}
                  </Text>
                  <Button label={t('home.organiseOne')} variant="secondary" size="sm" onPress={organise} style={styles.center} />
                </View>
              )}
            </View>
          </View>

          {/* B3 clubs and communities */}
          <View style={styles.clubsWrap}>
            {groups.status === 'success' && groups.data.length === 0 ? (
              <ClubsBanner label={t('home.exploreClubs')} onPress={() => router.push('/groups')} />
            ) : (
              <View style={styles.clubs}>
                <View style={styles.clubsArt} pointerEvents="none">
                  <PitchArt width={84} height={70} />
                </View>
                <SectionHeader title={t('home.clubs')} onSeeAll={() => router.push('/groups')} />
                <View style={styles.rows}>
                  {groups.status === 'loading' ? (
                    [0, 1, 2].map((i) => <RowSkeleton key={i} small />)
                  ) : groups.status === 'error' ? (
                    <RetryRow label={t('home.sectionError')} onRetry={groups.reload} />
                  ) : (
                    groups.data.slice(0, MAX_ROWS).map((g) => <GroupRow key={g.id} group={g} onOpen={openGroup} onJoin={joinGroup} />)
                  )}
                </View>
              </View>
            )}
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
              <Text variant={a === area ? 'bodyStrong' : 'body'} style={styles.flex} numberOfLines={1}>
                {a}
              </Text>
              <Text variant="caption" color="textMuted" numberOfLines={1}>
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

const Gap = () => <View style={{ width: CARD_GAP }} />;

function LiveHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.liveHeader}>
      <Text variant="sectionDisplay" color="onNavy" accessibilityRole="header" numberOfLines={1} style={styles.flex}>
        {title}
      </Text>
      {right}
    </View>
  );
}

function HeaderButton({ icon, label, dot, onPress }: { icon: 'search' | 'notifications-outline'; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={3} style={styles.headerBtn}>
      <Ionicons name={icon} size={18} color={colors.onNavy} />
      {dot && <View style={styles.unreadDot} />}
    </PressableScale>
  );
}

function RetryRow({ label, onRetry, onNavy }: { label: string; onRetry: () => void; onNavy?: boolean }) {
  const { t } = useT();
  return (
    <View style={[styles.retry, onNavy ? styles.retryNavy : styles.retryLight]} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={onNavy ? colors.onNavySecondary : colors.danger} />
      <Text variant="bodyS" color={onNavy ? 'onNavySecondary' : 'cardText'} style={styles.flex} numberOfLines={2}>
        {label}
      </Text>
      <PressableScale onPress={onRetry} accessibilityRole="button" style={styles.retryBtn} hitSlop={4}>
        <Text variant="bodySStrong" color={onNavy ? 'lime' : 'navy'} numberOfLines={1}>
          {t('common.retry')}
        </Text>
      </PressableScale>
    </View>
  );
}

function RowSkeleton({ small }: { small?: boolean }) {
  return (
    <SkeletonGroup style={[styles.skelRow, small && styles.skelSmall]}>
      <Skeleton width={small ? 32 : 40} height={small ? 32 : 44} r={small ? 16 : 10} />
      <View style={styles.skelBody}>
        <Skeleton width="70%" height={12} />
        <Skeleton width="45%" height={10} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  flex: { flex: 1, minWidth: 0 },
  grow: { flexGrow: 1 },
  center: { alignSelf: 'center' },

  /* A */
  navy: { backgroundColor: colors.navy, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, gap: 8 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  greetingCol: { flex: 1, minWidth: 0, marginLeft: 2 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, alignSelf: 'flex-start', maxWidth: '100%' },
  locationText: { fontSize: 13, flexShrink: 1 },
  headerBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  unreadDot: { position: 'absolute', top: 8, right: 9, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  hero: { marginTop: 16, paddingHorizontal: PAD },
  subtitle: { fontSize: 14, lineHeight: 20, opacity: 0.85, marginTop: 4 },
  liveHeader: { marginTop: 22, paddingHorizontal: PAD, flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveCount: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  count: { fontSize: 12 },
  carousel: { marginTop: 12 },
  dots: { marginTop: 14 },
  chipsWrap: { marginTop: 20 },
  // Each SportChip is 64 pt wide (56 tile + 4 pt each side), so 2 pt gap = 10 pt between tiles.
  chips: { paddingHorizontal: PAD - 4, gap: 2 },
  exploreAll: { marginTop: 10, alignSelf: 'flex-end', marginRight: PAD, minHeight: 24, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },

  /* B */
  sheet: { flexGrow: 1, backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: PAD, paddingTop: 20 },
  grid: { gap: 12 },
  gridRow: { flexDirection: 'row', gap: 12 },
  upcoming: { marginTop: 20 },
  rows: { marginTop: 10 },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: 14, borderWidth: 1, borderColor: colors.cardBorder },
  clubsWrap: { marginTop: 16 + 24 /* room for the pitch art rising above */ },
  clubs: { backgroundColor: colors.lime, borderRadius: 18, padding: 12, paddingBottom: 6 },
  clubsArt: { position: 'absolute', right: 72, top: -40 },

  retry: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md, borderRadius: radius.md, marginBottom: 12 },
  retryNavy: { marginTop: 12, marginHorizontal: PAD, backgroundColor: 'rgba(255,255,255,0.08)' },
  retryLight: { backgroundColor: colors.sheet },
  retryBtn: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: spacing.md },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, marginBottom: 8, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  skelSmall: { padding: 9, marginBottom: 6, borderWidth: 0 },
  skelBody: { flex: 1, gap: 6 },
  areaList: { maxHeight: 420 },
  areaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
});
