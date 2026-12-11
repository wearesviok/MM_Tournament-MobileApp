import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOutRight, LinearTransition } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { cardBucket, type CardBucket } from '@/services/challengeLifecycle';
import { canManageResult, canRemove, needsAction, type ChallengeCategory, type TeamChallengeRow } from '@/services/teamChallenges';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { placeOf, shortDate, TeamCrest, useTeamChallengeList, XMark } from './TeamChallengeList';

const CATEGORIES: { key: ChallengeCategory; label: string }[] = [
  { key: 'team', label: 'Team' },
  { key: 'player', label: 'Player' },
  { key: 'open', label: 'Open' },
  { key: 'fitness', label: 'Fitness' },
];
const CAT_WORD: Record<ChallengeCategory, string> = { team: 'Team', player: 'Player', open: 'Open', fitness: 'Fitness' };

type Tone = { main: string; tint: string; text: string; ring: string; glow: string; onFill: string; fill: string };
const STATUSES: { key: CardBucket; label: string; icon: 'clock' | 'ball' | 'calcheck'; tone: Tone }[] = [
  {
    key: 'pending',
    label: 'Pending',
    icon: 'clock',
    tone: { main: ch.amberMain, tint: ch.amberTint, text: ch.amberText, ring: ch.amberRing, glow: ch.amberGlow, fill: ch.amberMain, onFill: ch.navy },
  },
  {
    key: 'matchday',
    label: 'Matchday',
    icon: 'ball',
    tone: { main: ch.blueMain, tint: ch.blueTint, text: ch.blueText, ring: ch.blueRing, glow: ch.blueGlow, fill: ch.blueMain, onFill: ch.white },
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    icon: 'calcheck',
    tone: { main: ch.greenMain, tint: ch.greenTint, text: ch.greenText, ring: ch.greenRing, glow: ch.greenGlow, fill: ch.greenText, onFill: ch.white },
  },
];
const EMPTY: Record<CardBucket, string> = {
  pending: 'Nothing pending. Start a challenge below.',
  matchday: 'No matches today.',
  upcoming: 'No upcoming matches.',
};
const GAP = 8;
const MAX_LIST = 246;

/** 15 px outline icons with a 2.4 px stroke (icon fonts can't set the stroke). */
function StatusIcon({ kind, color }: { kind: 'clock' | 'ball' | 'calcheck'; color: string }) {
  const p = { stroke: color, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24">
      {kind === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M12 7v5l3 2" {...p} />
        </>
      )}
      {kind === 'ball' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M5.6 5.6c3.6 3.6 3.6 9.2 0 12.8M18.4 5.6c-3.6 3.6-3.6 9.2 0 12.8" {...p} />
        </>
      )}
      {kind === 'calcheck' && (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} {...p} />
          <Path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4" {...p} />
        </>
      )}
    </Svg>
  );
}

/** Team names use their short name in the banner ("Techies XI"); players their full name ("Rahul M."). */
const nameIn = (r: TeamChallengeRow) => (r.category === 'team' ? r.opponent.short : r.opponent.name);
export const isReceived = (r: TeamChallengeRow) => r.status === 'pending' && r.direction === 'received';

export function titleOf(r: TeamChallengeRow) {
  if (r.title) return r.title;
  return isReceived(r) ? `${r.opponent.name} challenged you` : `vs ${r.opponent.name}`;
}
/** "{Category} · {sport} · {day date} · {time} · {place}" (fitness: progress instead of sport and time). */
function detailOf(r: TeamChallengeRow, bucket: CardBucket) {
  const day = bucket === 'matchday' ? 'Today' : shortDate(r.date, true);
  if (r.category === 'fitness') return [CAT_WORD.fitness, r.status === 'live' ? (r.progress ?? 'In progress') : `Starts ${day}`, placeOf(r)].join(' · ');
  return [CAT_WORD[r.category], sportName(r.sport), day, fmtTime(r.time), placeOf(r)].join(' · ');
}

/**
 * Challenges page → My challenges (replaces "Needs you"): one white card with Category filters
 * (Team · Player · Open · Fitness), Status filters (Pending · Matchday · Upcoming), a "Results need
 * you" banner, white rows (amber / blue stripe) (3 visible, then the list scrolls inside) and "View all {total} ›".
 * `focus` (from "View in My challenges"): open that category + status and highlight the card for 2 s.
 */
export function MyChallengesCard({ sport, focus }: { sport: string; focus?: { category: ChallengeCategory; status: CardBucket; id?: string } }) {
  const narrow = useWindowDimensions().width < 360;
  const [cat, setCat] = useState<ChallengeCategory>('team');
  const [status, setStatus] = useState<CardBucket>('pending');
  const [hl, setHl] = useState<string | undefined>();
  const list = useTeamChallengeList(sport);
  const today = list.data?.today ?? '';

  // A new "View in My challenges" request: switch filters, reload (the new card), highlight it.
  const focusKey = focus ? `${focus.category}|${focus.status}|${focus.id ?? ''}` : '';
  const [seenFocus, setSeenFocus] = useState('');
  if (focusKey !== seenFocus) {
    setSeenFocus(focusKey);
    if (focus) {
      setCat(focus.category);
      setStatus(focus.status);
      setHl(focus.id);
      list.reload();
    }
  }
  // Back from Challenge details / history: pick up any accept, decline, remove or withdraw made there.
  const { reload } = list;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else reload();
    }, [reload]),
  );
  useEffect(() => {
    if (!hl) return;
    const t = setTimeout(() => setHl(undefined), 2000);
    return () => clearTimeout(t);
  }, [hl]);

  const all = useMemo(() => list.data?.rows ?? [], [list.data]);
  const byCat = useMemo(() => {
    const out: Record<ChallengeCategory, { r: TeamChallengeRow; b: CardBucket }[]> = { team: [], player: [], open: [], fitness: [] };
    for (const r of all) {
      const b = cardBucket(r, today);
      if (b) out[r.category].push({ r, b });
    }
    return out;
  }, [all, today]);
  const inCat = byCat[cat];
  const counts = useMemo(() => {
    const c: Record<CardBucket, number> = { pending: 0, matchday: 0, upcoming: 0 };
    for (const it of inCat) c[it.b] += 1;
    return c;
  }, [inCat]);
  const replyDue = inCat.some((it) => isReceived(it.r) && canManageResult(it.r));
  const rows = useMemo(() => {
    const r = inCat.filter((it) => it.b === status).map((it) => it.r);
    // Pending: received (need a reply) first, then newest. Matchday / Upcoming: soonest first.
    if (status === 'pending') r.sort((a, b) => Number(isReceived(b)) - Number(isReceived(a)) || b.createdAt - a.createdAt);
    else r.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    return r;
  }, [inCat, status]);

  // "Results need you": any category, oldest first.
  const due = useMemo(() => all.filter(needsAction).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)), [all]);

  // Three rows visible, then the list scrolls inside (rows differ in height: measure them; ≈ 246 px).
  const [heights, setHeights] = useState<Record<string, number>>({});
  const firstThree = rows.slice(0, 3);
  const measured = firstThree.every((r) => heights[r.id]);
  const maxH = rows.length > 3 ? (measured ? firstThree.reduce((s, r) => s + heights[r.id]!, 0) + GAP * 2 + 16 : MAX_LIST) : undefined;

  return (
    <View>
      <View style={styles.head}>
        <Heavy size={22} accessibilityRole="header">
          My challenges
        </Heavy>
        {/* Category: all four visible, equal width */}
        <View style={styles.row4} accessibilityLabel="Challenge category">
          {CATEGORIES.map((c) => {
            const on = c.key === cat;
            const n = byCat[c.key].length;
            return (
              <Pressable
                key={c.key}
                onPress={() => setCat(c.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${c.label}, ${n}`}
                style={[styles.catBtn, narrow && styles.tight, on && styles.catOn]}
              >
                <T size={narrow ? 12 : 13} w={700} color={on ? ch.white : ch.text} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {c.label}
                  <T size={narrow ? 11 : 12} w={500} color={on ? ch.neon : ch.muted}>
                    {' '}
                    {n}
                  </T>
                </T>
              </Pressable>
            );
          })}
        </View>
        {/* Status: Pending · Matchday · Upcoming */}
        <View style={styles.row3} accessibilityLabel="Filter by status">
          {STATUSES.map((s) => {
            const on = s.key === status;
            const t = s.tone;
            const fg = on ? t.onFill : t.text;
            const dot = s.key === 'pending' && replyDue;
            return (
              <Pressable
                key={s.key}
                onPress={() => setStatus(s.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${s.label}, ${counts[s.key]}${dot ? ', a challenge needs your reply' : ''}`}
                style={[
                  styles.statusBtn,
                  on ? { backgroundColor: t.fill, borderColor: t.fill, borderWidth: 2, boxShadow: t.glow } : { backgroundColor: t.tint, borderColor: t.ring, borderWidth: 1.5 },
                ]}
              >
                {/* Small phones (~320 pt): no icon, so every label stays readable on one row. */}
                {!narrow && <StatusIcon kind={s.icon} color={on ? t.onFill : t.main} />}
                <T size={13} w={700} color={fg} numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.shrink}>
                  {s.label}
                </T>
                <T size={13} w={800} color={fg} maxFontSizeMultiplier={1.15}>
                  {counts[s.key]}
                </T>
                {dot && <View style={styles.dot} />}
              </Pressable>
            );
          })}
        </View>
        {due.length > 0 && <ResultsBanner due={due} onOpen={list.onAction} narrow={narrow} />}
      </View>

      {list.data === null ? (
        <View style={[styles.list, styles.bleed]}>
          {[0, 1].map((i) => (
            <Skeleton key={i} width="100%" height={64} r={14} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <T size={13} w={500} color={ch.muted} align="center" style={styles.empty}>
          {EMPTY[status]}
        </T>
      ) : (
        <ScrollView
          style={[styles.bleed, maxH ? { maxHeight: maxH } : null]}
          contentContainerStyle={styles.list}
          nestedScrollEnabled
          showsVerticalScrollIndicator={rows.length > 3}
        >
          {rows.map((r) => (
            <View key={r.id} onLayout={(e) => setHeights((h) => (h[r.id] === e.nativeEvent.layout.height ? h : { ...h, [r.id]: e.nativeEvent.layout.height }))}>
              <Row r={r} bucket={status} narrow={narrow} highlight={hl === r.id} busy={list.busy} onRemove={list.askRemove} onRespond={list.respond} />
            </View>
          ))}
        </ScrollView>
      )}

      <Pressable
        onPress={() => router.push('/challenge-history')}
        accessibilityRole="link"
        accessibilityLabel={`View all ${list.data?.total ?? 0} challenges in your challenge history`}
        style={styles.viewAll}
      >
        <T size={14} w={700} color={ch.text}>
          View all {list.data?.total ?? 0}
        </T>
        <Ionicons name="chevron-forward" size={16} color={ch.text} />
      </Pressable>
      {list.dialog}
    </View>
  );
}

function ResultsBanner({ due, onOpen, narrow }: { due: TeamChallengeRow[]; onOpen: (r: TeamChallengeRow) => void; narrow: boolean }) {
  const first = due[0]!;
  const verb = (r: TeamChallengeRow) => (r.enteredBy === 'them' ? 'Confirm' : 'Enter score');
  const line = due.map((r) => `${verb(r)} vs ${nameIn(r)}`).join(' · ');
  const btn = first.enteredBy === 'them' ? 'Confirm' : 'Enter';
  return (
    <View style={styles.banner} role="status" accessibilityLiveRegion="polite">
      {!narrow && (
        <View style={styles.trophy}>
          <Ionicons name="trophy-outline" size={18} color={ch.white} />
        </View>
      )}
      <View style={styles.flex}>
        <T size={15} w={800} color={ch.lostFg} numberOfLines={1}>
          {due.length} result{due.length === 1 ? '' : 's'} need{due.length === 1 ? 's' : ''} you
        </T>
        <T size={12} w={500} color={ch.muted} numberOfLines={1}>
          {line}
        </T>
      </View>
      <Pressable
        onPress={() => onOpen(first)}
        accessibilityRole="button"
        accessibilityLabel={`${btn === 'Enter' ? 'Enter the score' : 'Confirm the result'} for the match against ${first.opponent.name}`}
        style={styles.bannerBtn}
      >
        <T size={13} w={700} color={ch.white}>
          {btn}
        </T>
      </Pressable>
    </View>
  );
}

function Row({
  r,
  bucket,
  narrow,
  highlight,
  busy,
  onRemove,
  onRespond,
}: {
  r: TeamChallengeRow;
  bucket: CardBucket;
  narrow: boolean;
  highlight: boolean;
  busy: boolean;
  onRemove: (r: TeamChallengeRow) => void;
  onRespond: (r: TeamChallengeRow, yes: boolean) => void;
}) {
  const received = isReceived(r);
  const answer = received && canManageResult(r);
  const removable = canRemove(r);
  const pill =
    bucket === 'pending'
      ? { label: 'Pending', bg: ch.amberTint, fg: ch.amberText }
      : bucket === 'matchday'
        ? { label: r.status === 'live' ? 'Live' : 'Matchday', bg: ch.blueTint, fg: ch.blueText }
        : { label: 'Accepted', bg: ch.greenTint, fg: ch.greenText };
  const stripe = received ? ch.amberMain : bucket === 'matchday' ? ch.blueMain : null;
  const shadow = [stripe && `inset 3px 0 0 ${stripe}`, ch.rowShadow, highlight && `0 0 0 3px ${ch.neon}`].filter(Boolean).join(', ');
  const detail = detailOf(r, bucket);
  const cut = detail.indexOf(' · ');
  return (
    <Animated.View exiting={FadeOutRight.duration(240)} layout={LinearTransition.duration(220)} style={[styles.row, shadow ? { boxShadow: shadow } : null]}>
      <Pressable
        onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: r.id } })}
        accessibilityRole="link"
        accessibilityLabel={`Open details: ${titleOf(r)}`}
        style={({ pressed }) => [styles.rowTop, pressed && styles.pressed]}
      >
        {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} onNavy />}
        <View style={styles.flex}>
          <T size={15} w={700} color={ch.text} numberOfLines={1}>
            {titleOf(r)}
          </T>
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            <T size={13} w={700} color={ch.text}>
              {detail.slice(0, cut)}
            </T>
            {detail.slice(cut)}
          </T>
        </View>
        {!answer && (
          <View style={[styles.pill, { backgroundColor: pill.bg }, removable && styles.pillRoom]}>
            <T size={12} w={700} color={pill.fg} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {pill.label}
            </T>
          </View>
        )}
      </Pressable>
      {answer && (
        <View style={[styles.answer, !narrow && styles.answerIndent]}>
          <Pressable
            onPress={() => onRespond(r, false)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Decline: ${titleOf(r)}`}
            style={[styles.answerBtn, { backgroundColor: ch.grey }, busy && styles.busy]}
          >
            <T size={14} w={800} color={ch.navy}>
              Decline
            </T>
          </Pressable>
          <Pressable
            onPress={() => onRespond(r, true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Accept: ${titleOf(r)}`}
            style={[styles.answerBtn, styles.accept, busy && styles.busy]}
          >
            <T size={14} w={800} color={ch.navy}>
              Accept
            </T>
          </Pressable>
        </View>
      )}
      {removable && (
        <Pressable onPress={() => onRemove(r)} accessibilityRole="button" accessibilityLabel={`Remove challenge with ${r.opponent.name}`} style={styles.x}>
          <XMark color={ch.red} />
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.75 },
  // No card: the section sits on the page background, aligned with the other sections' padding.
  head: { paddingBottom: 4, gap: 10 },
  row4: { flexDirection: 'row', gap: 6 },
  catBtn: {
    flex: 1,
    minWidth: 0,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: ch.white,
    borderWidth: 1.5,
    borderColor: ch.border,
  },
  tight: { paddingHorizontal: 1 },
  catOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  row3: { flexDirection: 'row', gap: 6, paddingTop: 2 },
  statusBtn: { flex: 1, minWidth: 0, height: 38, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  // 10 px red dot + 2 px white ring.
  dot: { position: 'absolute', top: -5, right: -5, width: 14, height: 14, borderRadius: 7, backgroundColor: ch.red, borderWidth: 2, borderColor: ch.white },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 12,
    backgroundColor: ch.alertBg,
    borderWidth: 1.5,
    borderColor: ch.alertBorder,
  },
  trophy: { width: 34, height: 34, borderRadius: 17, backgroundColor: ch.red, alignItems: 'center', justifyContent: 'center' },
  bannerBtn: { height: 34, borderRadius: 17, paddingHorizontal: 14, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  // 3 px inset (cancelled by the negative margin) so the highlight ring isn't clipped by the scroll view.
  list: { gap: GAP, paddingTop: 12, paddingHorizontal: 3, paddingBottom: 4 },
  bleed: { marginHorizontal: -3 },
  empty: { paddingVertical: 16 },
  row: { backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border, borderRadius: 14, padding: 12, gap: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pill: { borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  pillRoom: { marginRight: 24 },
  answer: { flexDirection: 'row', gap: 8 },
  answerIndent: { paddingLeft: 52 },
  answerBtn: { flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  accept: { backgroundColor: ch.neon, borderWidth: 1.5, borderColor: ch.neonEdge },
  busy: { opacity: 0.5 },
  x: { position: 'absolute', top: 2, right: 2, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  viewAll: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 2, minHeight: 44, paddingVertical: 10, paddingHorizontal: 16 },
});
