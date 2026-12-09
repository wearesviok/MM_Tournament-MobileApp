import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CorporateBanner } from '@/components/home/CorporateBanner';
import { HeroBanner } from '@/components/home/HeroBanner';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { ActionCard } from '@/components/ui/ActionCard';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ClubCard, ClubCardSkeleton } from '@/components/ui/ClubCard';
import { LiveCardSkeleton, LiveMatchCard, PromoCard } from '@/components/ui/LiveMatchCard';
import { PageDots } from '@/components/ui/PageDots';
import { PressableScale } from '@/components/ui/Pressable';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SPORT_TILE, SportTile, sportTileWidth } from '@/components/ui/SportTile';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { TournamentCard, TournamentCardSkeleton } from '@/components/ui/TournamentCard';
import { data, homeSections, useAsync, type Area, type Group, type HomePromo, type Match, type Sport, type Tournament } from '@/data';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { colors, radius, spacing, touch } from '@/theme';
import { formatINR } from '@/utils/format';

/** "25+" for big counts, exact below 25. */
/** Importance of a live match for the Home carousel: final > semi > quarter > the rest. */
const stageWeight = (stage?: string) => {
  const s = (stage ?? '').toLowerCase();
  return s.startsWith('final') ? 4 : s.startsWith('semi') ? 3 : s.startsWith('quarter') ? 2 : 1;
};
const countLabel = (n?: number) => (n === undefined ? undefined : n >= 25 ? `${Math.floor(n / 5) * 5}+` : String(n));

const PAD = 14;
const SHEET_OVERLAP = 24;
const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
const TILE_SPORTS: Sport[] = ['cricket', 'football', 'badminton', 'pickleball', 'basketball', 'cycling'];

/**
 * Home v2 (390 pt base): Maidaan Blue hero (profile header, lime slash,
 * athlete, headline) → Cool White sheet overlapping by 24 pt with 4 action
 * cards → Explore sports → Live now → Upcoming tournaments → Clubs &
 * communities → floating dock. All colours from theme tokens.
 */
export function HomeScreen() {
  const { t } = useT();
  const { area, setArea, isGuest, user } = useSession();
  const { requireAuth } = useLoginGate();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const toast = useToast();

  const [sport, setSport] = useState<Sport | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [tourPage, setTourPage] = useState(0);
  const [clubPage, setClubPage] = useState(0);

  const feed = useAsync(() => data.getHomeFeed(area), [area]);
  const stats = useAsync(() => data.getHomeStats(area), [area]);
  const show = homeSections(data.features);
  const groups = useAsync(() => data.listGroups(area), [area]);

  // Sport tile filters Live now, Clubs and Upcoming tournaments.
  const live = useMemo<Match[]>(() => (feed.status === 'success' ? feed.data.live.filter((m) => !sport || m.sport === sport) : []), [feed, sport]);
  const upcoming = useMemo<Tournament[]>(
    () => (feed.status === 'success' ? feed.data.upcomingTournaments.filter((x) => !sport || x.sport === sport) : []),
    [feed, sport],
  );
  const clubs = useMemo<Group[]>(() => (groups.status === 'success' ? groups.data.filter((g) => !sport || g.sport === sport) : []), [groups, sport]);

  // Mockup: ~360 pt hero (header, 4-line headline, tagline) incl. the 24 pt sheet overlap.
  const heroH = insets.top + 360;
  const cardW = (width - PAD * 2 - 12) / 2;
  const tileW = sportTileWidth(width);
  const liveW = width - PAD * 2;
  // Upcoming tournament cards: ~40 pt of the next card peeks on the right.
  const tourW = width - PAD * 2 - 40;
  // Community cards: ~68% of the screen so the next card clearly peeks.
  const clubW = Math.round(width * 0.68);
  const st = stats.status === 'success' ? stats.data : undefined;
  const unread = !isGuest ? (st?.unreadNotifications ?? 0) : 0;
  const firstName = isGuest ? t('home.guestName') : (user?.name.split(' ')[0] ?? '');

  const openMatch = useCallback((id: string) => router.push({ pathname: '/match/[id]', params: { id } }), []);
  const openTournament = useCallback((id: string) => router.push({ pathname: '/tournament/[id]', params: { id } }), []);
  const openClub = useCallback((id: string) => router.push({ pathname: '/groups/[id]', params: { id } }), []);
  const joinClub = useCallback((id: string) => requireAuth('joinGroup', () => router.push({ pathname: '/groups/[id]', params: { id } })), [requireAuth]);
  const organise = useCallback(() => requireAuth('createTournament', () => router.push('/organise')), [requireAuth]);
  const toggleSport = useCallback((sp: Sport) => {
    setSport((cur) => (cur === sp ? null : sp));
    setPage(0);
    setTourPage(0);
  }, []);

  const communities = clubs;
  const onClubScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(communities.length - 1, Math.round(e.nativeEvent.contentOffset.x / (clubW + TOUR_GAP))));
    if (p !== clubPage) setClubPage(p);
  };

  const onTourScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(upcoming.length - 1, Math.round(e.nativeEvent.contentOffset.x / (tourW + TOUR_GAP))));
    if (p !== tourPage) setTourPage(p);
  };

  // Carousel = the 2 most important live matches, then equipment rentals / offers (5 slides max).
  const promos = feed.status === 'success' ? (feed.data.promos ?? []) : [];
  const topLive = [...live].sort((a, b) => stageWeight(b.stage) - stageWeight(a.stage) || b.lastUpdated.localeCompare(a.lastUpdated)).slice(0, 2);
  const slides: ({ k: 'live'; m: Match } | { k: 'promo'; p: HomePromo })[] = [
    ...topLive.map((m) => ({ k: 'live' as const, m })),
    ...promos.map((p) => ({ k: 'promo' as const, p })),
  ].slice(0, 5);
  const openPromo = (p: HomePromo) =>
    p.tournamentId ? router.push({ pathname: '/tournament/[id]', params: { id: p.tournamentId } }) : toast.show(`${p.title}: store coming soon`); // TODO(ads): open the advertiser link

  // Auto-advance the carousel to the right every 2 s, looping back to the start,
  // only while Home is on screen. A swipe inside the carousel stops it (the user is
  // looking at a card); a tap anywhere inside the carousel starts it again.
  const carouselRef = useRef<FlatList<(typeof slides)[number]>>(null);
  const [userTookOver, setUserTookOver] = useState(false);
  /** When the carousel last moved itself (its own scroll events are ignored for ~0.8 s). */
  const lastAutoAt = useRef(0);
  const reduced = useReducedMotion();
  const slideCount = slides.length;
  // The hero athlete only animates while Home is the visible screen.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      if (slideCount < 2 || userTookOver) return;
      const id = setInterval(() => {
        setPage((cur) => {
          const next = (cur + 1) % slideCount;
          lastAutoAt.current = Date.now();
          carouselRef.current?.scrollToOffset({ offset: next * (liveW + PAD), animated: !reduced });
          return next;
        });
      }, 2000);
      return () => clearInterval(id);
    }, [slideCount, liveW, reduced, userTookOver]),
  );
  // Swipe inside the carousel = stop auto-move. A tap (touch without a swipe)
  // anywhere inside it = resume. A tap on a card still opens that card.
  const dragged = useRef(false);
  const touchX = useRef(0);
  const onCarouselTouchStart = (e: GestureResponderEvent) => {
    dragged.current = false;
    touchX.current = e.nativeEvent.pageX;
  };
  // A finger that moves more than ~10 pt sideways is a swipe, not a tap.
  const onCarouselTouchMove = (e: GestureResponderEvent) => {
    if (!dragged.current && Math.abs(e.nativeEvent.pageX - touchX.current) > 10) onCarouselDrag();
  };
  const onCarouselDrag = () => {
    dragged.current = true;
    if (!userTookOver) setUserTookOver(true);
  };
  const onLiveScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / (liveW + PAD))));
    if (p !== page) setPage(p);
    // Any scroll that isn't the carousel's own auto-move is the user swiping.
    if (Date.now() - lastAutoAt.current > 800) onCarouselDrag();
  };
  const onCarouselTouchEnd = () => {
    if (!dragged.current && userTookOver) setUserTookOver(false);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={{ paddingBottom: tabSpace }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => {
              feed.reload();
              stats.reload();
              groups.reload();
            }}
            tintColor={colors.blue}
          />
        }
      >
        {/* ===== 2 · HERO ===== */}
        <HeroBanner
          height={heroH}
          topInset={insets.top}
          active={focused}
          header={
            <ProfileHeader
              name={firstName}
              isGuest={isGuest}
              area={area}
              unread={unread}
              onAvatar={() => (isGuest ? requireAuth('account', () => router.navigate('/(tabs)/passport')) : router.navigate('/(tabs)/passport'))}
              onLocation={() => setAreaOpen(true)}
              onSearch={() => router.push('/search')}
              onNotifications={() => router.push('/notifications')}
            />
          }
        />

        {/* ===== Cool White sheet ===== */}
        <View style={styles.sheet}>
          {/* 3 · Live + promos carousel (no heading): live matches mixed with upcoming
              tournaments and sponsored ads. Hidden when there's nothing to show. */}
          {feed.status === 'loading' ? (
            <View style={styles.carousel}>
              <LiveCardSkeleton width={liveW} />
            </View>
          ) : feed.status === 'error' ? (
            <View style={styles.carousel}>
              <RetryRow label={feed.offline ? t('home.offlineBanner') : t('home.liveError')} onRetry={feed.reload} />
            </View>
          ) : slides.length > 0 ? (
            <View style={styles.carousel}>
              <FlatList
                ref={carouselRef}
                data={slides}
                keyExtractor={(x) => (x.k === 'live' ? x.m.id : x.p.id)}
                renderItem={({ item }) =>
                  item.k === 'live' ? <LiveMatchCard match={item.m} width={liveW} onPress={openMatch} /> : <PromoCard promo={item.p} width={liveW} onPress={openPromo} />
                }
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={liveW + PAD}
                snapToAlignment="start"
                decelerationRate="fast"
                disableIntervalMomentum
                onScroll={onLiveScroll}
                onScrollBeginDrag={onCarouselDrag}
                onTouchStart={onCarouselTouchStart}
                onTouchMove={onCarouselTouchMove}
                onTouchEnd={onCarouselTouchEnd}
                scrollEventThrottle={32}
                ItemSeparatorComponent={Gap}
                style={styles.bleed}
                contentContainerStyle={[styles.bleedContent, styles.carouselPad]}
                accessibilityLabel="Live matches and featured"
              />
              <View style={styles.carouselDots}>
                <PageDots count={slides.length} active={page} max={8} />
              </View>
            </View>
          ) : null}

          {/* 4 · action cards */}
          <View style={styles.grid}>
            <ActionCard
              width={cardW}
              art="join"
              title={t('home.joinTitle')}
              description={t('home.joinBody')}
              metaPrefix={t('home.metaFrom')}
              metaValue={st?.minEntryFee ? formatINR(st.minEntryFee) : undefined}
              metaLoading={stats.status === 'loading'}
              onPress={() => router.navigate('/(tabs)/tournaments')}
            />
            <ActionCard
              width={cardW}
              art="challenge"
              title={t('home.challengeTitle')}
              description={t('home.challengeBody')}
              metaValue={countLabel(st?.activeTeams)}
              metaLabel={t('home.metaTeams')}
              metaLoading={stats.status === 'loading'}
              isSample={st?.isSample}
              hint={isGuest ? t('home.signInHint') : undefined}
              onPress={() => requireAuth('sendChallenge', () => router.push('/challenges'))}
            />
            <ActionCard
              width={cardW}
              art="players"
              title={t('home.playersTitle')}
              description={t('home.playersBody')}
              metaValue={countLabel(st?.playersNearby)}
              metaLabel={t('home.metaPlayers')}
              metaLoading={stats.status === 'loading'}
              isSample={st?.isSample}
              onPress={() => router.push('/players')}
            />
            <ActionCard
              width={cardW}
              art="organise"
              title={t('home.organiseTitle')}
              description={t('home.organiseBody')}
              metaValue={countLabel(st?.tournamentsThisMonth)}
              metaLabel={t('home.metaThisMonth')}
              metaLoading={stats.status === 'loading'}
              isSample={st?.isSample}
              hint={isGuest ? t('home.signInHint') : undefined}
              onPress={organise}
            />
          </View>

          {/* 5 · Explore sports */}
          <View style={styles.section}>
            <SectionHeader title={t('home.exploreSports')} link={t('home.view40')} onLink={() => router.push('/sports')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.bleedContent, styles.tiles]}>
              {TILE_SPORTS.map((sp) => (
                <SportTile
                  key={sp}
                  kind="sport"
                  width={tileW}
                  sport={sp}
                  label={t(`sports.${sp}`)}
                  selected={sport === sp}
                  hint={sport === sp ? t('home.sportHintClear') : t('home.sportHintSelect')}
                  onPress={toggleSport}
                />
              ))}
              <SportTile kind="more" width={tileW} label={t('home.more')} hint={t('home.moreHint')} onPress={() => router.push('/sports')} />
            </ScrollView>
          </View>

          {/* 6 · Upcoming tournaments */}
          <View style={styles.section}>
            <SectionHeader title={t('home.upcoming')} link={t('home.viewAll')} onLink={() => router.navigate('/(tabs)/tournaments')} />
            <Text variant="v2Meta" color="muted" style={styles.subhead} numberOfLines={1}>
              {t('home.swipeToExplore')}
            </Text>
            {feed.status === 'loading' ? (
              <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.bleedContent, styles.rowGap]}>
                <TournamentCardSkeleton width={tourW} />
                <TournamentCardSkeleton width={tourW} />
              </ScrollView>
            ) : feed.status === 'error' ? (
              <RetryRow label={t('home.sectionError')} onRetry={feed.reload} />
            ) : upcoming.length > 0 ? (
              <>
                {/* Horizontal swipe row: next card peeks on the right. */}
                <FlatList
                  data={upcoming}
                  keyExtractor={(x) => x.id}
                  renderItem={({ item }) => <TournamentCard tournament={item} width={tourW} onPress={openTournament} />}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={tourW + TOUR_GAP}
                  snapToAlignment="start"
                  decelerationRate="fast"
                  disableIntervalMomentum
                  onScroll={onTourScroll}
                  scrollEventThrottle={32}
                  ItemSeparatorComponent={TourGap}
                  style={styles.bleed}
                  contentContainerStyle={styles.bleedContent}
                />
                <View style={styles.dots}>
                  <PageDots count={upcoming.length} active={tourPage} />
                </View>
              </>
            ) : (
              <View style={styles.empty}>
                <Text variant="v2Name" color="ink" align="center" numberOfLines={2}>
                  {t('home.emptyTournaments', { area })}
                </Text>
                <Button label={t('home.organiseOne')} size="sm" onPress={organise} style={styles.center} />
              </View>
            )}
          </View>

          {/* 7 · Clubs & communities (reference: "Find your sports community") */}
          {show.clubs && (
            <View style={styles.section}>
              <View style={styles.communityHead}>
                <Text variant="liveTitle" color="ink" accessibilityRole="header" numberOfLines={2} style={styles.flex} maxFontSizeMultiplier={1.2}>
                  {t('home.clubs')}
                </Text>
                <PressableScale onPress={() => router.push('/groups')} accessibilityRole="link" accessibilityLabel={`${t('home.viewAll')}: ${t('home.clubs')}`} style={styles.viewAll} hitSlop={4}>
                  <Text variant="v2BodyBold" color="blue" numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    {t('home.viewAll')} ›
                  </Text>
                </PressableScale>
              </View>
              <Text variant="v2Body" color="muted" numberOfLines={2} style={styles.communitySub}>
                {t('home.clubsSub')}
              </Text>
              {groups.status === 'loading' ? (
                <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.bleedContent, styles.rowGap]}>
                  <ClubCardSkeleton width={clubW} />
                  <ClubCardSkeleton width={clubW} />
                </ScrollView>
              ) : groups.status === 'error' ? (
                <RetryRow label={t('home.sectionError')} onRetry={groups.reload} />
              ) : communities.length > 0 ? (
                <>
                  <FlatList
                    data={communities}
                    keyExtractor={(g) => g.id}
                    renderItem={({ item }) => <ClubCard group={item} width={clubW} onOpen={openClub} onJoin={joinClub} />}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={clubW + TOUR_GAP}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    disableIntervalMomentum
                    onScroll={onClubScroll}
                    scrollEventThrottle={32}
                    ItemSeparatorComponent={TourGap}
                    style={styles.bleed}
                    contentContainerStyle={styles.bleedContent}
                  />
                  <View style={styles.dots}>
                    <PageDots count={communities.length} active={clubPage} />
                  </View>
                </>
              ) : (
                <View style={styles.blueCard}>
                  <Text variant="v2Section" color="onBlue" numberOfLines={2} style={styles.flex}>
                    {t('home.exploreClubsTitle')}
                  </Text>
                  <Button label={t('home.exploreClubsBtn')} size="sm" onPress={() => router.push('/groups')} />
                </View>
              )}
            </View>
          )}


          {/* 8 · Corporate sports events (last) */}
          <View style={styles.section}>
            <CorporateBanner onBook={() => router.push('/corporate')} />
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
              <Ionicons name={a === area ? 'radio-button-on' : 'radio-button-off'} size={22} color={a === area ? colors.blue : colors.muted} />
              <Text variant={a === area ? 'bodyStrong' : 'body'} color="ink" style={styles.flex} numberOfLines={1}>
                {a}
              </Text>
              <Text variant="caption" color="muted" numberOfLines={1}>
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

const Gap = () => <View style={{ width: PAD }} />;
const TOUR_GAP = 12;
const TourGap = () => <View style={{ width: TOUR_GAP }} />;

function RetryRow({ label, onRetry }: { label: string; onRetry: () => void }) {
  const { t } = useT();
  return (
    <View style={styles.retry} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={colors.blue} />
      <Text variant="v2Body" color="ink" style={styles.flex} numberOfLines={2}>
        {label}
      </Text>
      <PressableScale onPress={onRetry} accessibilityRole="button" style={styles.retryBtn} hitSlop={4}>
        <Text variant="v2BodyBold" color="blue" numberOfLines={1}>
          {t('common.retry')}
        </Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  center: { alignSelf: 'center' },
  sheet: {
    marginTop: -SHEET_OVERLAP,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: PAD,
    paddingTop: 18,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  section: { marginTop: 22 },
  carousel: { marginBottom: 10, marginTop: -6 },
  // Room for the cards' projected shadow (the list clips its content).
  carouselPad: { paddingTop: 6, paddingBottom: 40 },
  // Carousels bleed to the screen edges but keep the 14 pt gutter as content padding.
  bleed: { marginHorizontal: -PAD },
  bleedContent: { paddingHorizontal: PAD },
  dots: { marginTop: 10 },
  carouselDots: { marginTop: -26 },
  subhead: { marginTop: -10, marginBottom: 10 },
  communityHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  viewAll: { minHeight: touch.min, justifyContent: 'center', paddingLeft: 8 },
  communitySub: { marginTop: 2, marginBottom: 16 },
  rowGap: { gap: TOUR_GAP },
  tiles: { gap: SPORT_TILE.gap },
  blueCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.blue },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  retryBtn: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: spacing.md },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 9, marginBottom: 8, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  skelBody: { flex: 1, gap: 6 },
  areaList: { maxHeight: 420 },
  areaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
