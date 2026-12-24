import { useNotificationCenter } from '@/services/notifyCenter';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { CommunityBubbles } from '@/components/home/CommunityBubbles';
import { CorporateBanner } from '@/components/home/CorporateBanner';
import { EarnRewards } from '@/components/home/EarnRewards';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { ActionCard } from '@/components/ui/ActionCard';
import { PageTop } from '@/components/ui/PageTop';
import { PageBackground } from '@/components/ui/PageBackground';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { LiveCarousel, LiveCarouselSkeleton, type LiveSlide } from '@/components/live/LiveCarousel';
import { byClosestFinish } from '@/components/live/liveCardModel';
import { PageDots } from '@/components/ui/PageDots';
import { PressableScale } from '@/components/ui/Pressable';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SPORT_TILE, SportTile } from '@/components/ui/SportTile';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/Text';
import { TournamentCard, TournamentCardSkeleton } from '@/components/ui/TournamentCard';
import { FEATURES } from '@/config/features';
import { data, useAsync, type Area, type Group, type HomePromo, type Match, type Sport, type Tournament } from '@/data';
import { CORE_SPORTS } from '@/data/types';
import { useT } from '@/i18n';
import { useLoginGate, useOpenTournament } from '@/state/loginGate';
import { useScrollTop } from '@/state/useScrollTop';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { colors, lv, radius, spacing, touch } from '@/theme';

/** "25+" for big counts, exact below 25. */
const countLabel = (n?: number) => (n === undefined ? undefined : n >= 25 ? `${Math.floor(n / 5) * 5}+` : String(n));

const PAD = 14;
/** Time on each live / promo card (owner request, Dec 2026). */
const CAROUSEL_MS = 1800;
const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
/** Explore sports: the app's sports (CORE_SPORTS), all in one row. */
const TILE_SPORTS: readonly Sport[] = CORE_SPORTS;
const SPORT_TILE_MIN = 61;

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
  const tabSpace = useTabBarSpace();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollTop('index', list);
  const { width } = useWindowDimensions();
  const toast = useToast();

  const [sport, setSport] = useState<Sport | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const [tourPage, setTourPage] = useState(0);

  const feed = useAsync(() => data.getHomeFeed(area), [area]);
  const stats = useAsync(() => data.getHomeStats(area), [area]);
  const groups = useAsync(() => data.listGroups(area), [area]);

  // Sport tile filters Live now, Clubs and Upcoming tournaments.
  const live = useMemo<Match[]>(() => (feed.status === 'success' ? feed.data.live.filter((m) => !sport || m.sport === sport) : []), [feed, sport]);
  const upcoming = useMemo<Tournament[]>(() => (feed.status === 'success' ? feed.data.upcomingTournaments.filter((x) => !sport || x.sport === sport) : []), [feed, sport]);
  const clubs = useMemo<Group[]>(() => (groups.status === 'success' ? groups.data.filter((g) => !sport || g.sport === sport) : []), [groups, sport]);

  const cardW = (width - PAD * 2 - 16) / 2;
  // All tiles in one row where they fit; on small phones (under ~375 pt) each keeps room for its
  // longest name ("Badminton") and the row scrolls instead of truncating labels.
  const tileW = Math.max(SPORT_TILE_MIN, Math.floor((width - PAD * 2 - (TILE_SPORTS.length - 1) * SPORT_TILE.gap) / TILE_SPORTS.length));
  // Upcoming tournament cards: ~40 pt of the next card peeks on the right.
  const tourW = width - PAD * 2 - 40;
  const st = stats.status === 'success' ? stats.data : undefined;
  const centre = useNotificationCenter();
  const unread = !isGuest ? centre.unread : 0;
  const firstName = isGuest ? t('home.guestName') : (user?.name.split(' ')[0] ?? '');

  const openMatch = useCallback((id: string) => requireAuth('follow', () => router.push({ pathname: '/match/[id]', params: { id } })), [requireAuth]);
  const openTournament = useOpenTournament();
  // On Home a guest is asked to sign in wherever they tap; the Tournaments button in the bar shows them the list.
  const openTournaments = useCallback(() => requireAuth('joinTournament', () => router.navigate('/(tabs)/tournaments')), [requireAuth]);
  const openClub = useCallback((id: string) => requireAuth('joinGroup', () => router.push({ pathname: '/groups/[id]', params: { id } })), [requireAuth]);
  const joinClub = useCallback((id: string) => requireAuth('joinGroup', () => router.push({ pathname: '/groups/[id]', params: { id } })), [requireAuth]);
  const organise = useCallback(() => requireAuth('createTournament', () => router.push('/organise')), [requireAuth]);
  // Corporate events are arranged by our team: the support form opens with the subject filled in.
  const bookCorporate = useCallback(
    () => requireAuth('account', () => router.push({ pathname: '/support/new', params: { topic: 'general', text: t('home.corporateInquiry') } })),
    [requireAuth, t],
  );
  const toggleSport = useCallback((sp: Sport) => {
    setSport((cur) => (cur === sp ? null : sp));
    setTourPage(0);
  }, []);

  const communities = clubs;

  const onTourScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.max(0, Math.min(upcoming.length - 1, Math.round(e.nativeEvent.contentOffset.x / (tourW + TOUR_GAP))));
    if (p !== tourPage) setTourPage(p);
  };

  // Carousel = the 2 live matches closest to their finish, then equipment rentals / offers (5 slides max).
  const promos = feed.status === 'success' ? (feed.data.promos ?? []) : [];
  const slides: LiveSlide[] = [
    ...[...live]
      .sort(byClosestFinish)
      .slice(0, 2)
      .map((m) => ({ k: 'live' as const, m })),
    ...promos.map((p) => ({ k: 'promo' as const, p })),
  ].slice(0, 5);
  const openPromo = (p: HomePromo) =>
    p.tournamentId ? openTournament(p.tournamentId) : requireAuth('account', () => toast.show(`${p.title}: store coming soon`)); // TODO(ads): open the advertiser link

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      {/* Stays in place while the page scrolls. */}
      <PageTop>
        <ProfileHeader
          name={firstName}
          isGuest={isGuest}
          area={area}
          unread={unread}
          onAvatar={() => requireAuth('account', () => router.push('/profile'))}
          onLocation={() => setAreaOpen(true)}
          onNotifications={() => requireAuth('account', () => router.push('/notifications'))}
          onLight
        />
      </PageTop>
      <ScrollView
        ref={list}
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
        {/* ===== Content on the solid background ===== */}
        <View style={styles.sheet}>
          {/* 3 · Live + promos carousel (no heading): live matches mixed with upcoming
              tournaments and sponsored ads. Hidden when there's nothing to show. */}
          {feed.status === 'loading' ? (
            <View style={[styles.carousel, styles.bleed]}>
              <LiveCarouselSkeleton />
            </View>
          ) : feed.status === 'error' ? (
            <View style={styles.carousel}>
              <RetryRow label={feed.offline ? t('home.offlineBanner') : t('home.liveError')} onRetry={feed.reload} />
            </View>
          ) : slides.length > 0 ? (
            <View style={[styles.carousel, styles.bleed]}>
              <LiveCarousel key={sport ?? 'all'} slides={slides} autoMs={CAROUSEL_MS} loop onOpenMatch={openMatch} onOpenPromo={openPromo} />
            </View>
          ) : null}

          {/* 4 · action cards */}
          <View style={styles.grid}>
            <ActionCard
              width={cardW}
              art="join"
              title={t('home.joinTitle')}
              description={t('home.joinBody')}
              metaValue={countLabel(st?.openTournaments)}
              metaLabel={t('home.metaEvents')}
              metaLoading={stats.status === 'loading'}
              onPress={openTournaments}
            />
            <ActionCard
              width={cardW}
              art="challenge"
              title={t('home.challengeTitle')}
              description={t('home.challengeBody')}
              metaValue={countLabel(st?.activeTeams)}
              metaLabel={t('home.metaTeams')}
              metaLoading={stats.status === 'loading'}
              onPress={() => requireAuth('sendChallenge', () => router.navigate('/(tabs)/challenges'))}
            />
            <ActionCard
              width={cardW}
              art="players"
              title={t('home.playersTitle')}
              description={t('home.playersBody')}
              metaValue={countLabel(st?.playersNearby)}
              metaLabel={t('home.metaPlayers')}
              metaLoading={stats.status === 'loading'}
              onPress={() => requireAuth('squad', () => router.push('/players'))}
            />
            <ActionCard
              width={cardW}
              art="venues"
              title={t('home.venuesTitle')}
              description={t('home.venuesBody')}
              metaValue={countLabel(st?.availableVenues)}
              metaLabel={t('home.metaVenues')}
              metaLoading={stats.status === 'loading'}
              onPress={() => requireAuth('bookGround', () => router.push('/venues'))}
            />
          </View>

          {/* 5 · Explore sports */}
          <View style={styles.section}>
            <SectionHeader title={t('home.exploreSports')} />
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
            </ScrollView>
          </View>

          {/* 6 · Upcoming tournaments */}
          <View style={styles.section}>
            <SectionHeader title={t('home.upcoming')} link={t('home.viewAll')} onLink={openTournaments} />
            <Text variant="v2Meta" color="muted" style={styles.subhead} numberOfLines={1}>
              {t('home.swipeToExplore')}
            </Text>
            {feed.status === 'loading' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.bleedContent, styles.rowGap]}>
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
          {FEATURES.clubs ? (
            <View style={styles.section}>
              <View style={styles.communityHead}>
                <Text variant="liveTitle" color="ink" accessibilityRole="header" numberOfLines={2} style={styles.flex} maxFontSizeMultiplier={1.2}>
                  {t('home.clubs')}
                </Text>
                <PressableScale
                  onPress={() => requireAuth('joinGroup', () => router.push('/groups'))}
                  accessibilityRole="link"
                  accessibilityLabel={`${t('home.viewAll')}: ${t('home.clubs')}`}
                  style={styles.viewAll}
                  hitSlop={4}
                >
                  <Text variant="v2BodyBold" color="blue" numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    {t('home.viewAll')} ›
                  </Text>
                </PressableScale>
              </View>
              <Text variant="v2Body" color="muted" numberOfLines={2} style={styles.communitySub}>
                {t('home.clubsSub')}
              </Text>
              {groups.status === 'error' ? (
                <RetryRow label={t('home.sectionError')} onRetry={groups.reload} />
              ) : groups.status === 'loading' || communities.length > 0 ? (
                <CommunityBubbles groups={communities} loading={groups.status === 'loading'} width={width} pad={PAD} onOpen={openClub} onJoin={joinClub} />
              ) : (
                <View style={styles.blueCard}>
                  <Text variant="v2Section" color="onBlue" numberOfLines={2} style={styles.flex}>
                    {t('home.exploreClubsTitle')}
                  </Text>
                  <Button label={t('home.exploreClubsBtn')} size="sm" onPress={() => requireAuth('joinGroup', () => router.push('/groups'))} />
                </View>
              )}
            </View>
          ) : null}

          {/* 7b · Earn More Rewards (refer / shop / steps), after the community section */}
          {FEATURES.rewards ? (
            <View style={styles.section}>
              <EarnRewards width={width} pad={PAD} />
            </View>
          ) : null}

          {/* 8 · Corporate sports events (last) */}
          <View style={styles.section}>
            <CorporateBanner onBook={bookCorporate} />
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

const TOUR_GAP = 12;
const TourGap = () => <View style={{ width: TOUR_GAP }} />;

function RetryRow({ label, onRetry }: { label: string; onRetry: () => void }) {
  const { t } = useT();
  return (
    <View style={styles.retry} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={colors.live} />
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
  // One flat background colour for the whole screen.
  root: { flex: 1, backgroundColor: lv.pageTop },
  flex: { flex: 1, minWidth: 0 },
  center: { alignSelf: 'center' },
  sheet: {
    padding: PAD,
    paddingTop: 10,
  },
  // 16 pt gap: room for the neumorphic cards' soft shadows.
  // marginTop: sits a little lower under the live carousel dots (owner request, Dec 2026).
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 10 },
  section: { marginTop: 22 },
  carousel: { marginBottom: 22 },
  // Carousels bleed to the screen edges but keep the 14 pt gutter as content padding.
  bleed: { marginHorizontal: -PAD },
  bleedContent: { paddingHorizontal: PAD },
  dots: { marginTop: 10 },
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
  skelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  skelBody: { flex: 1, gap: 6 },
  areaList: { maxHeight: 420 },
  areaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
