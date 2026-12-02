import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { PitchBackdrop } from '@/screens/welcome/Illustrations';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { GroundCard } from '@/components/ui/GroundCard';
import { Header } from '@/components/ui/Header';
import { HighlightThumb } from '@/components/ui/HighlightThumb';
import { PressableScale } from '@/components/ui/Pressable';
import { ScoreCard } from '@/components/ui/ScoreCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { TournamentCard } from '@/components/ui/TournamentCard';
import { CORE_SPORTS, data, groundById, useAsync, type Area, type HomeFeed, type Sport } from '@/data';
import { useT } from '@/i18n';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { colors, gutter, radius, spacing, touch } from '@/theme';

const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];

/** Screen 2: Home dashboard (guest + registered). */
export function HomeScreen() {
  const { t } = useT();
  const { area, setArea, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const [sport, setSport] = useState<Sport | null>(null);
  const [areaOpen, setAreaOpen] = useState(false);
  const feed = useAsync(() => data.getHomeFeed(area), [area]);

  // Client-side sport filter over the feed.
  const f = useMemo<HomeFeed | undefined>(() => {
    if (feed.status !== 'success') return undefined;
    if (!sport) return feed.data;
    const d = feed.data;
    return {
      live: d.live.filter((m) => m.sport === sport),
      upcomingTournaments: d.upcomingTournaments.filter((x) => x.sport === sport),
      nearYou: d.nearYou.filter((x) => x.sport === sport),
      highlights: d.highlights.filter((x) => x.sport === sport),
      grounds: d.grounds.filter((g) => g.sports.includes(sport)),
    };
  }, [feed, sport]);

  const go = (href: Href) => router.push(href);
  const loading = feed.status === 'loading';

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={feed.reload} tintColor={colors.navy} />}
      >
        <Header
          rounded
          leading={
            <PressableScale
              onPress={() => setAreaOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`${t('home.location')}: ${area}, Ernakulam. ${t('home.chooseArea')}`}
              style={styles.location}
            >
              <View style={styles.pin}>
                <Ionicons name="location-sharp" size={16} color={colors.navy} />
              </View>
              <View style={styles.flexShrink}>
                <Text variant="caption" color="onNavyMuted">
                  {t('home.location')}
                </Text>
                <View style={styles.areaRow}>
                  <Text variant="bodyStrong" color="onNavy" numberOfLines={1} style={styles.flexShrink}>
                    {area}, Ernakulam
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={colors.onNavy} />
                </View>
              </View>
            </PressableScale>
          }
        >
          <View style={styles.hero}>
            <Text variant="displayL" color="onNavy">
              {t('home.greeting')}
            </Text>
            <Text variant="body" color="onNavySecondary">
              {t('home.greetingSub', { area })}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
            <Chip label={t('sports.all')} selected={!sport} onPress={() => setSport(null)} tone="onNavy" />
            {CORE_SPORTS.map((s) => (
              <Chip key={s} label={t(`sports.${s}`)} sport={s} selected={sport === s} onPress={() => setSport(sport === s ? null : s)} tone="onNavy" />
            ))}
            <PressableScale onPress={() => router.navigate('/(tabs)/explore')} accessibilityRole="link" style={styles.more} hitSlop={4}>
              <Text variant="bodySStrong" color="lime">
                {t('sports.more')}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.lime} />
            </PressableScale>
          </ScrollView>
        </Header>

        {feed.status === 'error' && feed.offline && (
          <View style={styles.offlineBanner} accessibilityRole="alert">
            <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
            <Text variant="bodySStrong" color="warning" style={styles.flexShrink}>
              {t('home.offlineBanner')}
            </Text>
          </View>
        )}

        {feed.status === 'error' ? (
          <View style={styles.pad}>
            <EmptyState
              kind={feed.offline ? 'offline' : 'error'}
              title={feed.offline ? t('home.offlineTitle') : t('home.errorTitle')}
              body={feed.offline ? t('home.offlineBody') : t('home.errorBody')}
              actionLabel={t('common.retry')}
              onAction={feed.reload}
            />
          </View>
        ) : (
          <>
            {/* LIVE NOW */}
            <Section
              title={t('home.liveNow')}
              accessory={f && f.live.length > 0 ? <CountPill n={f.live.length} /> : null}
              onSeeAll={() => go('/live')}
            >
              {loading ? (
                <Rail>{[0, 1].map((i) => <ScoreSkeleton key={i} />)}</Rail>
              ) : f && f.live.length > 0 ? (
                <Rail>
                  {f.live.map((m) => (
                    <ScoreCard key={m.id} match={m} style={styles.scoreCard} onPress={() => go({ pathname: '/match/[id]', params: { id: m.id } })} />
                  ))}
                </Rail>
              ) : (
                <InlineEmpty icon="radio-outline" title={t('home.emptyLive')} body={t('home.emptyLiveBody')} />
              )}
            </Section>

            {/* UPCOMING TOURNAMENTS */}
            <Section title={t('home.upcoming')} onSeeAll={() => router.navigate('/(tabs)/tournaments')}>
              {loading ? (
                <Rail>{[0, 1].map((i) => <TournamentSkeleton key={i} />)}</Rail>
              ) : f && f.upcomingTournaments.length > 0 ? (
                <Rail>
                  {f.upcomingTournaments.map((tr) => (
                    <TournamentCard key={tr.id} tournament={tr} onPress={() => go({ pathname: '/tournament/[id]', params: { id: tr.id } })} />
                  ))}
                </Rail>
              ) : (
                <InlineEmpty icon="trophy-outline" title={t('home.emptyTournaments')} body={t('home.emptyTournamentsBody')} />
              )}
            </Section>

            {/* NEAR YOU */}
            <Section title={t('home.nearYou')}>
              <View style={styles.list}>
                {loading ? (
                  [0, 1, 2].map((i) => <RowSkeleton key={i} />)
                ) : f && f.nearYou.length > 0 ? (
                  f.nearYou.map((tr) => (
                    <TournamentCard
                      key={tr.id}
                      tournament={tr}
                      variant="compact"
                      distanceKm={groundById(tr.groundId)?.distanceKm}
                      onPress={() => go({ pathname: '/tournament/[id]', params: { id: tr.id } })}
                    />
                  ))
                ) : (
                  <EmptyState
                    icon="navigate-outline"
                    title={t('home.emptyNear', { area })}
                    body={t('home.emptyNearBody')}
                    actionLabel={t('home.browseAll')}
                    onAction={() => router.navigate('/(tabs)/tournaments')}
                  />
                )}
              </View>
            </Section>

            {/* TOP HIGHLIGHTS */}
            <Section title={t('home.highlights')} onSeeAll={() => go('/highlights')}>
              {loading ? (
                <Rail>{[0, 1, 2].map((i) => <ClipSkeleton key={i} />)}</Rail>
              ) : f && f.highlights.length > 0 ? (
                <Rail>
                  {f.highlights.map((h) => (
                    <HighlightThumb key={h.id} clip={h} onPress={() => go({ pathname: '/highlights', params: { start: h.id } })} />
                  ))}
                </Rail>
              ) : (
                <InlineEmpty icon="play-circle-outline" title={t('home.emptyHighlights')} body={t('home.emptyHighlightsBody')} />
              )}
            </Section>

            {/* GROUNDS NEAR YOU */}
            <Section title={t('home.grounds')} onSeeAll={() => router.navigate('/(tabs)/explore')}>
              {loading ? (
                <Rail>{[0, 1].map((i) => <TournamentSkeleton key={i} small />)}</Rail>
              ) : f && f.grounds.length > 0 ? (
                <Rail>
                  {f.grounds.map((g) => (
                    <GroundCard key={g.id} ground={g} onBook={() => requireAuth('bookGround')} onSave={() => requireAuth('save')} />
                  ))}
                </Rail>
              ) : (
                <InlineEmpty icon="map-outline" title={t('home.emptyGrounds')} body={t('home.emptyGroundsBody')} />
              )}
            </Section>
          </>
        )}

        {/* CREATE ACCOUNT BANNER (guests only) */}
        {isGuest && (
          <View style={styles.pad}>
            <Card tone="navy" style={styles.cta}>
              <PitchBackdrop />
              <View style={styles.ctaIcon}>
                <Ionicons name="id-card" size={26} color={colors.navy} />
              </View>
              <Text variant="displayM" color="onNavy">
                {t('home.ctaTitle')}
              </Text>
              <Text variant="body" color="onNavySecondary" style={styles.ctaBody}>
                {t('home.ctaBody')}
              </Text>
              <Button
                label={t('home.ctaButton')}
                iconRight="arrow-forward"
                onPress={() => router.push({ pathname: '/auth/create', params: { returnTo: '/(tabs)' } })}
              />
            </Card>
          </View>
        )}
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

/* ---------- layout helpers ---------- */

function Section({ title, onSeeAll, accessory, children }: { title: string; onSeeAll?: () => void; accessory?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} onSeeAll={onSeeAll} accessory={accessory} />
      {children}
    </View>
  );
}

function Rail({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} decelerationRate="fast">
      {children}
    </ScrollView>
  );
}

function InlineEmpty(props: { icon: 'radio-outline' | 'trophy-outline' | 'play-circle-outline' | 'map-outline'; title: string; body: string }) {
  return (
    <View style={styles.pad}>
      <EmptyState icon={props.icon} title={props.title} body={props.body} />
    </View>
  );
}

function CountPill({ n }: { n: number }) {
  return (
    <View style={styles.count}>
      <View style={styles.countDot} />
      <Text variant="caption" color="onLime">
        {n}
      </Text>
    </View>
  );
}

/* ---------- skeletons ---------- */

function ScoreSkeleton() {
  return (
    <SkeletonGroup style={[styles.scoreCard, styles.skelNavy]}>
      <Skeleton tone="navy" width="60%" height={12} />
      <View style={styles.skelRow}>
        <Skeleton tone="navy" width={30} height={30} r={15} />
        <Skeleton tone="navy" width="50%" />
        <Skeleton tone="navy" width={48} height={22} style={styles.mlAuto} />
      </View>
      <View style={styles.skelRow}>
        <Skeleton tone="navy" width={30} height={30} r={15} />
        <Skeleton tone="navy" width="44%" />
        <Skeleton tone="navy" width={48} height={22} style={styles.mlAuto} />
      </View>
      <Skeleton tone="navy" width="70%" height={12} />
    </SkeletonGroup>
  );
}

function TournamentSkeleton({ small }: { small?: boolean }) {
  return (
    <SkeletonGroup style={[styles.skelCard, { width: small ? 236 : 272 }]}>
      <Skeleton height={small ? 96 : 112} r={0} />
      <View style={styles.skelBody}>
        <Skeleton width="30%" height={10} />
        <Skeleton width="85%" height={18} />
        <Skeleton width="60%" height={12} />
        <Skeleton width="70%" height={12} />
      </View>
    </SkeletonGroup>
  );
}

function RowSkeleton() {
  return (
    <SkeletonGroup style={[styles.skelCard, styles.skelRowCard]}>
      <Skeleton width={64} height={64} r={radius.md} />
      <View style={[styles.flex, styles.skelBody]}>
        <Skeleton width="75%" height={16} />
        <Skeleton width="55%" height={12} />
        <Skeleton width="40%" height={12} />
      </View>
    </SkeletonGroup>
  );
}

function ClipSkeleton() {
  return (
    <SkeletonGroup style={styles.skelClip}>
      <Skeleton width="100%" height="100%" r={radius.lg} />
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  content: { paddingBottom: spacing.xxxl },
  location: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touch.min, alignSelf: 'flex-start', maxWidth: '100%' },
  pin: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  hero: { marginTop: spacing.xl, gap: spacing.xs },
  chipScroll: { marginTop: spacing.lg, marginHorizontal: -gutter },
  chips: { paddingHorizontal: gutter, gap: spacing.sm, alignItems: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: touch.min, paddingHorizontal: spacing.sm },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: gutter,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningTint,
  },
  pad: { paddingHorizontal: gutter, marginTop: spacing.xxl },
  section: { marginTop: spacing.xxxl },
  rail: { paddingHorizontal: gutter, gap: spacing.md, paddingBottom: spacing.sm, paddingTop: 2 },
  list: { paddingHorizontal: gutter, gap: spacing.md },
  scoreCard: { width: 300 },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    height: 22,
  },
  countDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.navy },
  cta: { padding: spacing.xxl, gap: spacing.sm },
  ctaIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  ctaBody: { marginBottom: spacing.md, maxWidth: 320 },
  areaList: { maxHeight: 420 },
  areaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  skelNavy: { backgroundColor: colors.navy, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mlAuto: { marginLeft: 'auto' },
  skelCard: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.surface },
  skelBody: { padding: spacing.md, gap: spacing.sm },
  skelRowCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  skelClip: { width: 148, height: 225 },
});
