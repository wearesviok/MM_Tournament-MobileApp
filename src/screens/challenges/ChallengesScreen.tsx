import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { data, useAsync } from '@/data';
import { AREAS } from '@/screens/join/HelloHeader';
import { AreaSheet } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import {
  cancelChallenge,
  findOpponents,
  getChallengeHub,
  listChallenges,
  releaseOpen,
  sendChallenge,
  takeOpen,
  type Challenge,
  type ChallengeDraft,
  type OpenNearby,
  type RecentOpponent,
  type SheetType,
} from '@/services/challenges';
import type { CardBucket } from '@/services/challengeLifecycle';
import { opponentsOf } from '@/services/challengeBrowse';
import { allMyTeamChallenges, searchTeams, type ChallengeCategory, type TeamHit } from '@/services/teamChallenges';
import { interestSport, TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ch, fontFamily } from '@/theme';
import { ChallengeSheet, Heavy, type SheetInit } from './ChallengeSheet';
import { Crest } from './Crest';
import { filterChallenges, fmtTime, isSearching, queryFromParams, type ChallengeQuery } from './logic';
import { MyChallengesCard } from './MyChallengesCard';
import { TypeBadge } from './TypeBadge';
import { ChallengeCard, ChallengeFilters, Notice, sportName } from './parts';
import { TeamCrest } from './TeamChallengeList';

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };
const PAD = 18;
const SECTION = 22;

function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [Load<T>, () => void, (f: (d: T) => T) => void] {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    fn()
      .then((d) => alive && setState({ status: 'ready', data: d }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  const reload = () => {
    setState({ status: 'loading' });
    setN((x) => x + 1);
  };
  // Optimistic local edit (Accept / Take it / Undo) without a refetch flash.
  const patch = (f: (d: T) => T) => setState((s) => (s.status === 'ready' ? { status: 'ready', data: f(s.data) } : s));
  return [state, reload, patch];
}

/** Last result under each Challenge again circle. */
const LAST = {
  win: { label: 'Won', color: ch.greenText },
  loss: { label: 'Lost', color: ch.red },
  draw: { label: 'Draw', color: ch.muted },
} as const;
const START: { type: SheetType; label: string }[] = [
  { type: 'team', label: 'Team' },
  { type: 'player', label: 'Player' },
  { type: 'open', label: 'Open' },
  { type: 'fitness', label: 'Fitness' },
];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayLabel = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y!, m! - 1, d!);
  const today = new Date();
  const diff = Math.round((dt.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : DOW[dt.getDay()]!;
};

function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Heavy size={22} accessibilityRole="header" numberOfLines={2} style={styles.flex}>
        {title}
      </Heavy>
      {right}
    </View>
  );
}

/**
 * Challenges (signed in). Every common action is one tap from here; creating or
 * re-sending a challenge is two (tap → prefilled sheet → Send). Sections: Challenge
 * again · My challenges · Start a challenge · Open challenges near you. Typing in
 * search (or a filter other than sport) swaps the sections for results.
 */
export function ChallengesScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { user, isGuest } = useSession();
  const j = useJoin();
  const params = useLocalSearchParams();
  const query = useMemo(() => queryFromParams(params), [params]);
  const [text, setText] = useState(query.q ?? '');
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [sheet, setSheet] = useState<SheetInit | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  // "View in My challenges" (Team challenge sent): ?my=team&myStatus=pending&hl={id}
  const one = (k: string) => (Array.isArray(params[k]) ? params[k][0] : params[k]) as string | undefined;
  const myCat = one('my') as ChallengeCategory | undefined;
  const myStatus = (one('myStatus') as CardBucket | undefined) ?? 'pending';
  const hl = one('hl');
  const focus = useMemo(() => (myCat ? { category: myCat, status: myStatus, id: hl } : undefined), [myCat, myStatus, hl]);
  // Rematch from My challenges → Challenge again (Player / Open / Fitness): open that sheet prefilled.
  const rematchKey = one('rematch') ? `${one('rematch')}|${one('rtype')}|${one('at')}` : '';
  const [seenRematch, setSeenRematch] = useState('');
  if (rematchKey !== seenRematch) {
    setSeenRematch(rematchKey);
    const id = one('rematch');
    const rtype = one('rtype') as SheetType | undefined;
    if (id && rtype) {
      const name = one('name') ?? '';
      setSheet({
        type: rtype,
        opponent: { id, name, short: one('short') ?? name, initials: one('initials') ?? '', kind: rtype === 'team' ? 'team' : 'player', sport: one('sport') ?? 'cricket' },
      });
    }
  }
  // "See all" under Challenge again: everyone with a finished match (all types).
  const [againTotal, setAgainTotal] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    allMyTeamChallenges().then((r) => alive && setAgainTotal(opponentsOf(r, 'all', 'recent').length));
    return () => {
      alive = false;
    };
  }, []);
  const [teamHits, setTeamHits] = useState<TeamHit[]>([]);
  useEffect(() => {
    let alive = true;
    searchTeams(query.q ?? '').then((h) => alive && setTeamHits(h));
    return () => {
      alive = false;
    };
  }, [query.q]);

  const skills = useMemo(() => user?.skills ?? [], [user]);
  const mySports = [...new Set(skills.map((s) => s.sport))];
  const selectedSports = query.sports; // undefined = everything (sport filter is opt-in here)

  const setQuery = useCallback((q: ChallengeQuery) => {
    router.setParams({ q: q.q || undefined, sports: q.sports ? q.sports.join(',') : undefined, level: q.level, date: q.date === 'any' ? undefined : q.date, status: q.status });
  }, []);
  useEffect(() => {
    if ((query.q ?? '') === text) return;
    const t = setTimeout(() => setQuery({ ...query, q: text }), 300);
    return () => clearTimeout(t);
  }, [text, query, setQuery]);

  const stats = useAsync(() => data.getHomeStats(j.area), [j.area]);
  const unread = !isGuest && stats.status === 'success' ? (stats.data.unreadNotifications ?? 0) : 0;
  const firstName = user?.name.trim().split(/\s+/)[0] ?? '';

  const [hub, reloadHub, patchHub] = useLoad(() => getChallengeHub(j.centre), [j.centre]);
  const [all, reloadAll] = useLoad(listChallenges, [j.version]);
  const [extra, setExtra] = useState<RecentOpponent[]>([]);
  useEffect(() => {
    findOpponents().then(setExtra);
  }, []);

  const searching = isSearching(query);
  const results = all.status === 'ready' ? filterChallenges(all.data, query, sportName) : [];
  const h = hub.status === 'ready' ? hub.data : null;
  const bySport = <X extends { sport: string }>(xs: X[]) => (selectedSports ? xs.filter((x) => selectedSports.includes(x.sport)) : xs);
  const opponents = bySport(h?.opponents ?? []);
  const openNear = bySport(h?.openNearby ?? []);
  const lastGroundId = h?.opponents[0]?.last?.groundId ?? 'vyttila';
  const filterSports = [...new Set([...mySports, ...(h?.opponents ?? []).map((o) => o.sport), ...(h?.openNearby ?? []).map((o) => o.sport)])];
  const filterCount = [query.sports ? 'sports' : undefined, query.level, query.date && query.date !== 'any' ? query.date : undefined, query.status].filter(Boolean).length;

  // ── one-tap actions (optimistic, with Undo in the toast) ──
  const onTake = async (o: OpenNearby) => {
    setBusy(o.id);
    patchHub((d) => ({ ...d, openNearby: d.openNearby.filter((x) => x.id !== o.id), openTotal: d.openTotal - 1 }));
    await takeOpen(o.id);
    setBusy(null);
    toast.show(`You're in · ${o.title}`, {
      label: 'Undo',
      onPress: async () => {
        await releaseOpen(o);
        reloadHub();
      },
    });
  };
  const onSend = async (d: ChallengeDraft, opp?: RecentOpponent) => {
    setSheet(null);
    const id = await sendChallenge(d);
    const msg = d.type === 'open' ? 'Open challenge posted' : d.type === 'fitness' ? 'Fitness challenge started' : `Challenge sent to ${opp?.short ?? 'them'}`;
    toast.show(msg, { label: 'Undo', onPress: () => cancelChallenge(id) });
  };
  const onOpenResult = useCallback((c: Challenge) => toast.show(`${c.title}: challenge details are coming soon`), [toast]); // TODO(challenges): detail route
  const clearSearch = () => {
    setText('');
    router.setParams({ q: undefined, sports: undefined, level: undefined, date: undefined, status: undefined });
  };

  const openW = (width - PAD * 2 - 12) / 2;
  // Challenge again: opponents + "Find". ≤ 5 share the row equally; more scroll with 5 in view.
  const againCount = opponents.length + 1;
  const oppW = againCount > 5 ? { width: (width - PAD * 2 - 6 * 4) / 5 } : styles.oppFit;
  const small = width < 360;

  const hubSections = (
    <>
      {hub.status === 'error' && <Notice tone="error" text="Couldn't load your challenges." action="Try again" onAction={reloadHub} />}

      {/* 3–4 · Challenge again */}
      <View style={styles.section}>
        <SectionTitle
          title="Challenge again"
          right={
            <T size={13} w={600} color={ch.muted}>
              Tap to rematch
            </T>
          }
        />
        {/* Up to 5 in one row (equal width); more → the row scrolls sideways, 5 in view. */}
        <ScrollView
          horizontal
          scrollEnabled={againCount > 5}
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={[styles.oppRow, againCount <= 5 && styles.oppRowFit]}
        >
          {hub.status === 'loading'
            ? [0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={[styles.opp, oppW]}>
                  <Skeleton width={46} height={46} r={23} />
                  <Skeleton width={40} height={10} r={4} />
                </View>
              ))
            : opponents.map((o) => (
                <Pressable
                  key={o.id}
                  onPress={() => setSheet({ type: o.kind, opponent: o })}
                  accessibilityRole="link"
                  accessibilityLabel={`Rematch ${o.name}${o.last ? `, last result ${LAST[o.last.outcome].label}` : ''}`}
                  style={({ pressed }) => [styles.opp, oppW, pressed && styles.oppPressed]}
                >
                  <Crest id={o.id} name={o.name} initials={o.initials} size={46} />
                  <T size={12} w={700} color={ch.text} numberOfLines={1} style={styles.oppName}>
                    {o.short}
                  </T>
                  {o.last && (
                    <T size={11} w={800} color={LAST[o.last.outcome].color}>
                      {LAST[o.last.outcome].label}
                    </T>
                  )}
                </Pressable>
              ))}
          {hub.status !== 'loading' && (
            <Pressable
              onPress={() => router.push({ pathname: '/challenge-history', params: { tab: 'again' } })}
              accessibilityRole="link"
              accessibilityLabel="See everyone you can challenge again"
              style={({ pressed }) => [styles.opp, oppW, pressed && styles.oppPressed]}
            >
              <View style={styles.findCircle}>
                <Ionicons name="add" size={22} color={ch.navy} />
              </View>
              <T size={12} w={700} color={ch.text} numberOfLines={1} style={styles.oppName}>
                See all
              </T>
              {againTotal !== null && (
                <T size={11} w={600} color={ch.muted}>
                  {againTotal}
                </T>
              )}
            </Pressable>
          )}
        </ScrollView>
      </View>

      {/* 5 · My challenges (in place of "Needs you"): accept, results and removal happen here */}
      {!isGuest && (
        <View style={styles.section}>
          <MyChallengesCard sport={interestSport(mySports) ?? TEAM_CHALLENGE_SPORT_IDS[0]!} focus={focus} />
        </View>
      )}

      {/* 6 · Start a challenge */}
      <View style={styles.section}>
        <SectionTitle title="Start a challenge" />
        <View style={styles.startRow}>
          {START.map((s) => (
            <Pressable
              key={s.type}
              onPress={() => (s.type === 'team' ? router.push('/challenge/team') : setSheet({ type: s.type }))}
              accessibilityRole="button"
              accessibilityLabel={`Start a ${s.label} challenge`}
              style={({ pressed }) => [styles.startCard, small && styles.startSmall, pressed && styles.startPressed]}
            >
              {/* Small phones (~320 pt, cards ≈ 65 px): a smaller circle and label so they fit the square. */}
              {small ? <TypeBadge type={s.type} ring={30} icon={16} stroke={2} /> : <TypeBadge type={s.type} ring={38} icon={19} stroke={2} />}
              <Heavy size={small ? 12 : 15} color={ch.white} numberOfLines={1} maxFontSizeMultiplier={1}>
                {s.label}
              </Heavy>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 7 · Open challenges near you */}
      <View style={styles.section}>
        <SectionTitle
          title="Open challenges near you"
          right={
            h && h.openTotal > 2 ? (
              <Pressable
                onPress={() => setAllOpen((x) => !x)}
                accessibilityRole="link"
                accessibilityLabel={allOpen ? 'Show fewer open challenges' : `See all ${h.openTotal} open challenges`}
                hitSlop={10}
                style={styles.link}
              >
                <T size={14} w={800} color={ch.text}>
                  {allOpen ? 'Show less' : `See all ${h.openTotal} ›`}
                </T>
              </Pressable>
            ) : undefined
          }
        />
        <View style={styles.openRow}>
          {hub.status === 'loading'
            ? [0, 1].map((i) => <Skeleton key={i} width={openW} height={176} r={16} />)
            : openNear.slice(0, allOpen ? undefined : 2).map((o) => (
                <View key={o.id} style={[styles.openCard, { width: openW }]}>
                  <T size={11} w={800} color={ch.lime} em={0.1} upper numberOfLines={1}>
                    {o.kind === 'team' ? 'Team' : 'Player'}
                    {o.distanceKm !== undefined ? ` · ${o.distanceKm.toFixed(1)} km` : ''}
                  </T>
                  <Heavy size={18} color={ch.white} numberOfLines={2} style={styles.openTitle}>
                    {o.title}
                  </Heavy>
                  <T size={13} w={500} color={ch.mutedOnNavy} numberOfLines={2} style={styles.flex}>
                    {dayLabel(o.date)} · {fmtTime(o.time)} · {o.place}
                  </T>
                  <Pressable
                    onPress={() => onTake(o)}
                    disabled={busy === o.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Take it: ${o.title}, ${sportName(o.sport)}`}
                    style={styles.takeBtn}
                  >
                    <T size={14} w={800} color={ch.navy}>
                      Take it
                    </T>
                  </Pressable>
                </View>
              ))}
        </View>
        {hub.status === 'ready' && openNear.length === 0 && <Notice text="No open challenges near you right now. Post one with Open above." />}
      </View>
    </>
  );

  const header = (
    <View>
      {/* 1 · Header (white), same as Home */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <ProfileHeader
          name={firstName}
          isGuest={isGuest}
          area={j.area}
          unread={unread}
          onAvatar={() => router.navigate('/(tabs)/passport')}
          onLocation={() => setAreaOpen(true)}
          onSearch={() => searchRef.current?.focus()}
          onNotifications={() => router.push('/notifications')}
          onLight
        />
      </View>

      <View style={styles.page}>
        {/* 2 · Title + search */}
        <View style={styles.titleRow}>
          <T size={34} w={800} color={ch.text} accessibilityRole="header" style={styles.pageTitle}>
            Challenge
          </T>
        </View>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search-outline" size={20} color={ch.muted} />
            <TextInput
              ref={searchRef}
              value={text}
              onChangeText={setText}
              placeholder="Search team, team ID, sport, place"
              placeholderTextColor={ch.muted}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search challenges"
              style={styles.searchInput}
            />
            {!!text && (
              <Pressable onPress={() => setText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search text">
                <Ionicons name="close-circle" size={18} color={ch.muted} />
              </Pressable>
            )}
          </View>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={filterCount ? `Filters, ${filterCount} on` : 'Filters'}
            style={styles.filterBtn}
          >
            <Ionicons name="options-outline" size={24} color={ch.lime} />
            {filterCount > 0 && (
              <View style={styles.fBadge}>
                <T size={10.5} w={800} color={ch.navy} maxFontSizeMultiplier={1}>
                  {filterCount}
                </T>
              </View>
            )}
          </Pressable>
        </View>

        {searching ? (
          <View style={styles.section}>
            <SectionTitle
              title={all.status === 'ready' ? `${results.length + teamHits.length} result${results.length + teamHits.length === 1 ? '' : 's'}` : 'Searching…'}
              right={
                <Pressable onPress={clearSearch} accessibilityRole="button" hitSlop={10} style={styles.link}>
                  <T size={14} w={800} color={ch.text}>
                    Clear
                  </T>
                </Pressable>
              }
            />
            {teamHits.length > 0 && (
              <View style={styles.teamHits}>
                <T size={13} w={700} color={ch.muted} em={0.09} upper accessibilityRole="header">
                  Teams · {teamHits.length}
                </T>
                <View style={styles.hitCard}>
                  {teamHits.map((t, i) => (
                    <Pressable
                      key={`${t.sport}-${t.id}`}
                      onPress={() => router.push({ pathname: '/challenge/team', params: { sport: t.sport, team: t.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${t.name}, team ID ${t.code}, ${sportName(t.sport)}${t.mine ? ', your team' : ''}`}
                      style={[styles.hitRow, i > 0 && styles.hitDivider]}
                    >
                      <TeamCrest id={t.id} name={t.name} initials={t.initials} />
                      <View style={styles.flex}>
                        <T size={15} w={700} color={ch.text} numberOfLines={1}>
                          {t.name}
                        </T>
                        <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                          {t.code} · {sportName(t.sport)} · {t.points.toLocaleString('en-IN')} pts
                        </T>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={ch.muted} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {all.status === 'error' && <Notice tone="error" text="Couldn't search challenges." action="Try again" onAction={reloadAll} />}
            {all.status === 'ready' && results.length === 0 && teamHits.length === 0 && (
              <Notice text="No challenges found. Try another word or fewer filters." action="Reset filters" onAction={clearSearch} />
            )}
          </View>
        ) : (
          hubSections
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlatList
        data={searching ? results : []}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChallengeCard c={item} onPress={onOpenResult} style={styles.resultRow} />}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: tabSpace }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      <ChallengeFilters
        visible={filtersOpen}
        value={query}
        sports={filterSports}
        selectedSports={selectedSports ?? filterSports}
        onChange={(q) => setQuery({ ...q, q: text })}
        onClose={() => setFiltersOpen(false)}
      />
      <ChallengeSheet
        init={sheet}
        opponents={[...(h?.opponents ?? []), ...extra]}
        lastGroundId={lastGroundId}
        defaultSport={mySports[0] ?? 'cricket'}
        onClose={() => setSheet(null)}
        onSend={onSend}
      />
      <AreaSheet
        visible={areaOpen}
        areas={AREAS}
        value={j.area}
        usingGps={!!j.gps}
        onPick={(a) => {
          j.pickArea(a);
          setAreaOpen(false);
        }}
        onGps={() => {
          j.useMyLocation();
          setAreaOpen(false);
        }}
        onClose={() => setAreaOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  header: { backgroundColor: ch.header, paddingBottom: 14 },
  page: { paddingHorizontal: PAD },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  pageTitle: { fontFamily: fontFamily.bodyHeavyItalic, lineHeight: 40 },
  searchRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  search: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: ch.card,
    borderWidth: 1,
    borderColor: ch.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: ch.text, outlineWidth: 0, paddingVertical: 8 },
  filterBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  fBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ch.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  section: { marginTop: SECTION },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, minHeight: 30 },
  link: { minHeight: 44, justifyContent: 'center' },
  // Team search hits
  teamHits: { gap: 8, marginBottom: 14 },
  hitCard: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, overflow: 'hidden' },
  hitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 60 },
  hitDivider: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  // Challenge again
  bleed: { marginHorizontal: -PAD },
  oppRow: { paddingHorizontal: PAD, gap: 6, paddingBottom: 4, paddingTop: 2 },
  oppRowFit: { flexGrow: 1 },
  oppFit: { flex: 1, minWidth: 0 },
  opp: { alignItems: 'center', gap: 4 },
  oppPressed: { opacity: 0.7 },
  oppName: { maxWidth: '100%', textAlign: 'center' },
  findCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: ch.mutedOnNavy,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ch.card,
  },
  // Start a challenge
  startRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  // Square cards: equal width (flex 1), height = width; wider screens: at most 110 px, centred.
  startCard: {
    flex: 1,
    minWidth: 0,
    maxWidth: 110,
    aspectRatio: 1,
    borderRadius: 18,
    backgroundColor: ch.navy,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  startSmall: { gap: 3, paddingVertical: 4 },
  startPressed: { backgroundColor: ch.pressedNavy },
  // Open near you
  openRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  openCard: { minHeight: 176, borderRadius: 16, backgroundColor: ch.navy, padding: 14, gap: 6 },
  openTitle: { lineHeight: 21 },
  takeBtn: { marginTop: 6, height: 40, borderRadius: 20, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  resultRow: { marginHorizontal: PAD, marginBottom: 12 },
});
