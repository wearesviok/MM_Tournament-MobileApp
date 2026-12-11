import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Skeleton } from '@/components/ui/Skeleton';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import { T } from '@/screens/onboarding/kit';
import { pageBucket, type PageBucket } from '@/services/challengeLifecycle';
import {
  DEFAULT_FILTERS,
  myTeamFor,
  needsAction,
  RANKED_SPORTS,
  topTeams,
  type MyTeamInfo,
  type RankedTeamRow,
  type RankFilters,
  type TeamChallengeRow,
} from '@/services/teamChallenges';
import { interestSport, sportFilterOrder, TEAM_CHALLENGE_SPORT_IDS, teamUnit } from '@/config/challengeSports';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { ch, fontFamily } from '@/theme';
import { Chip, Heavy, Label } from './ChallengeSheet';
import { sportName } from './parts';
import { ROW_H as CARD_H, StatusFilters, TeamChallengeList, TeamCrest, useTeamChallengeList } from './TeamChallengeList';
import { TeamChallengePopup } from './TeamChallengePopup';

const PAD = 18;
const ROW_H = 68;
const n = (x: number) => x.toLocaleString('en-IN');
const EMPTY: Record<PageBucket, string> = {
  pending: 'No pending challenges. Challenge a team below.',
  upcoming: 'No upcoming matches.',
  results: 'No results to enter or confirm.',
  completed: 'No completed matches yet.',
};
const LABEL: Record<PageBucket, string> = { pending: 'Pending', upcoming: 'Upcoming', results: 'Results', completed: 'Completed' };

const DIST: { v: RankFilters['withinKm']; label: string }[] = [
  { v: 5, label: 'Within 5 km' },
  { v: 10, label: 'Within 10 km' },
  { v: 25, label: 'Within 25 km' },
  { v: null, label: 'Any distance' },
];
const SEASON: { v: RankFilters['season']; label: string }[] = [
  { v: 'season', label: 'This season' },
  { v: 'all', label: 'All time' },
];
type Panel = 'dist' | 'season' | 'level' | 'all' | null;

function FilterChip({ label, on, open, onPress }: { label: string; on: boolean; open?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.fChip, on && styles.fChipOn]}>
      <T size={13} w={700} color={ch.text} numberOfLines={1}>
        {label}
      </T>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={ch.text} />
    </Pressable>
  );
}

/**
 * Team challenge page (pushed on the stack from the Challenge page's "Team" card).
 * My challenges (10 latest, scroll inside the card) and Top teams ranked by
 * challenge points for a sport. Challenge on a team → popup (best time + a free
 * ground pre-picked) → Send → success, saved to My challenges as Pending.
 */
export function TeamChallengesScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { centre } = useJoin();
  const { user } = useSession();
  // Phase-one sports only: the player's interest sport first (selected), else Cricket.
  const interest = interestSport(user?.skills?.map((k) => k.sport) ?? []);
  const defaultSport: string = interest ?? TEAM_CHALLENGE_SPORT_IDS[0]!;
  // Small phones (~320 pt): ranked rows drop the crest so team names stay readable.
  const narrow = width < 360;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));

  // ── data ──
  // Follows the interest sport (the profile may load after the first render) until the player picks one.
  const [picked, setSport] = useState<string | null>(null);
  const sport = picked ?? defaultSport;
  const [filters, setFilters] = useState<RankFilters>(DEFAULT_FILTERS);
  const [panel, setPanel] = useState<Panel>(null);
  const [sportTeam, setSportTeam] = useState<MyTeamInfo | undefined>();
  // All of the team's challenges; the page shows the 10 latest for the selected status.
  const [newId, setNewId] = useState<string | undefined>();
  const [status, setStatus] = useState<PageBucket>('pending');
  // Confirming a result moves the card to Completed: follow it there.
  const {
    team: homeTeam,
    data: mine,
    justNow,
    askRemove,
    onAction,
    dialog,
    prepend,
  } = useTeamChallengeList(defaultSport, undefined, { onConfirmed: () => setStatus('completed') });
  // Withdrawn, declined, cancelled, expired and forfeit never show here: they live in Profile → Challenge history.
  const counts = useMemo(() => {
    const c: Record<PageBucket, number> = { pending: 0, upcoming: 0, results: 0, completed: 0 };
    for (const r of mine?.rows ?? []) {
      const b = pageBucket(r.status);
      if (b) c[b] += 1;
    }
    return c;
  }, [mine]);
  /** Red dot on Results: a result waits for this captain / admin. */
  const resultsDue = useMemo(() => (mine?.rows ?? []).some(needsAction), [mine]);
  const shownRows = useMemo(() => {
    const rows = (mine?.rows ?? []).filter((r) => pageBucket(r.status) === status);
    // Upcoming: soonest match first. Results: the ones waiting on you first. Else newest first.
    if (status === 'upcoming') rows.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    if (status === 'results') rows.sort((a, b) => Number(needsAction(b)) - Number(needsAction(a)));
    if (status === 'completed') rows.sort((a, b) => b.date.localeCompare(a.date));
    return rows.slice(0, 10);
  }, [mine, status]);
  const pageRef = useRef<ScrollViewInstance>(null);
  const mineY = useRef(0);
  const [ranked, setRanked] = useState<RankedTeamRow[] | null>(null);
  const [target, setTarget] = useState<RankedTeamRow | null>(null);

  useEffect(() => {
    let alive = true;
    setRanked(null); // eslint-disable-line react-hooks/set-state-in-effect -- show the skeleton while the new sport loads
    Promise.all([topTeams(sport, filters, centre), myTeamFor(sport)]).then(([r, t]) => {
      if (!alive) return;
      setRanked(r);
      setSportTeam(t);
    });
    return () => {
      alive = false;
    };
  }, [sport, filters, centre]);

  const sportsRow = useMemo(() => sportFilterOrder(interest).filter((s) => RANKED_SPORTS.includes(s)), [interest]);

  const onSent = (row: TeamChallengeRow) => {
    prepend(row); // saved straight away: top of My challenges as Pending
    setNewId(row.id);
    setStatus('pending');
  };
  const viewMine = () => {
    setTarget(null);
    pageRef.current?.scrollTo({ y: Math.max(0, mineY.current - 8), animated: true });
  };
  const seeAll = () => router.push('/challenge-history');

  const levelLabel = filters.level ? SKILL_LEVELS.find((l) => l.id === filters.level)!.label : 'Any level';
  const panelRow = (which: Exclude<Panel, null | 'all'>) => (
    <View key={which} style={styles.panelGroup}>
      {panel === 'all' && <Label>{which === 'dist' ? 'Distance' : which === 'season' ? 'Season' : 'Level'}</Label>}
      <View style={styles.wrapRow}>
        {which === 'dist' &&
          DIST.map((d) => (
            <Chip key={d.label} label={d.label} on={filters.withinKm === d.v} onPress={() => (setFilters({ ...filters, withinKm: d.v }), panel !== 'all' && setPanel(null))} />
          ))}
        {which === 'season' &&
          SEASON.map((d) => (
            <Chip key={d.label} label={d.label} on={filters.season === d.v} onPress={() => (setFilters({ ...filters, season: d.v }), panel !== 'all' && setPanel(null))} />
          ))}
        {which === 'level' &&
          [{ id: null, label: 'Any level' } as { id: SkillLevel | null; label: string }, ...SKILL_LEVELS].map((l) => (
            <Chip key={l.label} label={l.label} on={filters.level === l.id} onPress={() => (setFilters({ ...filters, level: l.id }), panel !== 'all' && setPanel(null))} />
          ))}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View style={styles.titleRow}>
          <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back to Challenges" style={styles.back} hitSlop={4}>
            <Ionicons name="arrow-back" size={24} color={ch.text} />
          </Pressable>
          <View style={styles.flex}>
            <Heavy size={28} accessibilityRole="header" numberOfLines={1}>
              Team challenge
            </Heavy>
            <T size={13} w={500} color={ch.muted} numberOfLines={1}>
              Your team · {homeTeam?.name ?? '—'}
            </T>
          </View>
        </View>
      </View>

      <ScrollView ref={pageRef} style={styles.flex} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        {/* My challenges */}
        <View style={styles.section} onLayout={(e) => (mineY.current = e.nativeEvent.layout.y)}>
          <View style={styles.sectionRow}>
            <Heavy size={24} accessibilityRole="header" style={styles.flex}>
              My challenges
            </Heavy>
            {!!mine?.total && (
              <Pressable
                onPress={seeAll}
                accessibilityRole="link"
                accessibilityLabel={`See all ${mine.total} challenges in your challenge history`}
                hitSlop={10}
                style={styles.link}
              >
                <T size={13} w={700} color={ch.text}>
                  See all {mine.total} ›
                </T>
              </Pressable>
            )}
          </View>
          {mine === null ? (
            <View style={styles.skeletons}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} width={width - PAD * 2} height={CARD_H} r={16} />
              ))}
            </View>
          ) : !homeTeam ? (
            <T size={13} w={500} color={ch.muted} align="center">
              Join or create a team to play team challenges.
            </T>
          ) : (
            <>
              <StatusFilters
                items={[
                  { key: 'pending', label: 'Pending', count: counts.pending },
                  { key: 'upcoming', label: 'Upcoming', count: counts.upcoming },
                  { key: 'results', label: 'Results', count: counts.results, dot: resultsDue },
                  { key: 'completed', label: 'Completed', count: counts.completed },
                ]}
                value={status}
                onChange={setStatus}
              />
              {shownRows.length === 0 ? (
                <T size={13} w={500} color={ch.muted} align="center" style={styles.emptyLine}>
                  {EMPTY[status]}
                </T>
              ) : (
                <>
                  <TeamChallengeList
                    rows={shownRows}
                    today={mine.today}
                    boxed
                    highlightId={newId}
                    scrollTopKey={newId}
                    team={homeTeam}
                    justNow={justNow}
                    onRemove={askRemove}
                    onAction={onAction}
                  />
                  <T size={12} w={500} color={ch.muted} align="center" style={styles.note}>
                    Showing {shownRows.length} {LABEL[status].toLowerCase()}
                    {shownRows.length > 3 ? ' · scroll for more' : ''}
                  </T>
                </>
              )}
            </>
          )}
        </View>

        {/* Top teams */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Heavy size={22} accessibilityRole="header" style={styles.flex}>
              Top teams
            </Heavy>
            <Pressable
              onPress={() => setPanel((p) => (p === 'all' ? null : 'all'))}
              accessibilityRole="button"
              accessibilityLabel="Ranking filters"
              accessibilityState={{ expanded: panel === 'all' }}
              style={styles.filterBtn}
            >
              <Ionicons name="options-outline" size={20} color={ch.lime} />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.sportRow}>
            {sportsRow.map((s) => {
              const on = s === sport;
              return (
                <Pressable
                  key={s}
                  onPress={() => {
                    setTarget(null);
                    setSport(s);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.sportChip, on && styles.sportChipOn]}
                >
                  <T size={14} w={700} color={on ? ch.white : ch.text}>
                    {sportName(s)}
                  </T>
                  {s === interest && (
                    <View style={styles.yours}>
                      <T size={10} w={700} color={ch.navy} em={0.08} maxFontSizeMultiplier={1}>
                        YOURS
                      </T>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.sportRow}>
            <FilterChip
              label={DIST.find((d) => d.v === filters.withinKm)!.label}
              on={filters.withinKm !== DEFAULT_FILTERS.withinKm}
              open={panel === 'dist'}
              onPress={() => setPanel((p) => (p === 'dist' ? null : 'dist'))}
            />
            <FilterChip
              label={SEASON.find((d) => d.v === filters.season)!.label}
              on={filters.season !== 'season'}
              open={panel === 'season'}
              onPress={() => setPanel((p) => (p === 'season' ? null : 'season'))}
            />
            <FilterChip label={levelLabel} on={!!filters.level} open={panel === 'level'} onPress={() => setPanel((p) => (p === 'level' ? null : 'level'))} />
          </ScrollView>
          {panel && <View style={styles.panel}>{panel === 'all' ? (['dist', 'season', 'level'] as const).map(panelRow) : panelRow(panel)}</View>}

          <T size={13} w={600} color={ch.muted} style={styles.rankNote}>
            Highest challenge points first · {sportName(sport)}
          </T>
          {ranked !== null && !sportTeam && (
            <T size={13} w={600} color={ch.muted} style={styles.rankNote}>
              You don&apos;t have a {sportName(sport)} {teamUnit(sport)} yet. Join or create one to send challenges.
            </T>
          )}

          <View style={styles.card}>
            {ranked === null ? (
              [0, 1, 2, 3].map((i) => (
                <View key={i} style={[styles.rankRow, i > 0 && styles.divider]}>
                  <Skeleton width={width - PAD * 2 - 28} height={40} r={8} />
                </View>
              ))
            ) : ranked.length === 0 ? (
              <View style={styles.empty}>
                <T size={14} w={600} color={ch.muted} align="center">
                  No teams match these filters. Try a wider distance.
                </T>
              </View>
            ) : (
              ranked.map((r, i) => (
                <View key={r.id} style={[styles.rankRow, i > 0 && styles.divider]}>
                  <T size={18} w={800} color={r.rank <= 3 ? ch.text : ch.muted} style={styles.rank} accessibilityLabel={`Rank ${r.rank}`}>
                    {r.rank}
                  </T>
                  {!narrow && <TeamCrest id={r.id} name={r.name} initials={r.initials} />}
                  <View style={styles.flex}>
                    <T size={15} w={700} color={ch.text} numberOfLines={2}>
                      {r.name}
                    </T>
                    <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                      {n(r.points)} pts · {r.w} W · {r.l} L
                    </T>
                    {(r.oftenWithdraws || r.noShowRisk) && (
                      <T size={12} w={700} color={ch.danger} numberOfLines={1}>
                        {[r.oftenWithdraws && 'Often withdraws', r.noShowRisk && 'No-show risk'].filter(Boolean).join(' · ')}
                      </T>
                    )}
                  </View>
                  {r.mine ? (
                    <View style={styles.yourTeam}>
                      <T size={12} w={800} color={ch.navy}>
                        Your team
                      </T>
                    </View>
                  ) : sportTeam ? (
                    <Pressable onPress={() => setTarget(r)} accessibilityRole="button" accessibilityLabel={`Challenge ${r.name}`} style={styles.challengeBtn}>
                      <T size={13} w={800} color={ch.white}>
                        Challenge
                      </T>
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <TeamChallengePopup target={target} sport={sport} myTeam={sportTeam} centre={centre} onClose={() => setTarget(null)} onSent={onSent} onView={viewMine} />
      {dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  header: { backgroundColor: ch.header, paddingHorizontal: PAD, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, boxShadow: ch.shadow, zIndex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 24, paddingHorizontal: PAD },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, minHeight: 40 },
  link: { minHeight: 44, justifyContent: 'center' },
  card: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, overflow: 'hidden' },
  empty: { padding: 20 },
  divider: { borderTopWidth: 1, borderTopColor: ch.border },
  note: { marginTop: 10 },
  skeletons: { gap: 8 },
  emptyLine: { paddingVertical: 8 },
  underline: { textDecorationLine: 'underline' },
  filterBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -PAD },
  sportRow: { paddingHorizontal: PAD, gap: 8, paddingBottom: 10 },
  sportChip: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ch.white,
    borderWidth: 1.5,
    borderColor: ch.border,
  },
  sportChipOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  yours: { backgroundColor: ch.lime, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  fChip: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ch.grey },
  fChipOn: { borderWidth: 1.5, borderColor: ch.navy },
  panel: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, padding: 12, marginBottom: 10, gap: 4 },
  panelGroup: { gap: 0 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rankNote: { marginBottom: 10 },
  rankRow: { minHeight: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  rank: { width: 24, textAlign: 'center', fontFamily: fontFamily.bodyHeavyItalic },
  yourTeam: { backgroundColor: ch.lime, borderRadius: 18, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  challengeBtn: { backgroundColor: ch.navy, borderRadius: 18, paddingHorizontal: 16, minHeight: 36, justifyContent: 'center' },
});
