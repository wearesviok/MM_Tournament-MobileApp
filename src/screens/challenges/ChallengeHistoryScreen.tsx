import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import {
  activeCount,
  byMonth,
  customRange,
  dayLabel,
  firstChallengeDate,
  periodLabel,
  FILTER_SPORTS,
  FILTER_STATUSES,
  matches,
  NO_FILTERS,
  PERIODS,
  showStatus,
  sportKey,
  type BrowseFilters,
  type ShowStatus,
} from '@/services/challengeBrowse';
import { allMyTeamChallenges, type ChallengeCategory, type TeamChallengeRow } from '@/services/teamChallenges';
import { ch, fontFamily } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { DateField } from './DateField';
import { TONES } from './statusTones';
import { TypeBadge } from './TypeBadge';
import { titleOf } from './MyChallengesCard';
import { sportName } from './parts';
import { scoreText, shortDate, TeamCrest } from './TeamChallengeList';

const PAD = 18;
const CATEGORIES: { key: ChallengeCategory; label: string }[] = [
  { key: 'team', label: 'Team' },
  { key: 'player', label: 'Player' },
  { key: 'open', label: 'Open' },
  { key: 'fitness', label: 'Fitness' },
];
type Tone = { label: string; bg: string; fg: string; main: string; on?: string };
/** Status pills (and filter chips: `main` = solid fill when selected). */
export const SHOW: Record<ShowStatus, Tone> = {
  pending: { label: 'Pending', bg: TONES.pending.tint, fg: TONES.pending.text, main: TONES.pending.fill, on: TONES.pending.onFill },
  matchday: { label: 'Matchday', bg: TONES.matchday.tint, fg: TONES.matchday.text, main: TONES.matchday.fill, on: TONES.matchday.onFill },
  upcoming: { label: 'Upcoming', bg: TONES.upcoming.tint, fg: TONES.upcoming.text, main: TONES.upcoming.fill, on: TONES.upcoming.onFill },
  won: { label: 'Won', bg: ch.greenTint, fg: ch.greenText, main: ch.greenText },
  lost: { label: 'Lost', bg: ch.lostBg, fg: ch.lostFg, main: ch.lostFg },
  draw: { label: 'Draw', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  withdrawn: { label: 'Withdrawn', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  removed: { label: 'Removed', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  declined: { label: 'Declined', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  expired: { label: 'Expired', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  result: { label: 'Result due', bg: ch.lostBg, fg: ch.lostFg, main: ch.lostFg },
  review: { label: 'Under review', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  cancelled: { label: 'Cancelled', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
  forfeit: { label: 'Forfeit', bg: ch.drawBg, fg: ch.drawFg, main: ch.drawFg },
};
const sportLabel = (k: string) => (k === 'running' ? 'Running' : k === 'walking' ? 'Walking' : k === 'fitness' ? 'Fitness' : sportName(k));
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MONTHS_PER_PAGE = 2;

export function ShowPill({ s }: { s: ShowStatus }) {
  const t = SHOW[s];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <T size={12} w={700} color={t.fg} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {t.label}
      </T>
    </View>
  );
}

/**
 * My challenges (full history): search, category buttons, filter sheet (type · sport · status ·
 * period), month groups (newest first) with Played / Won / Lost / Other tiles; every row opens
 * Challenge details. Older months load when scrolling to the end.
 */
export function ChallengeHistoryScreen() {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360;
  const [rows, setRows] = useState<TeamChallengeRow[] | null>(null);
  const [today, setToday] = useState('');
  const [category, setCategory] = useState<ChallengeCategory>('team');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sheet, setSheet] = useState(false);
  const [shown, setShown] = useState(MONTHS_PER_PAGE);

  // Load on every focus: coming back from Challenge details shows any change made there.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      allMyTeamChallenges().then((r) => {
        if (!alive) return;
        setToday(ymd(new Date()));
        setRows(r);
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  const f: BrowseFilters = { ...filters, category, q };
  const found = useMemo(() => (rows ?? []).filter((r) => matches(r, { ...filters, category, q }, today)), [rows, filters, category, q, today]);
  const months = useMemo(() => byMonth(found, today), [found, today]);
  const sections = months.slice(0, shown);
  const earliest = useMemo(() => firstChallengeDate(rows ?? [], today), [rows, today]);
  const countIn = (c: ChallengeCategory) => (rows ?? []).filter((r) => matches(r, { ...filters, category: c, q }, today)).length;
  const active = activeCount(filters);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));

  const chips: { key: string; label: string; remove: () => void }[] = [
    ...filters.sports.map((s) => ({ key: `s-${s}`, label: sportLabel(s), remove: () => setFilters((x) => ({ ...x, sports: x.sports.filter((y) => y !== s) })) })),
    ...filters.statuses.map((s) => ({ key: `t-${s}`, label: SHOW[s].label, remove: () => setFilters((x) => ({ ...x, statuses: x.statuses.filter((y) => y !== s) })) })),
    ...(filters.period === 'all' ? [] : [{ key: 'p', label: periodLabel(filters), remove: () => setFilters((x) => ({ ...x, period: 'all', from: undefined, to: undefined })) }]),
  ];

  const header = (
    <View>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={4}>
          <Ionicons name="arrow-back" size={24} color={ch.text} />
        </Pressable>
        <View style={styles.flex}>
          <Heavy size={28} accessibilityRole="header" numberOfLines={1}>
            My challenges
          </Heavy>
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            Every challenge, month by month
          </T>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search-outline" size={20} color={ch.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Team, player, sport or ID"
              placeholderTextColor={ch.muted}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search my challenges"
              style={styles.searchInput}
            />
            {!!q && (
              <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={ch.muted} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={`Filters, ${active} active`} style={styles.filterBtn}>
            <Ionicons name="options-outline" size={24} color={ch.neon} />
            {active > 0 && (
              <View style={styles.badge}>
                <T size={11} w={800} color={ch.navy} maxFontSizeMultiplier={1}>
                  {active}
                </T>
              </View>
            )}
          </Pressable>
        </View>

        <View style={styles.cats}>
          {CATEGORIES.map((c) => {
            const on = c.key === category;
            const n = countIn(c.key);
            return (
              <Pressable
                key={c.key}
                onPress={() => {
                  setCategory(c.key);
                  setShown(MONTHS_PER_PAGE);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${c.label}, ${n} challenge${n === 1 ? '' : 's'}`}
                style={[styles.cat, narrow && styles.catTight, on && styles.catOn]}
              >
                {/* Same icon set as "Start a challenge" and the challenge cards */}
                <TypeBadge type={c.key} ring={narrow ? 30 : 36} icon={narrow ? 15 : 18} stroke={2} color={on ? ch.neon : ch.navy} />
                <Heavy size={narrow ? 12 : 14} color={on ? ch.white : ch.navy} numberOfLines={1} maxFontSizeMultiplier={1}>
                  {c.label}
                </Heavy>
                <View style={[styles.catCount, narrow && styles.catCountTight, { backgroundColor: on ? ch.neon : ch.grey }]}>
                  <T size={11} w={800} color={ch.navy} maxFontSizeMultiplier={1}>
                    {n}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>

        {chips.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
            {chips.map((c) => (
              <Pressable key={c.key} onPress={c.remove} accessibilityRole="button" accessibilityLabel={`Remove filter ${c.label}`} style={styles.chip}>
                <T size={13} w={700} color={ch.white}>
                  {c.label}
                </T>
                <Ionicons name="close" size={14} color={ch.neon} />
              </Pressable>
            ))}
            <Pressable onPress={() => setFilters(NO_FILTERS)} accessibilityRole="button" style={styles.clear} hitSlop={6}>
              <T size={13} w={700} color={ch.text} style={styles.underline}>
                Clear all
              </T>
            </Pressable>
          </ScrollView>
        )}

        {rows === null ? (
          <View style={styles.skeletons}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width="100%" height={64} r={14} />
            ))}
          </View>
        ) : months.length === 0 ? (
          <T size={13} w={500} color={ch.muted} align="center" style={styles.empty}>
            No challenges match these filters.
          </T>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        onEndReached={() => shown < months.length && setShown((n) => n + MONTHS_PER_PAGE)}
        onEndReachedThreshold={0.4}
        renderSectionHeader={({ section }) => (
          <View style={styles.monthHead}>
            <View style={styles.monthRow}>
              <Heavy size={20} accessibilityRole="header" style={styles.flex}>
                {section.title}
              </Heavy>
              <T size={13} w={600} color={ch.muted}>
                {section.played} played · {section.total} total
              </T>
            </View>
            <View style={styles.tiles}>
              <Tile n={section.played} label="Played" bg={ch.white} fg={ch.text} border />
              <Tile n={section.won} label="Won" bg={ch.greenTint} fg={ch.greenText} />
              <Tile n={section.lost} label="Lost" bg={ch.lostBg} fg={ch.lostFg} />
              <Tile n={section.other} label="Other" bg={ch.drawBg} fg={ch.drawFg} />
            </View>
          </View>
        )}
        renderItem={({ item, index, section }) => <HistoryRow r={item} today={today} first={index === 0} last={index === section.data.length - 1} narrow={narrow} />}
        ListFooterComponent={
          shown < months.length ? (
            <T size={13} w={600} color={ch.muted} align="center" style={styles.more}>
              Loading older months…
            </T>
          ) : undefined
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
      <FilterSheet
        visible={sheet}
        value={f}
        today={today}
        earliest={earliest}
        count={(draft) => (rows ?? []).filter((r) => matches(r, draft, today)).length}
        onClose={() => setSheet(false)}
        onApply={(d) => {
          setCategory(d.category);
          setFilters({ sports: d.sports, statuses: d.statuses, period: d.period, ...(d.period === 'custom' ? { from: d.from, to: d.to } : { from: undefined, to: undefined }) });
          setShown(MONTHS_PER_PAGE);
          setSheet(false);
        }}
      />
    </View>
  );
}

function Tile({ n, label, bg, fg, border }: { n: number; label: string; bg: string; fg: string; border?: boolean }) {
  return (
    <View style={[styles.tile, { backgroundColor: bg }, border && styles.tileBorder]} accessible accessibilityLabel={`${n} ${label.toLowerCase()}`}>
      <T size={18} w={800} color={fg} maxFontSizeMultiplier={1.2}>
        {n}
      </T>
      <T size={11} w={600} color={fg} maxFontSizeMultiplier={1.2}>
        {label}
      </T>
    </View>
  );
}

function HistoryRow({ r, today, first, last, narrow }: { r: TeamChallengeRow; today: string; first: boolean; last: boolean; narrow: boolean }) {
  const s = showStatus(r, today);
  const result = r.status === 'completed' && r.score ? ` · ${scoreText(r)}` : '';
  const detail = `${sportLabel(sportKey(r))} · ${shortDate(r.date, true)}${result}`;
  return (
    <View style={styles.rowWrap}>
      <Pressable
        onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: r.id } })}
        accessibilityRole="link"
        accessibilityLabel={`${titleOf(r)}, ${detail}, ${SHOW[s].label}. Open challenge details`}
        style={({ pressed }) => [styles.row, first && styles.rowFirst, last && styles.rowLast, !first && styles.divider, pressed && styles.pressed]}
      >
        {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} />}
        <View style={styles.flex}>
          <T size={15} w={700} color={ch.text} numberOfLines={1}>
            {titleOf(r)}
          </T>
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            {detail}
          </T>
        </View>
        <ShowPill s={s} />
        <Ionicons name="chevron-forward" size={18} color={ch.muted} />
      </Pressable>
    </View>
  );
}

/** Filters: Type (single) · Sport (multi) · Status (multi, status colours) · Period (single). */
function FilterSheet({
  visible,
  value,
  today,
  earliest,
  count,
  onClose,
  onApply,
}: {
  visible: boolean;
  value: BrowseFilters;
  today: string;
  earliest: string;
  count: (f: BrowseFilters) => number;
  onClose: () => void;
  onApply: (f: BrowseFilters) => void;
}) {
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState(value);
  // Start from the applied filters each time it opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) setDraft(value);
  }
  const toggle = <K extends 'sports' | 'statuses'>(k: K, v: BrowseFilters[K][number]) =>
    setDraft((d) => ({ ...d, [k]: (d[k] as string[]).includes(v) ? (d[k] as string[]).filter((x) => x !== v) : [...(d[k] as string[]), v] }));
  const n = count(draft);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      hideClose
      swipeToClose
      scrimColor={ch.overlay}
      sheetStyle={[styles.sheet, { maxHeight: height * 0.9 }]}
      handleStyle={styles.handle}
      accessibilityLabel="Filters"
    >
      <View style={styles.sheetHead}>
        <Heavy size={24} accessibilityRole="header" style={styles.flex}>
          Filters
        </Heavy>
        <Pressable onPress={() => setDraft({ ...draft, ...NO_FILTERS })} accessibilityRole="button" hitSlop={10}>
          <T size={14} w={700} color={ch.text} style={styles.underline}>
            Reset
          </T>
        </Pressable>
      </View>
      <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetIn} showsVerticalScrollIndicator={false}>
        <Group label="TYPE">
          {CATEGORIES.map((c) => (
            <SheetChip key={c.key} label={c.label} on={draft.category === c.key} onPress={() => setDraft({ ...draft, category: c.key })} radio />
          ))}
        </Group>
        <Group label="SPORT">
          {FILTER_SPORTS.map((s) => (
            <SheetChip key={s} label={sportLabel(s)} on={draft.sports.includes(s)} onPress={() => toggle('sports', s)} />
          ))}
        </Group>
        <Group label="STATUS">
          {FILTER_STATUSES.map((s) => {
            const on = draft.statuses.includes(s);
            const t = SHOW[s];
            return (
              <Pressable
                key={s}
                onPress={() => toggle('statuses', s)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.statusChip, on ? { backgroundColor: t.main, borderColor: t.main } : { backgroundColor: t.bg, borderColor: t.bg }]}
              >
                <T size={13} w={700} color={on ? (t.on ?? ch.white) : t.fg}>
                  {t.label}
                </T>
              </Pressable>
            );
          })}
        </Group>
        <Group label="PERIOD">
          {PERIODS.map((p) => (
            <PeriodChip
              key={p.key}
              label={p.label}
              icon={p.key === 'custom'}
              on={draft.period === p.key}
              onPress={() => setDraft({ ...draft, period: p.key, ...(p.key === 'custom' ? customRange(draft.from, draft.to, today, earliest) : {}) })}
            />
          ))}
        </Group>
        {draft.period === 'custom' && draft.from && draft.to && (
          <View style={styles.range}>
            <View style={styles.rangeRow}>
              <DateField label="From" value={draft.from} min={earliest} max={today} onChange={(d) => setDraft({ ...draft, ...customRange(d, draft.to, today, earliest) })} />
              <T size={15} w={700} color={ch.muted} style={styles.dash}>
                –
              </T>
              <DateField label="To" value={draft.to} min={earliest} max={today} onChange={(d) => setDraft({ ...draft, ...customRange(draft.from, d, today, earliest) })} />
            </View>
            <T size={12} w={500} color={ch.muted}>
              Showing {dayLabel(draft.from)} to {dayLabel(draft.to)}
            </T>
          </View>
        )}
      </ScrollView>
      <Pressable onPress={() => onApply(draft)} accessibilityRole="button" style={styles.apply}>
        <T size={17} w={800} color={ch.navy}>
          Show {n} result{n === 1 ? '' : 's'}
        </T>
      </Pressable>
    </BottomSheet>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <T size={13} w={700} color={ch.muted} em={0.09}>
        {label}
      </T>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}
/** Period options: 36 px, sized to the text; "Custom dates" has a calendar icon. */
function PeriodChip({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.pChip, on && styles.sChipOn]}>
      {icon && <Ionicons name="calendar-outline" size={15} color={on ? ch.white : ch.navy} />}
      <T size={14} w={700} color={on ? ch.white : ch.navy}>
        {label}
      </T>
    </Pressable>
  );
}
function SheetChip({ label, on, onPress, radio }: { label: string; on: boolean; onPress: () => void; radio?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={radio ? { checked: on } : { checked: on }}
      style={[styles.sChip, on && styles.sChipOn]}
    >
      <T size={14} w={700} color={on ? ch.white : ch.text}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  header: {
    backgroundColor: ch.header,
    paddingHorizontal: PAD,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    boxShadow: ch.shadow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: PAD, paddingTop: 20, gap: 12 },
  searchRow: { flexDirection: 'row', gap: 10 },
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
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 4,
    backgroundColor: ch.neon,
    borderWidth: 2,
    borderColor: ch.page,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Square category boxes (same feel as "Start a challenge"); wider screens: max 110 px, centred.
  cats: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  cat: {
    flex: 1,
    minWidth: 0,
    maxWidth: 110,
    aspectRatio: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
    backgroundColor: ch.white,
    borderWidth: 2,
    borderColor: ch.border,
  },
  catTight: { gap: 3, paddingVertical: 4 },
  catOn: { backgroundColor: ch.navy, borderColor: ch.neon, boxShadow: ch.boxShadowOn },
  // Small phones: a smaller badge tucked into the corner, clear of the ring.
  catCountTight: { top: 3, right: 3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4 },
  catCount: { position: 'absolute', top: 6, right: 6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -PAD },
  chips: { paddingHorizontal: PAD, gap: 8, alignItems: 'center' },
  chip: { height: 32, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ch.navy },
  clear: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 4 },
  underline: { textDecorationLine: 'underline' },
  skeletons: { gap: 8 },
  empty: { marginTop: 12 },
  monthHead: { paddingHorizontal: PAD, marginTop: 24, marginBottom: 10, gap: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  tileBorder: { borderWidth: 1, borderColor: ch.border },
  rowWrap: { paddingHorizontal: PAD },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: ch.white,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: ch.border,
  },
  rowFirst: { borderTopWidth: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  rowLast: { borderBottomWidth: 1, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  divider: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  pressed: { backgroundColor: ch.page },
  pill: { borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  more: { paddingVertical: 16 },
  sheet: { paddingTop: 10, paddingHorizontal: 18, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 44, height: 5, backgroundColor: ch.dash, marginBottom: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  sheetBody: { flexShrink: 1 },
  sheetIn: { gap: 18, paddingBottom: 12 },
  group: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sChip: { minHeight: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  sChipOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  pChip: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ch.white,
    borderWidth: 1.5,
    borderColor: ch.border,
  },
  range: { gap: 8, marginTop: -6 },
  rangeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  dash: { height: 46, lineHeight: 46 },
  statusChip: { minHeight: 36, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center', borderWidth: 1.5 },
  apply: { height: 56, borderRadius: 28, backgroundColor: ch.neon, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
