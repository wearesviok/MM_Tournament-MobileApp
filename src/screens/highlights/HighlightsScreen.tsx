import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { NeuTabs } from '@/components/ui/NeuTabs';
import { PageTop } from '@/components/ui/PageTop';
import { PageBackground } from '@/components/ui/PageBackground';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { CORE_SPORTS } from '@/data';
import { useT } from '@/i18n';
import { TournamentHeader } from '@/screens/join/HelloHeader';
import { T } from '@/screens/onboarding/kit';
import { FilterMenu, OptionSheet, SearchFilterRow } from '@/screens/squad/kit';
import { useScrollTop } from '@/state/useScrollTop';
import { ch, lv } from '@/theme';
import { dayOf } from '../tournament/hubModel';
import { useAllMyTeamNames } from '../tournament/TournamentHubScreen';
import { ScoreTab, VideoTab } from './LiveTab';
import { categoriesIn, loadCatalog, matchName, searchAll, type Catalog, type DateRange, type Filters } from './model';
import { Box, Clips, LinkRow, LoadError, LoadingBlock, openMatch, openPlayer, openTeam, Page, PlayerAvatar, Section, TeamCrest, useMore } from './parts';

const TABS = ['liveScore', 'liveVideo'] as const;
type Tab = (typeof TABS)[number];
type FilterKey = keyof Filters;
/** Only filters that change something on that tab are offered. */
const FILTERS: Record<Tab, FilterKey[]> = { liveScore: ['sport', 'tournamentId', 'teamId'], liveVideo: ['sport', 'tournamentId', 'teamId', 'category', 'date'] };
const FILTER_LABEL = { sport: 'highlights.sport', tournamentId: 'highlights.tournament', teamId: 'highlights.team', category: 'highlights.category', date: 'highlights.date' } as const;
const TAB_ICON = { liveScore: 'stats-chart', liveVideo: 'videocam' } as const;

/** Keeps the page in place while it is refreshed: loading shows only the first time. */
function useCatalog() {
  const [c, setC] = useState<Catalog | null>(null);
  const [error, setError] = useState<{ offline: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then(
        (x) => {
          if (!alive) return;
          setC(x);
          setError(null);
        },
        (e: unknown) => {
          if (alive) setError({ offline: e instanceof Error && e.name === 'OfflineError' });
        },
      )
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [n]);
  const reload = () => {
    setBusy(true);
    setError(null);
    setN((x) => x + 1);
  };
  return { c, error, busy, reload };
}

function Results({ c, q, f }: { c: Catalog; q: string; f: Filters }) {
  const { t } = useT();
  const r = useMemo(() => searchAll(c, q, f), [c, q, f]);
  const matches = useMore(r.matches, 5);
  const players = useMore(r.players, 5);
  const teams = useMore(r.teams, 5);
  if (!r.videos.length && !r.matches.length && !r.players.length && !r.teams.length) return <EmptyState icon="search-outline" title={t('highlights.nothing')} body={t('highlights.nothingBody')} style={styles.empty} />;
  return (
    <>
      {r.players.length > 0 && (
        <Section title={t('highlights.players')} count={r.players.length}>
          <Box>
            {players.shown.map((x, i) => (
              <LinkRow key={x.p.id} first={i === 0} left={<PlayerAvatar x={x} size={42} />} title={x.p.displayName} sub={[t(`sports.${x.sport}`), x.team?.name].filter(Boolean).join(' · ')} onPress={() => openPlayer(x.p.id)} />
            ))}
          </Box>
          {players.more}
        </Section>
      )}
      {r.teams.length > 0 && (
        <Section title={t('highlights.teams')} count={r.teams.length}>
          <Box>
            {teams.shown.map((x, i) => (
              <LinkRow key={x.team.id} first={i === 0} left={<TeamCrest team={x.team} size={42} />} title={x.team.name} sub={[t(`sports.${x.sport}`), x.tournaments[0]?.name].filter(Boolean).join(' · ')} onPress={() => openTeam(x.team.id)} />
            ))}
          </Box>
          {teams.more}
        </Section>
      )}
      {r.matches.length > 0 && (
        <Section title={t('highlights.matches')} count={r.matches.length}>
          <Box>
            {matches.shown.map((m, i) => (
              <LinkRow key={m.id} first={i === 0} title={matchName(m, c.teamName)} sub={[m.status === 'live' ? t('highlights.liveNow') : dayOf(m.startTime), m.result ?? m.stage].filter(Boolean).join(' · ')} onPress={() => openMatch(m.id)} />
            ))}
          </Box>
          {matches.more}
        </Section>
      )}
      {r.videos.length > 0 && (
        <Section title={t('highlights.videos')} count={r.videos.length}>
          <Clips list={r.videos} size={8} />
        </Section>
      )}
    </>
  );
}

/** Highlights behind the full-screen videos: live scores and live video, each with search and filters. Open to guests. */
export function HighlightsScreen() {
  const { t } = useT();
  const space = useTabBarSpace();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollTop('highlights', list);
  const p = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.find((x) => x === p.tab) ?? 'liveScore');
  const [text, setText] = useState('');
  const [f, setF] = useState<Filters>({});
  const [sheet, setSheet] = useState<null | 'menu' | FilterKey>(null);
  const { c, error, busy, reload } = useCatalog();
  const mine = useAllMyTeamNames();
  const q = useDeferredValue(text).trim();
  const [liveSeen, setLiveSeen] = useState(true);

  const keys = FILTERS[tab];
  // What the other tab set but this one doesn't offer must not silently hide things.
  const active = useMemo<Filters>(() => Object.fromEntries(keys.map((k) => [k, f[k]])), [f, keys]);
  const options = useMemo(() => {
    type Option = { label: string; v: string | undefined };
    const any: Option = { label: t('highlights.any'), v: undefined };
    const az = (xs: Option[]) => [any, ...xs.sort((a, b) => a.label.localeCompare(b.label))];
    const bySport = <X extends { sport: string }>(xs: Iterable<X>) => [...xs].filter((x) => !f.sport || x.sport === f.sport);
    const used = new Set(c ? [...c.matches.values()].map((m) => m.tournamentId) : []);
    const dates: DateRange[] = ['today', 'week', 'month'];
    const out: Record<FilterKey, Option[]> = {
      sport: [{ label: t('sports.all'), v: undefined }, ...CORE_SPORTS.map((x) => ({ label: t(`sports.${x}`), v: x }))],
      tournamentId: az(bySport(c?.tournaments.values() ?? []).filter((x) => used.has(x.id)).map((x) => ({ label: x.name, v: x.id }))),
      teamId: az(bySport(c?.teams.values() ?? []).map((x) => ({ label: x.team.name, v: x.team.id }))),
      category: [any, ...categoriesIn(bySport(c?.videos ?? [])).map((k) => ({ label: t(`highlights.cat_${k}`), v: k }))],
      date: [any, ...dates.map((k) => ({ label: t(`highlights.${k}`), v: k }))],
    };
    return out;
  }, [c, f.sport, t]);
  const valueOf = (k: FilterKey) => (f[k] ? options[k].find((o) => o.v === f[k])?.label : undefined);
  const chosen = keys.filter((k) => f[k]);
  // Choices that belong to another sport would leave the page empty.
  const pick = (k: FilterKey, v: string | undefined) => setF((x) => (k === 'sport' ? { date: x.date, sport: v as Filters['sport'] } : { ...x, [k]: v }));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      <PageTop title={t('highlights.title')} about={t('highlights.about')}>
        <TournamentHeader />
      </PageTop>
      <ScrollView
        ref={list}
        contentContainerStyle={{ paddingBottom: space + 12 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        // The live videos end about this far down.
        onScroll={(e) => setLiveSeen(e.nativeEvent.contentOffset.y < 530)}
        refreshControl={<RefreshControl refreshing={busy && !!c} onRefresh={reload} tintColor={ch.navy} colors={[ch.navy]} />}
      >
        <Page>
          <NeuTabs value={tab} onChange={setTab} items={TABS.map((x) => ({ v: x, label: t(`highlights.tab_${x}`), icon: TAB_ICON[x] }))} />

          <View style={styles.search}>
            <SearchFilterRow value={text} onChange={setText} placeholder={t('highlights.search')} filterCount={chosen.length} onFilter={() => setSheet('menu')} />
          </View>
          {/* What is filtered stays visible; tap one to remove it. */}
          {chosen.length > 0 && (
            <View style={styles.chosen}>
              {chosen.map((k) => (
                <Pressable key={k} onPress={() => pick(k, undefined)} accessibilityRole="button" accessibilityLabel={t('highlights.removeFilter', { name: valueOf(k) ?? t(FILTER_LABEL[k]) })} hitSlop={4} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                  <T size={13} w={700} color={lv.lime} numberOfLines={1} style={styles.shrink}>
                    {valueOf(k) ?? t(FILTER_LABEL[k])}
                  </T>
                  <Ionicons name="close" size={15} color={ch.white} />
                </Pressable>
              ))}
            </View>
          )}

          {error ? (
            <LoadError offline={error.offline} onRetry={reload} />
          ) : !c ? (
            <LoadingBlock />
          ) : q ? (
            <Results key={q} c={c} q={q} f={active} />
          ) : tab === 'liveScore' ? (
            <ScoreTab key={JSON.stringify(active)} c={c} f={active} mine={mine} />
          ) : (
            <VideoTab key={JSON.stringify(active)} c={c} f={active} mine={mine} onScreen={liveSeen} />
          )}
        </Page>
      </ScrollView>

      <FilterMenu visible={sheet === 'menu'} rows={keys.map((k) => ({ key: k, label: t(FILTER_LABEL[k]), value: valueOf(k) }))} onPick={(k) => setSheet(k as FilterKey)} onClear={() => setF({})} onClose={() => setSheet(null)} />
      {keys.map((k) => (
        <OptionSheet<string | undefined> key={k} visible={sheet === k} title={t(FILTER_LABEL[k])} options={options[k]} value={f[k]} onPick={(v) => pick(k, v)} onClose={() => setSheet('menu')} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  pressed: { opacity: 0.7 },
  search: { marginTop: 14 },
  shrink: { flexShrink: 1 },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { maxWidth: '100%', minHeight: 38, borderRadius: 19, paddingLeft: 14, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ch.navy },
  empty: { marginTop: 22 },
});
