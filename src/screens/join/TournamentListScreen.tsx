import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { PageBackground } from '@/components/ui/PageBackground';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { catalogById } from '@/data/sportsCatalog';
import { PageTop } from '@/components/ui/PageTop';
import { T } from '@/screens/onboarding/kit';
import { listTournaments, type JoinTournamentItem, type ListParams, type ListResult } from '@/services/tournaments';
import { TournamentHeader } from './HelloHeader';
import { PageDots } from '@/components/ui/PageDots';
import { useScrollTop } from '@/state/useScrollTop';
import { useJoin } from '@/state/join';
import { useT } from '@/i18n';
import { useLoginGate, useOpenTournament } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { fontFamily, jt, lv } from '@/theme';
import { activeFilters, nextRange, presetRange } from './format';
import { FeaturedCard, featuredClosesIn, FiltersSheet, ListSkeleton, SectionRow, select, SortSheet, sortLabel, TournamentRow } from './parts';
import { CORE_SPORTS, isActiveSport } from '@/data/types';
import { OrganiseCard } from '@/screens/organise/TournamentsTabParts';
import { useAsync } from '@/data';
import { loadCatalog } from '@/screens/highlights/model';
import { LoadError } from '@/screens/highlights/parts';
import { RecentResults } from '@/screens/highlights/RecentResults';
import { filterLive, useLiveTournaments } from '@/screens/tournament/liveNow';
import { LiveNowRow } from '@/screens/tournament/LiveNowRow';

const CHIP_SPORTS: readonly string[] = CORE_SPORTS;
const PAGE = 20;
const FEAT_GAP = 12;

type Row = JoinTournamentItem;

/** The three buttons in one card; the chosen one's content is below it. */
type View3 = 'more' | 'potm' | 'recent';
function ViewCard({ value, first, onPick }: { value: View3; first: string; onPick: (v: View3) => void }) {
  const { t } = useT();
  const items = [
    ['more', 'trophy-outline', first],
    ['potm', 'star-outline', t('highlights.potm')],
    ['recent', 'time-outline', t('highlights.recent')],
  ] as const;
  return (
    <View style={styles.views} accessibilityRole="tablist">
      {items.map(([k, icon, label]) => {
        const on = k === value;
        return (
          <Pressable
            key={k}
            onPress={() => {
              select();
              onPick(k);
            }}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            style={[styles.view, on && styles.viewOn]}
          >
            <Ionicons name={icon} size={21} color={on ? jt.ink : jt.lime} />
            <T size={12.5} lh={16} w={800} color={on ? jt.ink : jt.white} align="center" numberOfLines={2} maxFontSizeMultiplier={1.1}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
type Sheet = null | 'filters' | 'sort' | 'area';

function useDebounced<V>(v: V, ms: number) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/**
 * Tournaments tab: Hello header on white, "Tournaments" title, then (on a
 * cool sheet) the live map, search and filters, Featured and
 * the list. Range, date, sport, search and filters all drive map + list.
 */
export function TournamentListScreen() {
  // Featured cards: the next card peeks in by ~24 pt.
  const featW = useWindowDimensions().width - 40 - 24;
  const tabSpace = useTabBarSpace();
  const list = useRef<FlatList>(null);
  useScrollTop('tournaments', list);
  const { user } = useSession();
  const j = useJoin();
  const { ensureLocation } = j;
  const [view, setView] = useState<View3>('more');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [qText, setQText] = useState(j.q);
  const q = useDebounced(qText, 250);
  const { setQ } = j;
  // Share the (debounced) search with the full map.
  useEffect(() => setQ(q), [q, setQ]);

  useEffect(() => ensureLocation(), [ensureLocation]);

  const { from, to } = presetRange(j.datePreset);
  const base = useMemo<ListParams>(
    () => ({
      ...j.centre,
      rangeKm: j.rangeKm,
      dateFrom: from,
      dateTo: to,
      sport: j.sport,
      q,
      filters: j.filters,
      sort: j.sort,
    }),
    [j.centre, j.rangeKm, from, to, j.sport, q, j.filters, j.sort],
  );

  // Map: every match in range (pins + counts). List: paged 20 at a time.
  const [mapRes, setMapRes] = useState<ListResult | null>(null);
  const [items, setItems] = useState<JoinTournamentItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  // Games on right now: follows the sport and search only, not the registration filters.
  const { list: liveAll, reload: reloadLive } = useLiveTournaments();
  const liveList = useMemo(() => liveAll && filterLive(liveAll, j.sport, q), [liveAll, j.sport, q]);
  // Players of the match and latest results, below the list.
  const results = useAsync(loadCatalog, []);
  const fetchFirst = useCallback(() => Promise.all([listTournaments({ ...base, page: 0, pageSize: 500 }), listTournaments({ ...base, page: 0, pageSize: PAGE })]), [base]);
  const apply = useCallback(([all, first]: [ListResult, ListResult]) => {
    setMapRes(all);
    setItems(first.items);
    setPage(0);
    setHasMore(first.hasMore);
    setStatus('ready');
  }, []);
  // Refetch whenever range / date / sport / search / filters / sort change (or after a registration).
  useEffect(() => {
    let alive = true;
    fetchFirst()
      .then((r) => alive && apply(r))
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [fetchFirst, apply, j.version]);
  const load = async (mode: 'retry' | 'refresh') => {
    if (mode === 'retry') setStatus('loading');
    else setRefreshing(true);
    results.reload();
    try {
      const [first] = await Promise.all([fetchFirst(), reloadLive()]);
      apply(first);
    } catch {
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  };

  const loadMore = async () => {
    if (view !== 'more' || !hasMore || moreLoading) return;
    setMoreLoading(true);
    try {
      const next = await listTournaments({
        ...base,
        page: page + 1,
        pageSize: PAGE,
      });
      setItems((prev) => [...prev, ...next.items]);
      setPage(next.page);
      setHasMore(next.hasMore);
    } finally {
      setMoreLoading(false);
    }
  };

  const chosen = activeFilters(j.sport, j.filters);
  const quickActive = !!q || chosen.some((x) => x.off !== 'sport');
  const featuredList = !quickActive ? (mapRes?.items ?? []).filter((t) => t.featured) : [];
  const featuredIds = new Set(featuredList.map((t) => t.id));
  const listItems = items.filter((t) => !featuredIds.has(t.id));
  const [featIdx, setFeatIdx] = useState(0);
  const featured = featuredList[Math.min(featIdx, featuredList.length - 1)];

  const userSports = (user?.skills?.map((s) => s.sport) ?? []).filter((s) => catalogById(s) && isActiveSport(s));
  const chipSports = [...new Set([...userSports, ...CHIP_SPORTS])];

  const { requireAuth } = useLoginGate();
  const openTournament = useOpenTournament();
  const open = useCallback(
    (t: JoinTournamentItem) => {
      select();
      openTournament(t.id);
    },
    [openTournament],
  );
  const next = nextRange(j.rangeKm);

  const rows: Row[] = view === 'more' && status === 'ready' ? listItems : [];

  const header = (
    <View>
      <View style={styles.sheet}>
        <OrganiseCard />
        {/* Explore only: your own tournaments are in Profile › My tournaments. */}
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search" size={19} color={jt.mute} />
            <TextInput
              value={qText}
              onChangeText={setQText}
              placeholder="Search tournaments"
              placeholderTextColor={jt.mute}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search tournaments"
              style={styles.searchInput}
            />
            {!!qText && (
              <Pressable onPress={() => setQText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={jt.mute} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => setSheet('filters')} accessibilityRole="button" accessibilityLabel={chosen.length ? `Filters, ${chosen.length} on` : 'Filters'} style={styles.filterBtn}>
            <MaterialCommunityIcons name="tune-variant" size={22} color={jt.lime} />
            {chosen.length > 0 && (
              <View style={styles.fBadge}>
                <T size={12} w={800} color={jt.ink} maxFontSizeMultiplier={1.1}>
                  {chosen.length}
                </T>
              </View>
            )}
          </Pressable>
        </View>

        {/* What is filtered stays visible; tap one to remove it. */}
        {chosen.length > 0 && (
          <View style={styles.chosen}>
            {chosen.map((x) => (
              <Pressable
                key={x.off}
                onPress={() => {
                  select();
                  if (x.off === 'sport') j.setSport(undefined);
                  else j.setFilters({ ...j.filters, [x.off]: undefined });
                }}
                accessibilityRole="button"
                accessibilityLabel={`Remove filter: ${x.label}`}
                hitSlop={4}
                style={styles.chosenPill}
              >
                <T size={13} w={700} color={jt.lime} numberOfLines={1}>
                  {x.label}
                </T>
                <Ionicons name="close" size={15} color={jt.white} />
              </Pressable>
            ))}
          </View>
        )}

        <LiveNowRow list={liveList} />

        {featured && (
          <View style={styles.block}>
            <SectionRow
              title="Featured"
              right={
                <T size={12.5} w={700} color={jt.blue}>
                  Closes in {featuredClosesIn(featured)}
                </T>
              }
            />
            {featuredList.length === 1 ? (
              <FeaturedCard t={featured} onPress={open} registered={j.registeredIds.has(featured.id)} />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={featW + FEAT_GAP}
                  decelerationRate="fast"
                  disableIntervalMomentum
                  contentContainerStyle={styles.featRow}
                  onScroll={(e) => {
                    const i = Math.round(e.nativeEvent.contentOffset.x / (featW + FEAT_GAP));
                    if (i !== featIdx) setFeatIdx(Math.max(0, Math.min(featuredList.length - 1, i)));
                  }}
                  scrollEventThrottle={32}
                >
                  {featuredList.map((t) => (
                    <FeaturedCard key={t.id} t={t} width={featW} onPress={open} registered={j.registeredIds.has(t.id)} />
                  ))}
                </ScrollView>
                <View style={styles.dots}>
                  <PageDots count={featuredList.length} active={featIdx} />
                </View>
              </>
            )}
          </View>
        )}

        <View style={styles.block}>
          <ViewCard value={view} first={featured ? 'More tournaments' : 'Tournaments'} onPick={(v) => (v === 'more' ? setView(v) : requireAuth('account', () => setView(v)))} />
          {view === 'more' && (
            <View style={styles.sort}>
              <Pressable onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel={`Sort: ${sortLabel(j.sort)}. Change`} hitSlop={10}>
                <T size={12.5} w={700} color={jt.mute}>
                  Sort:{' '}
                  <T size={12.5} w={900} color={jt.deep}>
                    {sortLabel(j.sort)}
                  </T>
                </T>
              </Pressable>
            </View>
          )}
        </View>
        {view === 'more' && status === 'loading' && <ListSkeleton />}
        {view === 'more' && status === 'error' && (
          <View style={styles.msgCard}>
            <T size={15} w={800} color={jt.ink}>
              {"Couldn't load tournaments."}
            </T>
            <Pressable onPress={() => load('retry')} accessibilityRole="button" style={styles.msgBtn}>
              <T size={14} w={900} color={jt.lime}>
                Try again
              </T>
            </Pressable>
          </View>
        )}
        {view === 'more' && status === 'ready' && listItems.length === 0 && !featured && (
          <View style={styles.msgCard}>
            <T size={15} w={800} color={jt.ink} lh={21}>
              {liveList?.length ? 'No tournaments open for registration match. Try a bigger range, another date or sport.' : 'No tournaments match. Try a bigger range, another date or sport.'}
            </T>
            {next && (
              <Pressable onPress={() => j.setRange(next)} accessibilityRole="button" style={styles.msgBtn}>
                <T size={14} w={900} color={jt.lime}>
                  Increase range to {next} km
                </T>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      <PageTop title="Tournaments" about="Explore tournaments, register your team and compete.">
        <TournamentHeader />
      </PageTop>
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TournamentRow t={item} onPress={open} style={styles.rowWrap} registered={j.registeredIds.has(item.id)} />}
        ListHeaderComponent={header}
        ListFooterComponent={
          <>
            {view === 'more' && moreLoading && <ActivityIndicator color={jt.blue} style={styles.more} />}
            {view !== 'more' && results.status === 'loading' && <ListSkeleton />}
            {view !== 'more' && results.status === 'error' && <LoadError offline={results.offline} onRetry={results.reload} />}
            {view !== 'more' && results.status === 'success' && <RecentResults key={`${view}|${j.sport}|${q}`} view={view} c={results.data} sport={j.sport} q={q} />}
          </>
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={jt.blue} colors={[jt.blue]} />}
        contentContainerStyle={{ paddingBottom: tabSpace }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />

      <SortSheet
        visible={sheet === 'sort'}
        value={j.sort}
        onPick={(s) => {
          j.setSort(s);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <FiltersSheet visible={sheet === 'filters'} sports={chipSports} sport={j.sport} onSport={j.setSport} value={j.filters} onChange={j.setFilters} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  list: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  sheet: {
    paddingBottom: 4,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 22,
  },
  search: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    backgroundColor: jt.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    boxShadow: `0px 4px 14px ${jt.shadow6}`,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 15,
    color: jt.ink,
    outlineWidth: 0,
    paddingVertical: 8,
  },
  filterBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: jt.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fBadge: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: jt.lime, borderWidth: 1.5, borderColor: jt.white, alignItems: 'center', justifyContent: 'center' },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginTop: 12 },
  chosenPill: { minHeight: 38, borderRadius: 19, paddingLeft: 14, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: jt.blue },
  block: { marginTop: 22 },
  views: { flexDirection: 'row', gap: 4, marginHorizontal: 20, padding: 6, borderRadius: 24, backgroundColor: jt.deep },
  view: { flex: 1, minWidth: 0, minHeight: 76, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 2, paddingVertical: 8 },
  viewOn: { backgroundColor: jt.lime },
  sort: { alignItems: 'flex-end', paddingHorizontal: 20, marginTop: 14, marginBottom: 10 },
  featRow: { paddingHorizontal: 20, gap: FEAT_GAP },
  dots: { marginTop: 12 },
  rowWrap: { marginHorizontal: 20, marginBottom: 12 },
  msgCard: {
    marginHorizontal: 20,
    borderRadius: 24,
    backgroundColor: jt.white,
    padding: 18,
    gap: 14,
    alignItems: 'flex-start',
  },
  msgBtn: {
    height: 44,
    borderRadius: 22,
    backgroundColor: jt.deep,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  more: { marginVertical: 16 },
});
