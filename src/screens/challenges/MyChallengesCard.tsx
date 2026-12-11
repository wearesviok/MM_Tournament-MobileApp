import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOutRight, LinearTransition } from 'react-native-reanimated';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { otherChallenges, type HistoryItem, type HistoryKind } from '@/services/challengeHistory';
import { pageBucket, type PageBucket } from '@/services/challengeLifecycle';
import { canManageResult, canRemove, needsAction, type TeamChallengeRow } from '@/services/teamChallenges';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { detailOf, pillOf, shortDate, STATUS, StatusPill, TeamCrest, useTeamChallengeList } from './TeamChallengeList';

export type MyType = 'team' | 'player' | 'open' | 'fitness';
const TYPES: { key: MyType; label: string; kind: HistoryKind }[] = [
  { key: 'team', label: 'Team', kind: 'Team' },
  { key: 'player', label: 'Player', kind: 'Player' },
  { key: 'open', label: 'Open', kind: 'Open' },
  { key: 'fitness', label: 'Fitness', kind: 'Fitness' },
];
const STATUSES: { key: PageBucket; label: string; bg: string; fg: string }[] = [
  { key: 'pending', label: 'Pending', bg: ch.waitingBg, fg: ch.waitingFg },
  { key: 'upcoming', label: 'Upcoming', bg: ch.wonBg, fg: ch.wonFg },
  { key: 'results', label: 'Results', bg: ch.lostBg, fg: ch.lostFg },
  { key: 'completed', label: 'Completed', bg: ch.drawBg, fg: ch.drawFg },
];
const EMPTY: Record<PageBucket, string> = {
  pending: 'No pending challenges.',
  upcoming: 'No upcoming matches.',
  results: 'No results to enter or confirm.',
  completed: 'No completed matches yet.',
};
const GAP = 8;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

type Item = { key: string; bucket: PageBucket; team?: TeamChallengeRow; other?: HistoryItem; at: number; date: string; time: string };

/**
 * Challenges page → My challenges: one white card, Type buttons (Team · Player · Open · Fitness),
 * Status buttons (Pending · Upcoming · Results · Completed), deep navy rows (3 visible, then the list
 * scrolls inside) and "View all {total} ›" → Profile → Challenge history.
 * `focus` (from "View in My challenges"): open that type + status and highlight the card for 2 s.
 */
export function MyChallengesCard({ sport, focus }: { sport: string; focus?: { type: MyType; status: PageBucket; id?: string } }) {
  const narrow = useWindowDimensions().width < 360;
  const [type, setType] = useState<MyType>('team');
  const [status, setStatus] = useState<PageBucket>('pending');
  const [hl, setHl] = useState<string | undefined>();
  const list = useTeamChallengeList(sport, undefined, { onConfirmed: () => setStatus('completed') });
  const [others, setOthers] = useState<HistoryItem[] | null>(null);
  const [now, setNow] = useState('');
  useEffect(() => {
    let alive = true;
    otherChallenges().then((o) => {
      if (!alive) return;
      setOthers(o);
      setNow(today());
    });
    return () => {
      alive = false;
    };
  }, []);

  // A new "View in My challenges" request: switch filters, reload (the new card), highlight it.
  const focusKey = focus ? `${focus.type}|${focus.status}|${focus.id ?? ''}` : '';
  const [seenFocus, setSeenFocus] = useState('');
  if (focusKey !== seenFocus) {
    setSeenFocus(focusKey);
    if (focus) {
      setType(focus.type);
      setStatus(focus.status);
      setHl(focus.id);
      list.reload();
    }
  }
  useEffect(() => {
    if (!hl) return;
    const t = setTimeout(() => setHl(undefined), 2000);
    return () => clearTimeout(t);
  }, [hl]);

  const items = useMemo(() => {
    const out: Record<MyType, Item[]> = { team: [], player: [], open: [], fitness: [] };
    for (const r of list.data?.rows ?? []) {
      const b = pageBucket(r.status);
      if (b) out.team.push({ key: r.id, bucket: b, team: r, at: r.createdAt, date: r.date, time: r.time });
    }
    for (const o of others ?? []) {
      const b = pageBucket(o.status);
      const t = TYPES.find((x) => x.kind === o.kind)?.key;
      if (b && t) out[t].push({ key: o.id, bucket: b, other: o, at: o.at, date: o.date, time: o.time });
    }
    return out;
  }, [list.data, others]);

  const ofType = items[type];
  const counts = useMemo(() => {
    const c: Record<PageBucket, number> = { pending: 0, upcoming: 0, results: 0, completed: 0 };
    for (const it of ofType) c[it.bucket] += 1;
    return c;
  }, [ofType]);
  const resultsDue = ofType.some((it) => it.team && needsAction(it.team));
  const rows = useMemo(() => {
    const r = ofType.filter((it) => it.bucket === status);
    // Upcoming: soonest first · Results: waiting on you first · Completed: latest match first · Pending: newest sent first.
    if (status === 'upcoming') r.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    else if (status === 'results') r.sort((a, b) => Number(!!b.team && needsAction(b.team)) - Number(!!a.team && needsAction(a.team)));
    else if (status === 'completed') r.sort((a, b) => b.date.localeCompare(a.date));
    else r.sort((a, b) => b.at - a.at);
    return r;
  }, [ofType, status]);
  const total = (list.data?.total ?? 0) + (others?.length ?? 0);

  // Three rows visible, then the list scrolls inside (rows differ in height: measure them).
  const [heights, setHeights] = useState<Record<string, number>>({});
  const firstThree = rows.slice(0, 3);
  const measured = firstThree.every((r) => heights[r.key]);
  const maxH = rows.length > 3 && measured ? firstThree.reduce((s, r) => s + heights[r.key]!, 0) + GAP * 2 + 4 : undefined;

  const loading = list.data === null || others === null;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Heavy size={22} accessibilityRole="header">
          My challenges
        </Heavy>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.btnRow} accessibilityLabel="Challenge type">
          {TYPES.map((t) => {
            const on = t.key === type;
            const n = items[t.key].length;
            return (
              <Pressable
                key={t.key}
                onPress={() => setType(t.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${t.label}, ${n}`}
                style={[styles.typeBtn, on && styles.typeOn]}
              >
                <T size={13} w={700} color={on ? ch.white : ch.text}>
                  {t.label}{' '}
                  <T size={13} w={800} color={on ? ch.lime : ch.muted}>
                    {n}
                  </T>
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.btnRow} accessibilityLabel="Filter by status">
          {STATUSES.map((s) => {
            const on = s.key === status;
            const dot = s.key === 'results' && resultsDue;
            return (
              <Pressable
                key={s.key}
                onPress={() => setStatus(s.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${s.label}, ${counts[s.key]}${dot ? ', needs your action' : ''}`}
                style={[styles.statusBtn, { backgroundColor: on ? s.fg : s.bg, borderColor: s.fg }]}
              >
                <T size={13} w={700} color={on ? ch.white : s.fg} numberOfLines={1}>
                  {s.label} {counts[s.key]}
                </T>
                {dot && <View style={styles.dot} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.list}>
          {[0, 1].map((i) => (
            <Skeleton key={i} width="100%" height={68} r={14} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <T size={13} w={500} color={ch.muted} align="center" style={styles.empty}>
          {EMPTY[status]}
        </T>
      ) : (
        <ScrollView style={maxH ? { maxHeight: maxH } : undefined} contentContainerStyle={styles.list} nestedScrollEnabled showsVerticalScrollIndicator={rows.length > 3}>
          {rows.map((it) => (
            <View key={it.key} onLayout={(e) => setHeights((h) => (h[it.key] === e.nativeEvent.layout.height ? h : { ...h, [it.key]: e.nativeEvent.layout.height }))}>
              {it.team ? (
                <TeamRow
                  r={it.team}
                  today={list.data?.today ?? now}
                  narrow={narrow}
                  highlight={hl === it.key}
                  busy={list.busy}
                  onRemove={list.askRemove}
                  onAction={list.onAction}
                  onRespond={list.respond}
                />
              ) : (
                <OtherRow it={it.other!} narrow={narrow} />
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <Pressable
        onPress={() => router.push('/challenge-history')}
        accessibilityRole="link"
        accessibilityLabel={`View all ${total} challenges in your challenge history`}
        style={styles.viewAll}
      >
        <T size={14} w={700} color={ch.text}>
          View all {total}
        </T>
        <Ionicons name="chevron-forward" size={16} color={ch.text} />
      </Pressable>
      {list.dialog}
    </View>
  );
}

/** Details on navy: the first part ("Received", "Cricket", "Today"…) white and bold, the rest muted. */
function Detail({ text, lines = 2 }: { text: string; lines?: number }) {
  const i = text.indexOf(' · ');
  return (
    <T size={13} w={500} color={ch.mutedOnNavy} numberOfLines={lines}>
      <T size={13} w={700} color={ch.white}>
        {i < 0 ? text : text.slice(0, i)}
      </T>
      {i < 0 ? '' : text.slice(i)}
    </T>
  );
}

function TeamRow({
  r,
  today,
  narrow,
  highlight,
  busy,
  onRemove,
  onAction,
  onRespond,
}: {
  r: TeamChallengeRow;
  today: string;
  narrow: boolean;
  highlight: boolean;
  busy: boolean;
  onRemove: (r: TeamChallengeRow) => void;
  onAction: (r: TeamChallengeRow) => void;
  onRespond: (r: TeamChallengeRow, yes: boolean) => void;
}) {
  const pill = pillOf(r);
  const manage = canManageResult(r);
  const action = r.status === 'result_pending' && manage ? (r.enteredBy === 'them' ? 'confirm' : 'enter') : null;
  const answer = r.status === 'pending' && r.direction === 'received' && manage;
  const removable = canRemove(r);
  const stripe = r.status === 'pending' && r.direction === 'received' ? ch.amber : r.status === 'match_day' ? ch.lime : null;
  const shadow = [stripe && `inset 3px 0 0 ${stripe}`, highlight && `0 0 0 3px ${ch.lime}`].filter(Boolean).join(', ');
  return (
    <Animated.View exiting={FadeOutRight.duration(240)} layout={LinearTransition.duration(220)} style={[styles.row, shadow ? { boxShadow: shadow } : null]}>
      <View style={styles.rowTop}>
        {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} onNavy />}
        <View style={styles.flex}>
          <T size={15} w={700} color={ch.white} numberOfLines={1}>
            vs {r.opponent.name}
          </T>
          <Detail text={detailOf(r, today)} lines={narrow ? 3 : 2} />
        </View>
        {action ? (
          <Pressable
            onPress={() => onAction(r)}
            accessibilityRole="button"
            accessibilityLabel={`${action === 'enter' ? 'Enter result' : 'Confirm result'} for the match against ${r.opponent.name}`}
            style={[styles.act, { backgroundColor: action === 'enter' ? ch.white : ch.lime }]}
          >
            <T size={13} w={800} color={ch.navy} numberOfLines={1}>
              {action === 'enter' ? 'Enter result' : 'Confirm result'}
            </T>
          </Pressable>
        ) : !answer ? (
          <View style={removable && styles.pillRoom}>
            <StatusPill s={r.status} label={pill.label} tone={pill} />
          </View>
        ) : null}
      </View>
      {answer && (
        <View style={styles.answer}>
          <Pressable
            onPress={() => onRespond(r, true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Accept the challenge from ${r.opponent.name}`}
            style={[styles.answerBtn, { backgroundColor: ch.lime }, busy && styles.busy]}
          >
            <T size={14} w={800} color={ch.navy}>
              Accept
            </T>
          </Pressable>
          <Pressable
            onPress={() => onRespond(r, false)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Decline the challenge from ${r.opponent.name}`}
            style={[styles.answerBtn, { backgroundColor: ch.grey }, busy && styles.busy]}
          >
            <T size={14} w={800} color={ch.navy}>
              Decline
            </T>
          </Pressable>
        </View>
      )}
      {removable && (
        <Pressable onPress={() => onRemove(r)} accessibilityRole="button" accessibilityLabel={`Remove challenge to ${r.opponent.name}`} style={styles.x}>
          <Ionicons name="close" size={20} color={ch.xOnNavy} />
        </Pressable>
      )}
    </Animated.View>
  );
}

/** Player / Open / Fitness (samples: display only until those flows exist). */
function OtherRow({ it, narrow }: { it: HistoryItem; narrow: boolean }) {
  const detail = `${it.kind === 'Fitness' ? 'Fitness' : sportName(it.sport)} · ${shortDate(it.date, true)} · ${fmtTime(it.time)} · ${it.place}`;
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        {!narrow && <TeamCrest id={it.crest.id} name={it.crest.name} initials={it.crest.initials} onNavy />}
        <View style={styles.flex}>
          <T size={15} w={700} color={ch.white} numberOfLines={1}>
            {it.title}
          </T>
          <Detail text={detail} lines={narrow ? 3 : 2} />
        </View>
        <StatusPill s={it.status} label={STATUS[it.status].label} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, borderRadius: 22, boxShadow: ch.cardShadow, overflow: 'hidden' },
  head: { paddingTop: 16, paddingHorizontal: 12, paddingBottom: 4, gap: 10 },
  btnRow: { gap: 8, paddingTop: 4, paddingRight: 4, paddingBottom: 4 },
  typeBtn: { height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  typeOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  statusBtn: { height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 1.5 },
  // 10 px red dot + 2 px white ring.
  dot: { position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: ch.red, borderWidth: 2, borderColor: ch.white },
  list: { gap: GAP, padding: 12 },
  empty: { paddingVertical: 14, paddingHorizontal: 12 },
  row: { backgroundColor: ch.navy, borderRadius: 14, padding: 12, gap: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pillRoom: { marginRight: 24 },
  act: { height: 34, borderRadius: 17, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  answer: { flexDirection: 'row', gap: 8 },
  answerBtn: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.5 },
  x: { position: 'absolute', top: 2, right: 2, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  viewAll: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 2, minHeight: 44, paddingHorizontal: 12, marginBottom: 4 },
});
