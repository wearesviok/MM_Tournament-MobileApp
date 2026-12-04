import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { catalogById } from '@/data/sportsCatalog';
import { data, useAsync, type Area } from '@/data';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import { listTournaments, type JoinTournamentItem, type ListParams, type ListResult } from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { fontFamily, jt } from '@/theme';
import { DATE_PRESETS, nextRange, presetPhrase, presetRange } from './format';
import { JoinMap, type MapCluster } from './JoinMap';
import { zoomForRadius } from '@/components/map/TileMap';
import {
  AreaSheet,
  DateSheet,
  FeaturedCard,
  featuredClosesIn,
  FiltersSheet,
  HeaderTile,
  ListSkeleton,
  RangeSheet,
  SectionRow,
  select,
  SortSheet,
  sortLabel,
  TournamentRow,
} from './parts';

const AREAS: Area[] = ['Kakkanad', 'Edappally', 'Kaloor', 'Vyttila', 'Fort Kochi', 'Panampilly Nagar', 'Palarivattom', 'Thrippunithura', 'Aluva', 'Marine Drive'];
const CHIP_SPORTS = ['cricket', 'football', 'badminton', 'kabaddi', 'pickleball', 'volleyball', 'basketball', 'table-tennis', 'futsal'];
const MAP_H = 230;
const PAGE = 20;

type Sheet = null | 'range' | 'date' | 'filters' | 'sort' | 'area';

function useDebounced<V>(v: V, ms: number) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** Hello header avatar: double ring (3 pt blue gap + 3 pt lime). */
function Avatar({ initials }: { initials?: string }) {
  return (
    <View style={styles.avatarRing}>
      <View style={[styles.avatar, initials ? styles.avatarUser : null]}>
        {initials ? (
          <T size={20} w={900} color={jt.deep} maxFontSizeMultiplier={1}>
            {initials}
          </T>
        ) : (
          <Ionicons name="person" size={28} color={jt.blue} />
        )}
      </View>
    </View>
  );
}

/**
 * "Join a tournament": Hello header + Range / Date tiles on blue, then (on a
 * cool sheet) the live map, search, sport chips, quick filters, Featured and
 * the list. Range, date, sport, search and filters all drive map + list.
 */
export function TournamentListScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tabSpace = useTabBarSpace();
  const { user, isGuest } = useSession();
  const { requireAuth } = useLoginGate();
  const j = useJoin();
  const { ensureLocation } = j;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [qText, setQText] = useState(j.q);
  const q = useDebounced(qText, 250);
  const { setQ } = j;
  // Share the (debounced) search with the full map.
  useEffect(() => setQ(q), [q, setQ]);
  const listRef = useRef<FlatList<JoinTournamentItem>>(null);
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const searchY = useRef(0);
  const blueH = useRef(0);

  useEffect(() => ensureLocation(), [ensureLocation]);
  const stats = useAsync(() => data.getHomeStats(j.area), [j.area]);
  const unread = !isGuest && stats.status === 'success' ? (stats.data.unreadNotifications ?? 0) : 0;

  const { from, to } = presetRange(j.datePreset);
  const base = useMemo<ListParams>(
    () => ({ ...j.centre, rangeKm: j.rangeKm, dateFrom: from, dateTo: to, sport: j.sport, q, filters: j.filters, sort: j.sort }),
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
  const fetchFirst = useCallback(
    () => Promise.all([listTournaments({ ...base, page: 0, pageSize: 500 }), listTournaments({ ...base, page: 0, pageSize: PAGE })]),
    [base],
  );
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
      const next = await listTournaments({ ...base, page: page + 1, pageSize: PAGE });
      setItems((prev) => [...prev, ...next.items]);
      setPage(next.page);
      setHasMore(next.hasMore);
    } finally {
      setMoreLoading(false);
    }
  };

  const quickActive = !!(q || j.filters.solo || j.filters.beginner || j.filters.prize20k);
  const featured = !quickActive ? mapRes?.items.find((t) => t.featured) : undefined;
  const listItems = featured ? items.filter((t) => t.id !== featured.id) : items;

  const firstName = isGuest || !user ? 'Guest' : (user.name.trim().split(/\s+/)[0] ?? 'Guest');
  const initials = !isGuest && user ? user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') : undefined;
  const userSports = (user?.skills?.map((s) => s.sport) ?? []).filter((s) => catalogById(s));
  const chipSports = [...new Set([...userSports, ...CHIP_SPORTS])];

  const open = useCallback((t: JoinTournamentItem) => {
    select();
    router.push({ pathname: '/tournament/[id]', params: { id: t.id } });
  }, []);
  const openMap = (params?: Record<string, string>) => router.push({ pathname: '/tournament/map', params });

  const mapW = width - 40;
  const zoom = zoomForRadius(j.centre.lat, j.rangeKm, Math.min(mapW, MAP_H) / 2 - 18);
  const setFilter = (k: 'solo' | 'beginner' | 'prize20k') => {
    select();
    j.setFilters({ ...j.filters, [k]: !j.filters[k] });
  };
  const next = nextRange(j.rangeKm);

  const header = (
    <View>
      {/* ── blue top ── */}
      <View style={[styles.blue, { paddingTop: insets.top + 14 }]} onLayout={(e) => (blueH.current = e.nativeEvent.layout.height)}>
        <View style={styles.hello}>
          <Pressable
            onPress={() => (isGuest ? requireAuth('account', () => router.push('/profile')) : router.push('/profile'))}
            accessibilityRole="button"
            accessibilityLabel={isGuest ? 'Sign in' : 'Your profile'}
          >
            <Avatar initials={initials} />
          </Pressable>
          <View style={styles.flex}>
            <T size={22} w={900} color={jt.white} numberOfLines={1}>
              <T size={22} w={900} color={jt.lime}>
                Hello
              </T>{' '}
              {firstName}
            </T>
            <Pressable onPress={() => setSheet('area')} accessibilityRole="button" accessibilityLabel={`Location: ${j.placeLabel}. Change`} hitSlop={8} style={styles.place}>
              <Ionicons name="location" size={16} color={jt.white} />
              <T size={14} w={600} color={jt.white90} numberOfLines={1} style={styles.shrink}>
                {j.placeLabel}
              </T>
              <Ionicons name="chevron-down" size={18} color={jt.lime} />
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              listRef.current?.scrollToOffset({ offset: Math.max(0, searchY.current - 80), animated: true });
              setTimeout(() => searchRef.current?.focus(), 250);
            }}
            accessibilityRole="button"
            accessibilityLabel="Search tournaments"
            style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}
          >
            <Ionicons name="search" size={22} color={jt.white} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            style={({ pressed }) => [styles.round, pressed && styles.roundPressed]}
          >
            <Ionicons name="notifications-outline" size={22} color={jt.white} />
            {unread > 0 && <View style={styles.dot} />}
          </Pressable>
        </View>

        <T size={32} w={900} color={jt.white} lh={33} style={styles.title} accessibilityRole="header">
          {'Join a\ntournament'}
        </T>

        <View style={styles.tiles}>
          <HeaderTile kind="range" label="Range" value={`${j.rangeKm} km`} onPress={() => setSheet('range')} />
          <HeaderTile kind="date" label="Date" value={DATE_PRESETS.find((d) => d.id === j.datePreset)!.label} onPress={() => setSheet('date')} />
        </View>
      </View>

      {/* ── cool sheet ── */}
      <View style={styles.sheet}>
        <View style={styles.mapHead}>
          <T size={21} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex}>
            Live map
          </T>
          <Pressable onPress={() => openMap()} accessibilityRole="link" accessibilityLabel="View map" hitSlop={10}>
            <T size={14} w={800} color={jt.deep}>
              View map ›
            </T>
          </Pressable>
        </View>

        <View style={styles.mapCard}>
          <JoinMap
            centre={j.centre}
            you={j.centre}
            zoom={zoom}
            width={mapW - 3}
            height={MAP_H - 3}
            rangeKm={j.rangeKm}
            items={mapRes?.items ?? []}
            onPinPress={(t) => openMap({ focus: t.id })}
            onClusterPress={(c: MapCluster) => openMap({ cluster: c.items.map((i) => i.id).join(',') })}
            onBackgroundPress={() => openMap()}
            backgroundLabel="Open the full map"
          />
          {mapRes && (
            <View style={styles.mapPill} pointerEvents="none">
              <View style={styles.pillDot} />
              <T size={12.5} w={800} color={jt.white} numberOfLines={1}>
                {mapRes.todayCount} today · {mapRes.total} tournaments · {mapRes.venueCount} venues
              </T>
            </View>
          )}
          {j.locationStatus === 'denied' && (
            <View style={styles.locPrompt}>
              <Ionicons name="navigate" size={18} color={jt.lime} />
              <T size={13} w={700} color={jt.white} style={styles.flex} numberOfLines={2}>
                Showing {j.area}. Turn on location for distances from you.
              </T>
              <Pressable onPress={() => j.useMyLocation()} accessibilityRole="button" style={styles.locBtn}>
                <T size={12.5} w={900} color={jt.ink}>
                  Turn on
                </T>
              </Pressable>
            </View>
          )}
        </View>
        <T size={13.5} color={jt.mute} style={styles.mapSub} numberOfLines={2}>
          {mapRes ? `${mapRes.total} open for registration · within ${j.rangeKm} km · ${presetPhrase(j.datePreset)}` : ' '}
        </T>

        <View
          style={styles.searchRow}
          onLayout={(e) => {
            searchY.current = blueH.current - 28 + e.nativeEvent.layout.y;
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
                style={[styles.chip, on && styles.chipOn]}
              >
                <View style={[styles.chipIcon, on && styles.chipIconOn]}>
                  {sp ? <CatalogGlyph icon={sp.icon} size={15} color={jt.ink} /> : <MaterialCommunityIcons name="view-grid-outline" size={14} color={jt.ink} />}
                </View>
                <T size={13.5} w={700} color={on ? jt.white : jt.ink} numberOfLines={1}>
                  {sp?.name ?? 'All'}
                </T>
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
              <Pressable key={k} onPress={() => setFilter(k)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[styles.quickPill, on && styles.quickOn]}>
                <T size={12.5} w={700} color={on ? jt.ink : jt.mute} numberOfLines={1}>
                  {label}
                </T>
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
            <FeaturedCard t={featured} onPress={open} />
          </View>
        )}

        <View style={styles.block}>
          <SectionRow
            title={featured ? 'More tournaments' : 'Tournaments'}
            right={
              <Pressable onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel={`Sort: ${sortLabel(j.sort)}. Change`} hitSlop={10}>
                <T size={12.5} w={700} color={jt.mute}>
                  Sort: <T size={12.5} w={900} color={jt.deep}>{sortLabel(j.sort)}</T>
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
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FlatList
        ref={listRef}
        data={status === 'ready' ? listItems : []}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TournamentRow t={item} onPress={open} style={styles.rowWrap} />}
        ListHeaderComponent={header}
        ListFooterComponent={moreLoading ? <ActivityIndicator color={jt.blue} style={styles.more} /> : undefined}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={jt.white} colors={[jt.blue]} />}
        contentContainerStyle={{ paddingBottom: tabSpace }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />

      <RangeSheet
        visible={sheet === 'range'}
        value={j.rangeKm}
        place={j.area}
        onPick={(r) => {
          j.setRange(r);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <DateSheet
        visible={sheet === 'date'}
        value={j.datePreset}
        onPick={(p) => {
          j.setDate(p);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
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
      <AreaSheet
        visible={sheet === 'area'}
        areas={AREAS}
        value={j.area}
        usingGps={!!j.gps}
        onPick={(a) => {
          j.pickArea(a);
          setSheet(null);
        }}
        onGps={() => {
          j.useMyLocation();
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.blue },
  list: { flex: 1, backgroundColor: jt.cool },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  blue: { backgroundColor: jt.blue, paddingHorizontal: 16, paddingBottom: 46 + 28 },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRing: { width: 74, height: 74, borderRadius: 37, borderWidth: 3, borderColor: jt.lime, padding: 3, backgroundColor: jt.blue },
  avatar: { flex: 1, borderRadius: 31, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center' },
  avatarUser: { backgroundColor: jt.lime },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, minHeight: 24 },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: jt.white14, alignItems: 'center', justifyContent: 'center' },
  roundPressed: { backgroundColor: jt.white24 },
  dot: { position: 'absolute', top: 13, right: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: jt.lime },
  title: { marginTop: 20 },
  tiles: { flexDirection: 'row', gap: 10, marginTop: 18 },
  sheet: { backgroundColor: jt.cool, borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -28, paddingBottom: 4 },
  mapHead: { flexDirection: 'row', alignItems: 'center', paddingTop: 22, paddingHorizontal: 20, paddingBottom: 10 },
  mapCard: { marginHorizontal: 20, height: MAP_H, borderRadius: 24, borderWidth: 1.5, borderColor: jt.line, overflow: 'hidden', backgroundColor: jt.mapBg },
  mapPill: { position: 'absolute', left: 12, top: 12, height: 32, borderRadius: 16, backgroundColor: jt.ink, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, maxWidth: '92%' },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: jt.lime, boxShadow: `0px 0px 0px 4px ${jt.lime35}` },
  locPrompt: { position: 'absolute', left: 10, right: 10, bottom: 10, borderRadius: 16, backgroundColor: jt.blue, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  locBtn: { height: 36, borderRadius: 18, backgroundColor: jt.lime, paddingHorizontal: 12, justifyContent: 'center' },
  mapSub: { paddingTop: 12, paddingHorizontal: 20 },
  searchRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginTop: 16 },
  search: { flex: 1, height: 50, borderRadius: 25, backgroundColor: jt.white, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, boxShadow: `0px 4px 14px ${jt.shadow6}` },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: jt.ink, outlineWidth: 0, paddingVertical: 8 },
  filterBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: jt.blue, alignItems: 'center', justifyContent: 'center' },
  chipsScroll: { marginTop: 14, flexGrow: 0 },
  chips: { paddingHorizontal: 20, gap: 8 },
  chip: { height: 40, borderRadius: 20, backgroundColor: jt.white, borderWidth: 1.5, borderColor: jt.line, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14 },
  chipOn: { backgroundColor: jt.ink, borderColor: jt.ink },
  chipIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  chipIconOn: { backgroundColor: jt.lime },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginTop: 10 },
  quickPill: { height: 32, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: jt.dash, paddingHorizontal: 12, justifyContent: 'center' },
  quickOn: { backgroundColor: jt.paleLime, borderColor: jt.paleLime },
  block: { marginTop: 22 },
  rowWrap: { marginHorizontal: 20, marginBottom: 12 },
  msgCard: { marginHorizontal: 20, borderRadius: 24, backgroundColor: jt.white, padding: 18, gap: 14, alignItems: 'flex-start' },
  msgBtn: { height: 44, borderRadius: 22, backgroundColor: jt.deep, paddingHorizontal: 18, justifyContent: 'center' },
  more: { marginVertical: 16 },
});
