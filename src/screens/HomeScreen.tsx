import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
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
import { ActionCard } from '@/components/ui/ActionCard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ClubsBanner } from '@/components/ui/ClubsBanner';
import { LIVE_CARD, LiveCardSkeleton, LiveMatchCard, StartingSoonCard } from '@/components/ui/LiveMatchCard';
import { PressableScale } from '@/components/ui/Pressable';
import { SPORT_TILE, SportTile } from '@/components/ui/SportTile';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { data, useAsync, type Area, type Match, type Sport, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, radius, spacing, touch } from '@/theme';
import { formatINR } from '@/utils/format';

/** Design base width (pt). Horizontal sizes scale by width / 390. */
const BASE_W = 390;
const PAD = 16;
const MAX_SEGMENTS = 5;
const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
const TILE_SPORTS: Sport[] = ['cricket', 'football', 'badminton', 'pickleball', 'basketball', 'cycling'];

type CarouselItem = { kind: 'live'; match: Match } | { kind: 'soon'; tournament: Tournament };

/** "25+" style for big counts, exact below 25. */
const countLabel = (n?: number) => (n === undefined ? undefined : n >= 25 ? `${Math.floor(n / 5) * 5}+` : String(n));

/**
 * Home (exact layout spec, 390 pt base):
 * navy section (header, hero, LIVE NOW. carousel, page segments, lime sport
 * tiles, "Explore all sports") → white sheet (2 × 2 action cards, lime
 * Clubs & Communities banner) → floating tab bar.
 */
export function HomeScreen() {
  const { t } = useT();
  const { area, setArea, isGuest, user } = useSession();
  const { requireAuth } = useLoginGate();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const s = width / BASE_W;

  const [sport, setSport] = useState<Sport | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [page, setPage] = useState(0);

  const feed = useAsync(() => data.getHomeFeed(area), [area]);
  const stats = useAsync(() => data.getHomeStats(area), [area]);

  // Live matches (filtered by the selected sport tile); if none, upcoming tournaments.
  const carousel = useMemo<{ mode: 'live' | 'soon'; items: CarouselItem[] }>(() => {
    if (feed.status !== 'success') return { mode: 'live', items: [] };
    const live = feed.data.live.filter((m) => !sport || m.sport === sport);
    if (live.length) return { mode: 'live', items: live.map((match) => ({ kind: 'live', match })) };
    const soon = feed.data.upcomingTournaments.filter((x) => !sport || x.sport === sport);
    return { mode: 'soon', items: soon.map((tournament) => ({ kind: 'soon', tournament })) };
  }, [feed, sport]);

  const cardW = Math.round(LIVE_CARD.width * s);
  const gap = Math.round(20 * s);
  const sidePad = (width - cardW) / 2;
  const actionW = (width - PAD * 2 - 14) / 2;

  const openMatch = useCallback((id: string) => router.push({ pathname: '/match/[id]', params: { id } }), []);
  const openTournament = useCallback((id: string) => router.push({ pathname: '/tournament/[id]', params: { id } }), []);
  const toggleSport = useCallback((sp: Sport) => {
    setSport((cur) => (cur === sp ? null : sp));
    setPage(0);
  }, []);

  const onCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(carousel.items.length - 1, Math.round(e.nativeEvent.contentOffset.x / (cardW + gap))));
    if (p !== page) setPage(p);
  };

  const st = stats.status === 'success' ? stats.data : undefined;
  const sample = st?.isSample ? t('home.sample') : undefined;
  const firstName = user?.name.split(' ')[0];
  const segments = Math.min(carousel.items.length, MAX_SEGMENTS);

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
            }}
            tintColor={colors.onNavy}
          />
        }
      >
        {/* ===================== A. NAVY SECTION ===================== */}
        <View style={styles.navy}>
          {/* A1 · header */}
          <View style={[styles.header, { marginTop: insets.top + 12 }]}>
            <PressableScale
              onPress={() => (isGuest ? router.push({ pathname: '/auth/sign-in', params: { returnTo: '/(tabs)' } }) : router.push('/profile'))}
              accessibilityRole="button"
              accessibilityLabel={isGuest ? t('home.signInA11y') : t('home.accountA11y')}
              style={styles.avatar}
            >
              <Ionicons name="person" size={30} color={colors.navy} />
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
                style={styles.locationRow}
              >
                <Ionicons name="location-outline" size={14} color={colors.onNavy} />
                <Text variant="bodyS" color="onNavy" numberOfLines={1} ellipsizeMode="tail" style={styles.locationText} maxFontSizeMultiplier={1.3}>
                  {area}
                </Text>
              </PressableScale>
            </View>
            <PressableScale
              onPress={() => requireAuth('save', () => router.push('/favourites'))}
              accessibilityRole="button"
              accessibilityLabel={t('home.favourites')}
              style={styles.heart}
              hitSlop={6}
            >
              <Ionicons name="heart" size={28} color={colors.lime} />
            </PressableScale>
            <PressableScale onPress={() => router.navigate('/(tabs)/teams')} accessibilityRole="button" accessibilityLabel={t('home.teams')} style={styles.teamsBtn}>
              <Ionicons name="people" size={16} color={colors.onNavy} />
              <Text variant="tileLabel" color="onNavy" style={styles.teamsLabel} maxFontSizeMultiplier={1}>
                {t('home.teams')}
              </Text>
            </PressableScale>
          </View>

          {/* A2 · hero */}
          <View style={styles.hero}>
            <Text variant="heroDisplay" color="onNavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header">
              {t('home.title')}
            </Text>
            <Text variant="body" color="onNavy" numberOfLines={2} style={styles.subtitle}>
              {t('home.subtitle')}
            </Text>
          </View>

          {/* A3 · heading */}
          <Text variant="sectionDisplay" color="onNavy" style={styles.liveHeading} accessibilityRole="header">
            {carousel.mode === 'soon' && feed.status === 'success' ? t('home.startingSoon') : t('home.liveNow')}
          </Text>

          {/* A4 · carousel */}
          <View style={styles.carouselWrap}>
            {feed.status === 'loading' ? (
              <View style={{ paddingHorizontal: sidePad }}>
                <LiveCardSkeleton width={cardW} />
              </View>
            ) : feed.status === 'error' ? (
              <View style={{ paddingHorizontal: sidePad }}>
                <MessageCard
                  width={cardW}
                  icon="cloud-offline-outline"
                  text={feed.offline ? t('home.offlineBanner') : t('home.liveError')}
                  action={t('common.retry')}
                  onAction={feed.reload}
                />
              </View>
            ) : carousel.items.length === 0 ? (
              <View style={{ paddingHorizontal: sidePad }}>
                <MessageCard
                  width={cardW}
                  icon="calendar-outline"
                  text={t('home.noMatchesFor', { sport: sport ? t(`sports.${sport}`) : '' })}
                  action={t('home.clearFilter')}
                  onAction={() => setSport(null)}
                />
              </View>
            ) : (
              <FlatList
                data={carousel.items}
                keyExtractor={(it) => (it.kind === 'live' ? it.match.id : it.tournament.id)}
                renderItem={({ item, index }) => (
                  <View accessibilityLabel={t('home.pageOf', { n: index + 1, total: carousel.items.length })}>
                    {item.kind === 'live' ? (
                      <LiveMatchCard match={item.match} width={cardW} onPress={openMatch} />
                    ) : (
                      <StartingSoonCard tournament={item.tournament} width={cardW} onPress={openTournament} />
                    )}
                  </View>
                )}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={cardW + gap}
                snapToAlignment="start"
                decelerationRate="fast"
                disableIntervalMomentum
                onScroll={onCarouselScroll}
                scrollEventThrottle={32}
                contentContainerStyle={{ paddingHorizontal: sidePad }}
                ItemSeparatorComponent={() => <View style={{ width: gap }} />}
                style={{ height: LIVE_CARD.height }}
              />
            )}
          </View>

          {/* A5 · page segments */}
          {segments > 0 && feed.status === 'success' && (
            <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {Array.from({ length: segments }, (_, i) => (
                <View key={i} style={[styles.segment, i === Math.min(page, segments - 1) && styles.segmentOn]} />
              ))}
            </View>
          )}

          {/* A6 · sport tiles */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles} style={styles.tilesWrap}>
            {TILE_SPORTS.map((sp) => (
              <SportTile key={sp} sport={sp} label={t(`sports.${sp}`)} selected={sport === sp} onPress={toggleSport} />
            ))}
          </ScrollView>

          {/* A7 · explore all sports */}
          <PressableScale onPress={() => router.push('/sports')} accessibilityRole="link" style={styles.exploreAll} hitSlop={8}>
            <Text variant="linkItalic" color="onNavy" style={styles.underline}>
              {t('home.exploreAllSports')}
            </Text>
          </PressableScale>
        </View>

        {/* ===================== B. LIGHT SHEET ===================== */}
        <View style={[styles.sheet, { paddingBottom: tabSpace }]}>
          {stats.status === 'error' && (
            <View style={styles.statsError} accessibilityRole="alert">
              <Text variant="bodyS" color="cardTextSecondary" style={styles.flex}>
                {t('home.statsError')}
              </Text>
              <PressableScale onPress={stats.reload} accessibilityRole="button" style={styles.retryBtn}>
                <Text variant="bodySStrong" color="navy">
                  {t('common.retry')}
                </Text>
              </PressableScale>
            </View>
          )}

          {/* B1 · 2 × 2 action grid */}
          <View style={styles.grid}>
            <View style={styles.gridRow}>
              <ActionCard
                width={actionW}
                title={t('home.joinTitle')}
                subtitle={t('home.joinSub')}
                description={t('home.joinBody')}
                metaLabel={t('home.joinMetaLabel')}
                metaValue={st?.minEntryFee ? formatINR(st.minEntryFee) : undefined}
                metaLoading={stats.status === 'loading'}
                art="join"
                onPress={() => router.navigate('/(tabs)/tournaments')}
              />
              <ActionCard
                width={actionW}
                title={t('home.challengeTitle')}
                description={t('home.challengeBody')}
                metaLabel={t('home.challengeMetaLabel')}
                metaValue={countLabel(st?.activeTeams)}
                metaLoading={stats.status === 'loading'}
                sampleLabel={sample}
                art="challenge"
                accessibilityHint={isGuest ? t('home.signInHint') : undefined}
                onPress={() => requireAuth('sendChallenge', () => router.push('/challenges'))}
              />
            </View>
            <View style={styles.gridRow}>
              <ActionCard
                width={actionW}
                title={t('home.playersTitle')}
                description={t('home.playersBody')}
                metaLabel={t('home.playersMetaLabel')}
                metaValue={countLabel(st?.playersNearby)}
                metaLoading={stats.status === 'loading'}
                sampleLabel={sample}
                art="players"
                onPress={() => router.push('/players')}
              />
              <ActionCard
                width={actionW}
                title={t('home.organiseTitle')}
                subtitle={t('home.organiseSub')}
                description={t('home.organiseBody')}
                metaLabel={t('home.organiseMetaLabel')}
                metaValue={countLabel(st?.tournamentsThisMonth)}
                metaLoading={stats.status === 'loading'}
                sampleLabel={sample}
                art="organise"
                accessibilityHint={isGuest ? t('home.signInHint') : undefined}
                onPress={() => requireAuth('createTournament', () => router.push('/organise'))}
              />
            </View>
          </View>

          {/* B2 · clubs banner */}
          <View style={styles.banner}>
            <ClubsBanner title={t('home.clubsBanner')} seeAll={t('home.seeAllLower')} onPress={() => router.push('/groups')} />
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

/** Same-size white card used for error / filtered-empty, so no blank card ever shows. */
function MessageCard({
  width,
  icon,
  text,
  action,
  onAction,
}: {
  width: number;
  icon: 'cloud-offline-outline' | 'calendar-outline';
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={[styles.message, { width }]} accessibilityRole="alert">
      <Ionicons name={icon} size={32} color={colors.cardText} />
      <Text variant="body" color="cardText" align="center">
        {text}
      </Text>
      <Button label={action} variant="secondary" size="sm" onPress={onAction} style={styles.center} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  center: { alignSelf: 'center' },

  navy: { backgroundColor: colors.navy, paddingBottom: 36 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  greetingCol: { flex: 1, minWidth: 0, marginLeft: 10 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, alignSelf: 'flex-start', maxWidth: '100%' },
  locationText: { fontSize: 14, flexShrink: 1 },
  heart: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  teamsBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginLeft: 16 - (touch.min - 28) / 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamsLabel: { fontSize: 8, lineHeight: 10 },

  hero: { marginTop: 20, paddingHorizontal: PAD },
  subtitle: { fontSize: 14, lineHeight: 20, opacity: 0.85, marginTop: 4 },

  liveHeading: { marginTop: 24, marginLeft: PAD },
  carouselWrap: { marginTop: 16, minHeight: LIVE_CARD.height },

  segments: { marginTop: 22, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  segment: { width: 14, height: 4, borderRadius: 2, backgroundColor: colors.onNavy },
  segmentOn: { width: 40, backgroundColor: colors.lime },

  tilesWrap: { marginTop: 26 },
  tiles: { paddingHorizontal: PAD, gap: SPORT_TILE.gap },
  exploreAll: { marginTop: 10, alignSelf: 'flex-end', marginRight: PAD, minHeight: 24, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },

  sheet: {
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: PAD,
    paddingTop: 28,
  },
  statsError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.sheet,
  },
  retryBtn: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: spacing.md },
  grid: { gap: 16 },
  gridRow: { flexDirection: 'row', gap: 14 },
  banner: { marginTop: 20 },

  message: {
    height: LIVE_CARD.height,
    borderRadius: LIVE_CARD.radius,
    backgroundColor: colors.surface,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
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
