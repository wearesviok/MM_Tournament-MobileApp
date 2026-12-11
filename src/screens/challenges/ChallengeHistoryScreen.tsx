import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { byMonth, challengeHistory, type HistoryItem } from '@/services/challengeHistory';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { detailOf, pillOf, ROW_H, shortDate, STATUS, StatusFilters, StatusPill, TeamCrest, type FilterKey } from './TeamChallengeList';

const PAD = 18;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (ts: number) => `${new Date(ts).getDate()} ${MONTHS[new Date(ts).getMonth()]}`;
type Filter = Extract<FilterKey, 'all' | 'upcoming' | 'completed' | 'withdrawn' | 'cancelled' | 'expired' | 'forfeit'>;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'withdrawn', label: 'Withdrawn' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'expired', label: 'Expired' },
  { key: 'forfeit', label: 'Forfeit' },
];
const EMPTY: Record<Filter, string> = {
  all: 'No challenges yet.',
  upcoming: 'No upcoming matches.',
  completed: 'No completed matches yet.',
  withdrawn: 'No withdrawn challenges.',
  cancelled: 'No cancelled challenges.',
  expired: 'No expired challenges.',
  forfeit: 'No forfeits.',
};

function HistoryRow({ it, today }: { it: HistoryItem; today: string }) {
  const pill = it.row ? pillOf(it.row) : STATUS[it.status];
  const detail = it.row
    ? detailOf(it.row, today)
    : it.status === 'withdrawn'
      ? `Withdrawn by ${it.withdrawnBy ?? 'the other side'} · ${it.withdrawnAt ? dayOf(it.withdrawnAt) : ''}`
      : `${it.kind === 'Fitness' ? 'Fitness' : `${it.kind} · ${sportName(it.sport)}`} · ${shortDate(it.date, true)} · ${fmtTime(it.time)} · ${it.place}`;
  return (
    <View style={styles.row}>
      <TeamCrest id={it.crest.id} name={it.crest.name} initials={it.crest.initials} />
      <View style={styles.flex}>
        <T size={15} w={700} color={ch.text} numberOfLines={1}>
          {it.title}
        </T>
        <T size={13} w={500} color={ch.muted} numberOfLines={1}>
          {detail}
        </T>
      </View>
      <StatusPill s={it.status} label={pill.label} tone={pill} />
    </View>
  );
}

/**
 * Profile → Challenge history: every challenge (Team, Player, Open, Fitness) and every status,
 * including ones the player removed. Newest first, grouped by month. Read-only (no ✕).
 */
export function ChallengeHistoryScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [today, setToday] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    let alive = true;
    challengeHistory().then((h) => {
      if (!alive) return;
      const d = new Date();
      setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
      setItems(h);
    });
    return () => {
      alive = false;
    };
  }, []);

  const sections = useMemo(() => byMonth((items ?? []).filter((it) => filter === 'all' || it.bucket === filter)), [items, filter]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/my-challenges'));

  const header = (
    <View>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={4}>
          <Ionicons name="arrow-back" size={24} color={ch.text} />
        </Pressable>
        <View style={styles.flex}>
          <Heavy size={28} accessibilityRole="header" numberOfLines={1}>
            Challenge history
          </Heavy>
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            Every challenge · Team, Player, Open, Fitness
          </T>
        </View>
      </View>
      <View style={styles.filterRow}>
        <StatusFilters items={FILTERS} value={filter} onChange={setFilter} />
      </View>
      {items === null ? (
        <View style={styles.skeletons}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width={340} height={ROW_H} r={16} />
          ))}
        </View>
      ) : sections.length === 0 ? (
        <T size={13} w={500} color={ch.muted} align="center" style={styles.empty}>
          {EMPTY[filter]}
        </T>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SectionList
        sections={sections}
        keyExtractor={(it) => it.id}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <T size={13} w={700} color={ch.muted} style={styles.month} accessibilityRole="header">
            {section.title.toUpperCase()}
          </T>
        )}
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <HistoryRow it={item} today={today} />
          </View>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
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
  filterRow: { paddingHorizontal: PAD, paddingTop: 20 },
  skeletons: { paddingHorizontal: PAD, gap: 8 },
  empty: { marginTop: 24, paddingHorizontal: PAD },
  month: { paddingHorizontal: PAD, marginTop: 12, marginBottom: 8, letterSpacing: 1.2 },
  cardWrap: { paddingHorizontal: PAD, marginBottom: 8 },
  row: {
    minHeight: ROW_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: ch.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ch.border,
  },
});
