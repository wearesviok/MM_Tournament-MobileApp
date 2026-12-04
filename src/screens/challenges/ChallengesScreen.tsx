import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { skillLevel, type SkillLevel } from '@/components/ui/SkillLevel';
import { catalogById, SPORTS_CATALOG, type CatalogSport } from '@/data/sportsCatalog';
import { HelloHeader } from '@/screens/join/HelloHeader';
import { select } from '@/screens/join/parts';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import { SkillSheet } from '@/screens/onboarding/SkillSheet';
import { listChallenges, myHistory, myTeams, opponentStates, teamDirectory, type Challenge, type OpponentState, type RankedTeam } from '@/services/challenges';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { fontFamily, jt } from '@/theme';
import { filterChallenges, isSearching, opponentOf, queryFromParams, rankTeams, rematchState, type ChallengeQuery } from './logic';
import { ChallengeCard, ChallengeFilters, Notice, RecentCard, RowSkeleton, sportName, TeamCard } from './parts';

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };
const SETUP_SPORTS = ['cricket', 'football', 'badminton', 'kabaddi', 'basketball', 'volleyball', 'pickleball', 'table-tennis', 'tennis'];

function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [Load<T>, () => void] {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    fn()
      .then((data) => alive && setState({ status: 'ready', data }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return [
    state,
    () => {
      setState({ status: 'loading' });
      setN((x) => x + 1);
    },
  ];
}

/**
 * Challenges (signed in): search + filters (synced to the URL), Recent
 * Challenges with Rematch, Explore Teams by your sports + skill level, then
 * open challenges. While searching, results replace Recent + Explore.
 */
export function ChallengesScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, completeProfile } = useSession();
  const { centre, version } = useJoin();
  const params = useLocalSearchParams();
  const query = useMemo(() => queryFromParams(params), [params]);
  const [text, setText] = useState(query.q ?? '');
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [setup, setSetup] = useState<CatalogSport | null | 'pick'>(null);
  const skills = useMemo(() => user?.skills ?? [], [user]);
  const mySports = [...new Set(skills.map((s) => s.sport))];
  // Explore Teams sport filter: multi-select, starts with the player's sports selected.
  const [picked, setPicked] = useState<string[] | null>(null);
  const selectedSports = picked ?? mySports;
  const toggleSport = (id: string) => {
    select();
    setPicked((cur) => {
      const base = cur ?? mySports;
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const setQuery = useCallback((q: ChallengeQuery) => {
    router.setParams({ q: q.q || undefined, sport: q.sport, level: q.level, date: q.date === 'any' ? undefined : q.date, status: q.status });
  }, []);
  // Debounced (300 ms) search text → URL.
  useEffect(() => {
    if ((query.q ?? '') === text) return;
    const t = setTimeout(() => setQuery({ ...query, q: text }), 300);
    return () => clearTimeout(t);
  }, [text, query, setQuery]);

  const [all, reloadAll] = useLoad(listChallenges, [version]);
  const [recent, reloadRecent] = useLoad(() => Promise.all([myHistory(10), opponentStates()]), [version]);
  const [teams, reloadTeams] = useLoad(() => Promise.all([teamDirectory(centre), myTeams()]), [centre]);

  const searching = isSearching(query);
  const allList = all.status === 'ready' ? all.data : [];
  const results = filterChallenges(allList, query, sportName);
  const openList = allList.filter((c) => c.status === 'open' && !c.mine);
  // Recommended: your sports only, never your own teams, closest skill level first.
  const ranked = teams.status === 'ready' ? rankTeams(teams.data[0], skills, new Set(teams.data[1].map((m) => m.id)), selectedSports) : [];
  // Filter chips: your sports first, then every other sport that has teams nearby.
  const filterSports = [...new Set([...mySports, ...(teams.status === 'ready' ? teams.data[0].map((t) => t.sport) : [])])];

  const filterCount = [query.sport, query.level, query.date && query.date !== 'any' ? query.date : undefined, query.status].filter(Boolean).length;
  const onRematch = useCallback((c: Challenge) => router.push({ pathname: '/challenge/new', params: { rematchOf: c.id } }), []);
  const onChallengeTeam = useCallback((t: RankedTeam) => router.push({ pathname: '/challenge/new', params: { teamId: t.id } }), []);
  const onViewTeam = useCallback((t: RankedTeam) => toast.show(`${t.name}: team pages are coming soon`), [toast]); // TODO(teams): team profile route
  const onOpen = useCallback((c: Challenge) => toast.show(`${c.title}: challenge details are coming soon`), [toast]); // TODO(challenges): challenge detail route
  const clearSearch = () => {
    setText('');
    router.setParams({ q: undefined, sport: undefined, level: undefined, date: undefined, status: undefined });
  };

  const recentSection = (
    <View style={styles.block}>
      <View style={styles.sectionRow}>
        <T size={17} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex}>
          Recent Challenges
        </T>
        <Pressable onPress={() => router.push({ pathname: '/my-challenges', params: { sub: 'history' } })} accessibilityRole="link" hitSlop={10}>
          <T size={13} w={800} color={jt.blue}>
            View all ›
          </T>
        </Pressable>
      </View>
      {recent.status === 'loading' ? (
        <RowSkeleton horizontal w={236} h={170} />
      ) : recent.status === 'error' ? (
        <Notice tone="error" text="Couldn't load your recent challenges." action="Try again" onAction={reloadRecent} />
      ) : recent.data[0].length === 0 ? (
        <Notice
          text="No completed challenges yet. Search for one or explore teams below."
          action="Search challenges"
          onAction={() => setQuery({ status: 'open' })}
        />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {recent.data[0].map((c) => (
            <RecentCard key={c.id} c={c} opponent={opponentOf(c)} rematch={rematchState(c, allList, recent.data[1] as Record<string, OpponentState>)} onRematch={onRematch} onOpen={onOpen} />
          ))}
        </ScrollView>
      )}
    </View>
  );

  const exploreSection = (
    <View style={styles.block}>
      <View style={styles.sectionRow}>
        <T size={17} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex}>
          Explore Teams
        </T>
      </View>
      {skills.length === 0 ? (
        <Notice text="Add your sports and skill levels to see teams that match you." action="Complete your profile" onAction={() => setSetup('pick')} />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Filter teams by sport">
            {filterSports.map((id) => {
              const on = selectedSports.includes(id);
              const sp = catalogById(id);
              const lvl = skills.find((s) => s.sport === id)?.level;
              return (
                <Pressable
                  key={id}
                  onPress={() => toggleSport(id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${sp?.name ?? id}${lvl ? `, your level ${skillLevel(lvl).label}` : ''}`}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <View style={[styles.chipIcon, on && styles.chipIconOn]}>
                    {on ? <Ionicons name="checkmark" size={15} color={jt.ink} /> : sp && <CatalogGlyph icon={sp.icon} size={15} color={jt.ink} />}
                  </View>
                  <T size={13.5} w={700} color={on ? jt.white : jt.ink} numberOfLines={1}>
                    {sp?.name ?? id}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
          {teams.status === 'loading' ? (
            <RowSkeleton horizontal w={250} h={190} />
          ) : teams.status === 'error' ? (
            <Notice tone="error" text="Couldn't load teams." action="Try again" onAction={reloadTeams} />
          ) : selectedSports.length === 0 ? (
            <Notice text="Pick at least one sport to see teams." action="Use my sports" onAction={() => setPicked(null)} />
          ) : ranked.length === 0 ? (
            <Notice text="No teams in these sports near you yet." />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
              {ranked.map((t) => (
                <TeamCard key={t.id} t={t} onChallenge={onChallengeTeam} onView={onViewTeam} />
              ))}
            </ScrollView>
          )}
        </>
      )}
    </View>
  );

  const rows: Challenge[] = all.status !== 'ready' ? [] : searching ? results : openList;

  const header = (
    <View>
      <View style={[styles.blue, { paddingTop: insets.top + 14 }]}>
        <HelloHeader searchLabel="Search challenges" onSearch={() => searchRef.current?.focus()} />
        <View style={styles.topRow}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={jt.white} />
          </Pressable>
          <T size={32} w={900} color={jt.white} accessibilityRole="header">
            Challenges
          </T>
        </View>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search" size={19} color={jt.mute} />
            <TextInput
              ref={searchRef}
              value={text}
              onChangeText={setText}
              placeholder="Search teams, sports, places"
              placeholderTextColor={jt.mute}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search challenges"
              style={styles.searchInput}
            />
            {!!text && (
              <Pressable onPress={() => setText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search text">
                <Ionicons name="close-circle" size={18} color={jt.mute} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button" accessibilityLabel={filterCount ? `Filters, ${filterCount} on` : 'Filters'} style={styles.filterBtn}>
            <MaterialCommunityIcons name="tune-variant" size={22} color={jt.ink} />
            {filterCount > 0 && (
              <View style={styles.fBadge}>
                <T size={10.5} w={900} color={jt.lime} maxFontSizeMultiplier={1}>
                  {filterCount}
                </T>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.sheet}>
        {searching ? (
          <View style={styles.block}>
            <View style={styles.sectionRow}>
              <T size={17} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex} accessibilityLiveRegion="polite">
                {all.status === 'ready' ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Searching…'}
              </T>
              <Pressable onPress={clearSearch} accessibilityRole="button" hitSlop={10}>
                <T size={13} w={800} color={jt.blue}>
                  Clear search
                </T>
              </Pressable>
            </View>
            {all.status === 'loading' && <RowSkeleton h={110} />}
            {all.status === 'error' && <Notice tone="error" text="Couldn't search challenges." action="Try again" onAction={reloadAll} />}
            {all.status === 'ready' && results.length === 0 && <Notice text="No challenges found. Try another word or fewer filters." action="Reset filters" onAction={clearSearch} />}
          </View>
        ) : (
          <>
            {recentSection}
            {exploreSection}
            <View style={styles.block}>
              <View style={styles.sectionRow}>
                <T size={17} w={900} color={jt.deep} accessibilityRole="header" style={styles.flex}>
                  Open challenges
                </T>
              </View>
              {all.status === 'loading' && <RowSkeleton h={110} />}
              {all.status === 'error' && <Notice tone="error" text="Couldn't load open challenges." action="Try again" onAction={reloadAll} />}
              {all.status === 'ready' && openList.length === 0 && <Notice text="No open challenges right now." />}
            </View>
          </>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChallengeCard c={item} onPress={onOpen} style={styles.rowWrap} />}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />

      <ChallengeFilters
        visible={filtersOpen}
        value={query}
        sports={[...new Set(allList.map((c) => c.sport))]}
        onChange={(q) => setQuery({ ...q, q: text })}
        onClose={() => setFiltersOpen(false)}
      />

      {/* Complete profile: pick a sport, then its level (same sheet as onboarding). */}
      <BottomSheet visible={setup === 'pick'} onClose={() => setSetup(null)} title="Your sports">
        <View style={styles.pickWrap}>
          {SETUP_SPORTS.map((id) => {
            const sp = SPORTS_CATALOG.find((x) => x.id === id)!;
            return (
              <Pressable key={id} onPress={() => setSetup(sp)} accessibilityRole="button" style={styles.pick}>
                <CatalogGlyph icon={sp.icon} size={18} color={jt.ink} />
                <T size={14} w={800} color={jt.ink}>
                  {sp.name}
                </T>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
      <SkillSheet
        sport={setup && setup !== 'pick' ? setup : null}
        onConfirm={(level: SkillLevel) => {
          if (user && setup && setup !== 'pick') {
            completeProfile({ ...user, skills: [...(user.skills ?? []).filter((s) => s.sport !== setup.id), { sport: setup.id, level }] });
            toast.show(`${setup.name} · ${skillLevel(level).label}`);
          }
          setSetup(null);
        }}
        onRemove={() => setSetup(null)}
        onClose={() => setSetup(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.blue },
  list: { flex: 1, backgroundColor: jt.cool },
  flex: { flex: 1, minWidth: 0 },
  blue: { backgroundColor: jt.blue, paddingHorizontal: 16, paddingBottom: 26 + 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.white14, alignItems: 'center', justifyContent: 'center' },
  searchRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  search: { flex: 1, height: 50, borderRadius: 25, backgroundColor: jt.white, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: jt.ink, outlineWidth: 0, paddingVertical: 8 },
  filterBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  fBadge: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: jt.deep, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  sheet: { backgroundColor: jt.cool, borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -28, paddingTop: 4, paddingBottom: 6 },
  block: { marginTop: 20 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 12, minHeight: 28 },
  hRow: { paddingHorizontal: 20, gap: 12, paddingBottom: 6 },
  chips: { paddingHorizontal: 20, gap: 8, paddingBottom: 12 },
  chip: { height: 40, borderRadius: 20, backgroundColor: jt.white, borderWidth: 1.5, borderColor: jt.line, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14 },
  chipOn: { backgroundColor: jt.ink, borderColor: jt.ink },
  chipIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  chipIconOn: { backgroundColor: jt.lime },
  rowWrap: { marginHorizontal: 20, marginBottom: 12 },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  pick: { height: 44, borderRadius: 22, backgroundColor: jt.cool, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
});
