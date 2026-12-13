import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { PageBackground } from '@/components/ui/PageBackground';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { useSelectAnim } from '@/components/ui/useSelectAnim';
import { catalogById } from '@/data/sportsCatalog';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import { listTournaments, type JoinTournamentItem, type ListParams, type ListResult } from '@/services/tournaments';
import { TournamentHeader } from './HelloHeader';
import { UpNext } from './my';
import { PageDots } from '@/components/ui/PageDots';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { ch, fontFamily, jt, lv } from '@/theme';
import { nextRange, presetRange } from './format';
import { FeaturedCard, featuredClosesIn, FiltersSheet, ListSkeleton, SectionRow, select, SortSheet, sortLabel, TournamentRow } from './parts';
import { CORE_SPORTS, isActiveSport } from '@/data/types';
import { ModeSwitch, MyTournamentsPane, OrganiseCard, type TournamentsMode } from '@/screens/organise/TournamentsTabParts';

const CHIP_SPORTS: readonly string[] = CORE_SPORTS;
const PAGE = 20;
const FEAT_GAP = 12;

type Row = JoinTournamentItem;

/** Tournament filters share the Home sport tiles' selection look: Neon Lime fill + Deep Navy text when on, fading in over 200 ms. */
const LIME_ON = { bg: jt.lime, border: jt.lime };
const CHIP_OFF = { bg: jt.white, border: jt.line };
const QUICK_OFF = { bg: jt.white, border: jt.dash };
function SelectPill({ on, off, style, children }: { on: boolean; off: { bg: string; border: string }; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const anim = useSelectAnim(on, off, LIME_ON, 1.04);
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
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
 * cool sheet) the live map, search, sport chips, quick filters, Featured and
 * the list. Range, date, sport, search and filters all drive map + list.
 */
export function TournamentListScreen() {
  const insets = useSafeAreaInsets();
  // Featured cards: the next card peeks in by ~24 pt.
  const featW = useWindowDimensions().width - 40 - 24;
  const tabSpace = useTabBarSpace();
  const { user } = useSession();
  const j = useJoin();
  const { ensureLocation } = j;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [mode, setMode] = useState<TournamentsMode>('explore');
  const { upcoming } = j;
  const [qText, setQText] = useState(j.q);
  const q = useDebounced(qText, 250);
  const { setQ } = j;
  // Share the (debounced) search with the full map.
  useEffect(() => setQ(q), [q, setQ]);
  const listRef = useRef<FlatList<Row>>(null);
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const searchY = useRef(0);
  const blueH = useRef(0);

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
    try {
      apply(await fetchFirst());
    } catch {
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  };

  const loadMore = async () => {
    if (!hasMore || moreLoading) return;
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

  const quickActive = !!(q || j.filters.solo || j.filters.beginner || j.filters.prize20k);
  const featuredList = !quickActive ? (mapRes?.items ?? []).filter((t) => t.featured) : [];
  const featuredIds = new Set(featuredList.map((t) => t.id));
  const listItems = items.filter((t) => !featuredIds.has(t.id));
  const [featIdx, setFeatIdx] = useState(0);
  const featured = featuredList[Math.min(featIdx, featuredList.length - 1)];

  const userSports = (user?.skills?.map((s) => s.sport) ?? []).filter((s) => catalogById(s) && isActiveSport(s));
  const chipSports = [...new Set([...userSports, ...CHIP_SPORTS])];

  const open = useCallback((t: JoinTournamentItem) => {
    select();
    router.push({ pathname: '/tournament/[id]', params: { id: t.id } });
  }, []);
  const setFilter = (k: 'solo' | 'beginner' | 'prize20k') => {
    select();
    j.setFilters({ ...j.filters, [k]: !j.filters[k] });
  };
  const next = nextRange(j.rangeKm);

  const rows: Row[] = status === 'ready' && mode === 'explore' ? listItems : [];

  const header = (
    <View>
      {/* ── white top ── */}
      <View style={[styles.top, { paddingTop: insets.top + 12 }]} onLayout={(e) => (blueH.current = e.nativeEvent.layout.height)}>
        <TournamentHeader
          onSearch={() => {
            listRef.current?.scrollToOffset({ offset: Math.max(0, searchY.current - 80), animated: true });
            setTimeout(() => searchRef.current?.focus(), 250);
          }}
        />
      </View>

      {/* ── cool sheet ── */}
      <View style={styles.sheet}>
        <>
          {/* Page title, same style as "Challenge" on the Challenges page. */}
          <T size={34} w={800} color={ch.text} accessibilityRole="header" style={styles.pageTitle}>
            Tournaments
          </T>
          <OrganiseCard />
          <ModeSwitch value={mode} onChange={setMode} />
          {mode === 'mine' ? (
            <MyTournamentsPane />
          ) : (
            <>
              {!!upcoming?.length && <UpNext list={upcoming} onPress={() => router.push({ pathname: '/my-tournaments', params: { sub: 'upcoming' } })} />}
              <View
                style={styles.searchRow}
                onLayout={(e) => {
                  searchY.current = blueH.current + e.nativeEvent.layout.y;
                }}
              >
                <View style={styles.search}>
                  <Ionicons name="search" size={19} color={jt.mute} />
                  <TextInput
                    ref={searchRef}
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
                <Pressable onPress={() => setSheet('filters')} accessibilityRole="button" accessibilityLabel="Filters" style={styles.filterBtn}>
                  <MaterialCommunityIcons name="tune-variant" size={22} color={jt.lime} />
                </Pressable>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips} accessibilityRole="tablist">
                {[undefined, ...chipSports].map((id) => {
                  const on = j.sport === id;
                  const sp = id ? catalogById(id) : undefined;
                  return (
                    <Pressable
                      key={id ?? 'all'}
                      onPress={() => {
                        select();
                        j.setSport(id);
                      }}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={sp?.name ?? 'All sports'}
                    >
                      <SelectPill on={on} off={CHIP_OFF} style={styles.chip}>
                        <View style={[styles.chipIcon, on && styles.chipIconOn]}>
                          {sp ? <CatalogGlyph icon={sp.icon} size={15} color={jt.blue} /> : <MaterialCommunityIcons name="view-grid-outline" size={14} color={jt.blue} />}
                        </View>
                        <T size={13.5} w={on ? 800 : 700} color={jt.blue} numberOfLines={1}>
                          {sp?.name ?? 'All'}
                        </T>
                      </SelectPill>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.quick}>
                {(
                  [
                    ['solo', 'Solo entry'],
                    ['beginner', 'Beginner friendly'],
                    ['prize20k', 'Prize ₹20k+'],
                  ] as const
                ).map(([k, label]) => {
                  const on = !!j.filters[k];
                  return (
                    <Pressable key={k} onPress={() => setFilter(k)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                      <SelectPill on={on} off={QUICK_OFF} style={[styles.quickPill, !on && styles.quickDash]}>
                        <T size={12.5} w={on ? 800 : 700} color={jt.blue} numberOfLines={1}>
                          {label}
                        </T>
                      </SelectPill>
                    </Pressable>
                  );
                })}
              </View>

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
                <SectionRow
                  title={featured ? 'More tournaments' : 'Tournaments'}
                  right={
                    <Pressable onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel={`Sort: ${sortLabel(j.sort)}. Change`} hitSlop={10}>
                      <T size={12.5} w={700} color={jt.mute}>
                        Sort:{' '}
                        <T size={12.5} w={900} color={jt.deep}>
                          {sortLabel(j.sort)}
                        </T>
                      </T>
                    </Pressable>
                  }
                />
              </View>
              {status === 'loading' && <ListSkeleton />}
              {status === 'error' && (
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
              {status === 'ready' && listItems.length === 0 && !featured && (
                <View style={styles.msgCard}>
                  <T size={15} w={800} color={jt.ink} lh={21}>
                    No tournaments match. Try a bigger range, another date or sport.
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
            </>
          )}
        </>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TournamentRow t={item} onPress={open} style={styles.rowWrap} registered={j.registeredIds.has(item.id)} />}
        ListHeaderComponent={header}
        ListFooterComponent={moreLoading ? <ActivityIndicator color={jt.blue} style={styles.more} /> : undefined}
        onEndReached={mode === 'explore' ? loadMore : undefined}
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
      <FiltersSheet visible={sheet === 'filters'} value={j.filters} onChange={j.setFilters} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  list: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  top: {
    paddingBottom: 14,
  },
  pageTitle: { fontFamily: fontFamily.bodyHeavyItalic, lineHeight: 40, marginTop: 18, paddingHorizontal: 20 },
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
  chipsScroll: { marginTop: 14, flexGrow: 0 },
  chips: { paddingHorizontal: 20, gap: 8 },
  chip: {
    height: 40,
    borderRadius: 20,
    backgroundColor: jt.white,
    borderWidth: 1.5,
    borderColor: jt.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 14,
  },
  chipIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: jt.cool,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipIconOn: { backgroundColor: jt.white },
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 10,
  },
  quickPill: {
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  quickDash: { borderStyle: 'dashed' },
  block: { marginTop: 22 },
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
