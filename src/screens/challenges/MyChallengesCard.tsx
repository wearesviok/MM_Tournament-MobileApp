import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeOutRight, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { cardBucket, type CardBucket } from '@/services/challengeLifecycle';
import { canManageResult, canRemove, needsAction, type ChallengeCategory, type TeamChallengeRow } from '@/services/teamChallenges';
import { answerFitnessInvite } from '@/services/fitnessChallenges';
import { answerPlayerChallenge } from '@/services/playerChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { TONES, WORD_COLOR, type StatusWord } from './statusTones';
import { DirLine, isReceived, titleOf } from './Direction';
import { useRun } from './ui';
import { TypeBadge } from './TypeBadge';
import { placeOf, shortDate, TeamCrest, useTeamChallengeList, XMark } from './TeamChallengeList';

const TYPE_LABEL: Record<ChallengeCategory, string> = { team: 'Team', player: 'Player', open: 'Open', fitness: 'Fitness' };

const STATUSES: { key: CardBucket; label: string; icon: 'clock' | 'ball' | 'calcheck' }[] = [
  { key: 'pending', label: 'Pending', icon: 'clock' },
  { key: 'matchday', label: 'Matchday', icon: 'ball' },
  { key: 'upcoming', label: 'Upcoming', icon: 'calcheck' },
];
const EMPTY: Record<CardBucket, string> = {
  pending: 'Nothing pending. Start a challenge below.',
  matchday: 'No matches today.',
  upcoming: 'No upcoming matches.',
};
const GAP = 8;
const CARD_H = 70;
/** At most this many cards; the rest are behind "View all". */
const MAX_CARDS = 3;
const WORD: Record<CardBucket, string> = { pending: 'pending', matchday: 'matchday', upcoming: 'upcoming' };

/** 13 px outline icons with a 2.4 px stroke (icon fonts can't set the stroke). */
function StatusIcon({ kind, color }: { kind: 'clock' | 'ball' | 'calcheck'; color: string }) {
  const p = { stroke: color, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24">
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
/** Decline ✕ (16 px, 2.8 px stroke) and Accept ✓ (18 px, 3 px stroke). */
function Glyph({ kind, color }: { kind: 'x' | 'check'; color: string }) {
  const size = kind === 'x' ? 16 : 18;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={kind === 'x' ? 'M6 6l12 12M18 6L6 18' : 'M5 12.5l4.5 4.5L19 7.5'}
        stroke={color}
        strokeWidth={kind === 'x' ? 2.8 * (24 / 16) : 3 * (24 / 18)}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** Team names use their short name in the results sheet ("Techies XI"); players their full name ("Rahul M."). */
const nameIn = (r: TeamChallengeRow) => (r.category === 'team' ? r.opponent.short : r.opponent.name);
export { isReceived, titleOf };
function wordOf(r: TeamChallengeRow, bucket: CardBucket): StatusWord {
  if (bucket === 'pending') return isReceived(r) ? 'Reply needed' : 'Waiting';
  if (bucket === 'matchday') return r.status === 'live' ? 'Live' : 'Today';
  return 'Accepted';
}
const ACTIVITY: Record<string, string> = { running: 'Running', walking: 'Walking', cycling: 'Cycling' };
/** " · {sport} · {day date} · {time} · {place}" (fitness: activity + start or progress). */
function detailOf(r: TeamChallengeRow, bucket: CardBucket) {
  const day = bucket === 'matchday' ? 'Today' : shortDate(r.date, true);
  if (r.category === 'fitness') return ['', ACTIVITY[r.activity ?? ''] ?? 'Fitness', r.status === 'live' ? (r.progress ?? 'In progress') : `Starts ${day}`].join(' · ');
  const sport = r.category === 'open' && r.format ? r.format : sportName(r.sport);
  // Matchday: the status word already says "Today".
  return ['', sport, ...(bucket === 'matchday' ? [] : [day]), fmtTime(r.time), placeOf(r)].join(' · ');
}
/** Open and fitness rows that come from their own service (samples don't say who created them). */
const ownService = (r: TeamChallengeRow) => (r.category === 'open' || r.category === 'fitness') && r.createdByMe !== undefined;
const today0 = (r: TeamChallengeRow, today: string) => r.status === 'live' || r.date === today;

/**
 * Challenges page → My challenges: title + Results chip, then one white outlined box with Pending / Matchday /
 * Upcoming pills (counts across Team, Player, Open and Fitness), split cards (navy type block + white
 * body), at most 3 cards (no inner scroll) and a one-row "+n more" · "View all" footer. Results needing you open a sheet.
 * `focus` (from "View in My challenges"): open that status and highlight the card for 2 s.
 */
export function MyChallengesCard({ sport, focus }: { sport: string; focus?: { category: ChallengeCategory; status: CardBucket; id?: string } }) {
  const narrow = useWindowDimensions().width < 360;
  // `status` = the selected pill; `shown` = what the list shows (swapped mid-crossfade).
  const [status, setStatus] = useState<CardBucket>('pending');
  const [shown, setShown] = useState<CardBucket>('pending');
  const [hl, setHl] = useState<string | undefined>();
  const [results, setResults] = useState(false);
  const list = useTeamChallengeList(sport);
  const { user } = useSession();
  const { busy: answering, run } = useRun();
  const today = list.data?.today ?? '';

  // A new "View in My challenges" request: switch status, reload (the new card), highlight it.
  const focusKey = focus ? `${focus.status}|${focus.id ?? ''}` : '';
  const [seenFocus, setSeenFocus] = useState('');
  if (focusKey !== seenFocus) {
    setSeenFocus(focusKey);
    if (focus) {
      setStatus(focus.status);
      setShown(focus.status);
      setHl(focus.id);
      list.reload();
    }
  }
  // Back from Challenge details / history: pick up any accept, decline, remove or withdraw made there.
  const { reload } = list;
  // Player and fitness invitations have their own rules (verified, partner limits); team ones stay with the team list.
  const respond = (r: TeamChallengeRow, yes: boolean) => {
    const say = yes ? 'Challenge accepted' : 'Challenge declined';
    if (user && r.category === 'player') run(r.id, () => answerPlayerChallenge(user, r.id, yes), reload, say);
    else if (user && r.category === 'fitness' && ownService(r)) run(r.id, () => answerFitnessInvite(user, r.id, yes), reload, say);
    else list.respond(r, yes);
  };
  // Open and fitness challenges are withdrawn on their own page.
  const remove = (r: TeamChallengeRow) => (ownService(r) ? router.push({ pathname: '/challenge/[id]', params: { id: r.id } }) : list.askRemove(r));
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

  // Status filter = local state only: no navigation, no new screen. The one list crossfades in place:
  // fade out 120 ms → swap items → fade in + rise 6 px 180 ms (instant with reduced motion). Its height
  // is held during the swap so the page below doesn't jump; card exit slides only run for removals.
  const reduced = useReducedMotion();
  const [switching, setSwitching] = useState(false);
  const [holdH, setHoldH] = useState<number | undefined>();
  const listH = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const fade = useSharedValue(1);
  const lift = useSharedValue(0);
  const listAnim = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateY: lift.value }] }));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const pick = (s: CardBucket) => {
    setStatus(s);
    timers.current.forEach(clearTimeout);
    if (reduced) {
      setShown(s);
      return;
    }
    setSwitching(true);
    setHoldH(listH.current || undefined);
    fade.set(withTiming(0, { duration: 120 }));
    timers.current = [
      setTimeout(() => {
        setShown(s);
        lift.set(6);
        fade.set(withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }));
        lift.set(withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }));
        timers.current.push(
          setTimeout(() => {
            setSwitching(false);
            setHoldH(undefined);
          }, 200),
        );
      }, 120),
    ];
  };

  const all = useMemo(() => list.data?.rows ?? [], [list.data]);
  const live = useMemo(() => {
    const out: { r: TeamChallengeRow; b: CardBucket }[] = [];
    for (const r of all) {
      const b = cardBucket(r, today);
      if (b) out.push({ r, b });
    }
    return out;
  }, [all, today]);
  const counts = useMemo(() => {
    const c: Record<CardBucket, number> = { pending: 0, matchday: 0, upcoming: 0 };
    for (const it of live) c[it.b] += 1;
    return c;
  }, [live]);
  const replyDue = live.some((it) => isReceived(it.r) && canManageResult(it.r));
  const rows = useMemo(() => {
    const needsReply = (r: TeamChallengeRow) => isReceived(r) && canManageResult(r);
    // Needs your reply first, then today, then by date.
    return live
      .filter((it) => it.b === shown)
      .map((it) => it.r)
      .sort(
        (a, b) =>
          Number(needsReply(b)) - Number(needsReply(a)) || Number(today0(b, today)) - Number(today0(a, today)) || `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
      );
  }, [live, shown, today]);
  // First 3 only: after accept / decline / remove the next one moves up.
  const top = rows.slice(0, MAX_CARDS);
  const more = rows.length - MAX_CARDS;
  const total = list.data?.total ?? 0;
  // "View all {n} {status}": history filtered to that status, on the type holding most of them.
  const viewStatus = () => {
    const by = new Map<ChallengeCategory, number>();
    for (const r of rows) by.set(r.category, (by.get(r.category) ?? 0) + 1);
    const category = [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? rows[0]!.category;
    router.push({ pathname: '/challenge-history', params: { status: shown, category } });
  };

  // Results that need you (any type), oldest first.
  const due = useMemo(() => all.filter(needsAction).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)), [all]);
  const openResult = (r: TeamChallengeRow) => {
    setResults(false);
    // Let this sheet close before the Enter / Confirm sheet opens.
    setTimeout(() => list.onAction(r), 260);
  };

  return (
    <View>
      <View style={styles.titleRow}>
        <Heavy size={22} accessibilityRole="header" style={styles.flex}>
          My challenges
        </Heavy>
        {due.length > 0 && (
          <Pressable
            onPress={() => setResults(true)}
            accessibilityRole="button"
            accessibilityLabel={due.length === 1 ? '1 result needs you' : `${due.length} results need you`}
            style={styles.resChip}
          >
            <View style={styles.resCount}>
              <T size={13} w={800} color={ch.white}>
                {due.length}
              </T>
            </View>
            <T size={14} w={800} color={ch.red}>
              {due.length === 1 ? 'Result' : 'Results'}
            </T>
            <Ionicons name="chevron-forward" size={16} color={ch.red} />
          </Pressable>
        )}
      </View>

      <View style={styles.box}>
        {/* Status: Pending · Matchday · Upcoming (all types) */}
        <View style={styles.pills} accessibilityLabel="Filter by status">
          {STATUSES.map((s) => {
            const on = s.key === status;
            const t = TONES[s.key];
            const fg = on ? t.onFill : t.text;
            const dot = s.key === 'pending' && replyDue;
            return (
              <Pressable
                key={s.key}
                onPress={() => pick(s.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                {...({ 'aria-pressed': on } as object)}
                accessibilityLabel={`${s.label}, ${counts[s.key]}${dot ? ', a challenge needs your reply' : ''}`}
                style={[styles.pill, narrow && styles.pillNarrow, on ? { backgroundColor: t.fill, borderColor: t.fill } : { backgroundColor: t.tint, borderColor: t.edge }]}
              >
                {/* Small phones (~320 pt): no icon, so all three stay on one row. */}
                {!narrow && <StatusIcon kind={s.icon} color={fg} />}
                <T size={13} w={700} color={fg} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {s.label}
                </T>
                <T size={12} w={800} color={fg} maxFontSizeMultiplier={1.15} style={styles.count}>
                  {counts[s.key]}
                </T>
                {dot && <View style={styles.dot} />}
              </Pressable>
            );
          })}
        </View>

        <Animated.View
          style={[listAnim, holdH ? { minHeight: holdH } : null]}
          onLayout={(e) => {
            if (!switching) listH.current = e.nativeEvent.layout.height;
          }}
        >
          {list.data === null ? (
            <View style={[styles.list, styles.bleed]}>
              {[0, 1].map((i) => (
                <Skeleton key={i} width="100%" height={CARD_H} r={10} />
              ))}
            </View>
          ) : rows.length === 0 ? (
            <T size={13} w={500} color={ch.muted} align="center" style={styles.empty}>
              {EMPTY[shown]}
            </T>
          ) : (
            <View style={[styles.list, styles.bleed]}>
              {top.map((r) => (
                <Card
                  key={r.id}
                  r={r}
                  bucket={shown}
                  narrow={narrow}
                  highlight={hl === r.id}
                  busy={list.busy || answering !== null}
                  animateExit={!switching}
                  onRemove={remove}
                  onRespond={respond}
                />
              ))}
            </View>
          )}
        </Animated.View>

        {/* Footer, one row: "+n more {status}" left, "View all {n}" right; with 3 or fewer it opens the whole history. */}
        <Pressable
          onPress={more > 0 ? viewStatus : () => router.push('/challenge-history')}
          accessibilityRole="link"
          accessibilityLabel={more > 0 ? `View all ${rows.length} ${WORD[shown]} challenges` : `View all ${total} challenges`}
          style={({ pressed }) => [styles.footer, pressed && styles.pressed]}
        >
          <T size={13} w={600} color={ch.muted} style={styles.flex} numberOfLines={1}>
            {more > 0 ? `+${more} more ${WORD[shown]}` : ''}
          </T>
          <T size={14} w={700} color={ch.text}>
            View all {more > 0 ? rows.length : total}
          </T>
          <View style={styles.go}>
            <Ionicons name="chevron-forward" size={15} color={ch.neon} />
          </View>
        </Pressable>
      </View>
      <ResultsSheet visible={results} due={due} onClose={() => setResults(false)} onOpen={openResult} />
      {list.dialog}
    </View>
  );
}

/** Results that need you: one card per result, oldest first; Enter / Confirm opens that sheet. */
function ResultsSheet({ visible, due, onClose, onOpen }: { visible: boolean; due: TeamChallengeRow[]; onClose: () => void; onOpen: (r: TeamChallengeRow) => void }) {
  const n = due.length;
  return (
    <BottomSheet
      visible={visible && n > 0}
      onClose={onClose}
      hideClose
      swipeToClose
      scrimColor={ch.overlay}
      sheetStyle={styles.sheet}
      handleStyle={styles.handle}
      accessibilityLabel={n === 1 ? '1 result needs you' : `${n} results need you`}
    >
      <View style={styles.sheetIn}>
        <View style={styles.sheetHead}>
          <View style={[styles.resCount, styles.resCountBig]}>
            <T size={14} w={800} color={ch.white}>
              {n}
            </T>
          </View>
          <Heavy size={24} accessibilityRole="header" style={styles.flex} numberOfLines={1}>
            {n} result{n === 1 ? '' : 's'} need{n === 1 ? 's' : ''} you
          </Heavy>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
            <Ionicons name="close" size={22} color={ch.navy} />
          </Pressable>
        </View>
        <T size={13} w={500} color={ch.muted}>
          Enter or confirm scores so they count for points. No reply in 24 h = confirmed automatically.
        </T>
        {due.map((r) => {
          const confirm = r.enteredBy === 'them';
          return (
            <View key={r.id} style={styles.resCard}>
              <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} onNavy />
              <View style={styles.flex}>
                <T size={15} w={700} color={ch.text} numberOfLines={1}>
                  vs {nameIn(r)}
                </T>
                <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                  <T size={13} w={800} color={ch.red}>
                    {confirm ? 'Confirm score' : 'Enter score'}
                  </T>
                  {` · ${sportName(r.sport)} · ${shortDate(r.date, true)}`}
                </T>
              </View>
              <Pressable
                onPress={() => onOpen(r)}
                accessibilityRole="button"
                accessibilityLabel={`${confirm ? 'Confirm the result' : 'Enter the score'} for the match against ${r.opponent.name}`}
                style={styles.resBtn}
              >
                <T size={14} w={800} color={ch.neon}>
                  {confirm ? 'Confirm' : 'Enter'}
                </T>
              </Pressable>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

function Card({
  r,
  bucket,
  narrow,
  highlight,
  busy,
  animateExit,
  onRemove,
  onRespond,
}: {
  r: TeamChallengeRow;
  bucket: CardBucket;
  narrow: boolean;
  highlight: boolean;
  busy: boolean;
  /** Off while the status filter swaps the list, so old cards don't slide out over the new ones. */
  animateExit: boolean;
  onRemove: (r: TeamChallengeRow) => void;
  onRespond: (r: TeamChallengeRow, yes: boolean) => void;
}) {
  const answer = isReceived(r) && canManageResult(r);
  const removable = canRemove(r);
  const type = TYPE_LABEL[r.category];
  const word = wordOf(r, bucket);
  const from = r.opponent.name;
  return (
    <Animated.View
      exiting={animateExit ? FadeOutRight.duration(240) : undefined}
      layout={animateExit ? LinearTransition.duration(220) : undefined}
      style={[styles.card, highlight && styles.cardHl]}
    >
      {/* a) Navy type block */}
      <View style={styles.type} role="img" accessibilityLabel={`${type} challenge`}>
        {/* Same badge as "Start a challenge" */}
        <TypeBadge type={r.category} ring={30} icon={15} stroke={2.2} />
        <Heavy size={10} color={ch.white}>
          {type}
        </Heavy>
      </View>
      {/* b) White body */}
      <View style={styles.body}>
        <Pressable
          onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: r.id } })}
          accessibilityRole="link"
          accessibilityLabel={`Open details: ${titleOf(r)}`}
          style={({ pressed }) => [styles.main, removable && styles.roomForX, pressed && styles.pressed]}
        >
          {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} size={34} onNavy />}
          <View style={styles.flex}>
            <T size={15} w={700} color={ch.text} numberOfLines={1}>
              {titleOf(r)}
            </T>
            {/* Pending: direction by arrow only (↙ received / ↗ sent by you). */}
            {bucket === 'pending' ? (
              <DirLine short received={isReceived(r)} rest={detailOf(r, bucket)} />
            ) : (
              <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                <T size={13} w={800} color={WORD_COLOR[word]}>
                  {word}
                </T>
                {detailOf(r, bucket)}
              </T>
            )}
          </View>
        </Pressable>
        {/* c) Actions */}
        {answer && (
          <View style={styles.answer}>
            <Pressable
              onPress={() => onRespond(r, false)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Decline challenge from ${from}`}
              style={[styles.tap, busy && styles.busy]}
            >
              <View style={[styles.round, { backgroundColor: ch.grey }]}>
                <Glyph kind="x" color={ch.navy} />
              </View>
            </Pressable>
            <Pressable
              onPress={() => onRespond(r, true)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Accept challenge from ${from}`}
              style={[styles.tap, busy && styles.busy]}
            >
              <View style={[styles.round, { backgroundColor: ch.navy }]}>
                <Glyph kind="check" color={ch.neon} />
              </View>
            </Pressable>
          </View>
        )}
        {removable && (
          <Pressable onPress={() => onRemove(r)} accessibilityRole="button" accessibilityLabel={`Remove challenge with ${from}`} style={styles.x}>
            <XMark color={ch.red} />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  busy: { opacity: 0.5 },
  box: { backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, borderRadius: 24, boxShadow: ch.cardShadow, paddingTop: 13, paddingHorizontal: 11 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  resChip: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6 },
  resCount: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: ch.red, alignItems: 'center', justifyContent: 'center' },
  resCountBig: { minWidth: 28, height: 28, borderRadius: 14 },
  pills: { flexDirection: 'row', gap: 6 },
  // The three fill the box's width.
  pill: { flexGrow: 1, flexShrink: 1, height: 32, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  pillNarrow: { paddingHorizontal: 5, gap: 4 },
  count: { opacity: 0.85 },
  // 9 px red dot + 2 px white ring.
  dot: { position: 'absolute', top: -3, right: -3, width: 13, height: 13, borderRadius: 6.5, backgroundColor: ch.red, borderWidth: 2, borderColor: ch.white },
  // 3 px inset (cancelled by the negative margin) so the highlight ring isn't clipped by the scroll view.
  list: { gap: GAP, padding: 3 },
  bleed: { marginHorizontal: -3, marginTop: 9 },
  empty: { paddingVertical: 16 },
  card: { flexDirection: 'row', alignItems: 'stretch', gap: 5, height: CARD_H, borderRadius: 10, boxShadow: ch.rowShadow },
  cardHl: { boxShadow: `${ch.rowShadow}, 0 0 0 3px ${ch.neon}` },
  type: { width: 44, backgroundColor: ch.navy, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, alignItems: 'center', paddingTop: 10, gap: 4 },
  body: {
    flex: 1,
    minWidth: 0,
    backgroundColor: ch.white,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: ch.border,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    paddingVertical: 9,
    paddingLeft: 8,
    paddingRight: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  roomForX: { marginRight: 24 },
  answer: { flexDirection: 'row' },
  // 32 px circles in larger touch areas that meet each other.
  tap: { width: 38, height: 48, alignItems: 'center', justifyContent: 'center' },
  round: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  x: { position: 'absolute', top: 0, right: 0, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, marginTop: 9, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: ch.rowDivider },
  go: { width: 28, height: 28, borderRadius: 14, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  // Results sheet
  sheet: { paddingTop: 10, paddingHorizontal: 18, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 44, height: 5, backgroundColor: ch.dash, marginBottom: 10 },
  sheetIn: { gap: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  resCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ch.white,
    borderWidth: 1,
    borderColor: ch.border,
    borderRadius: 14,
    padding: 12,
    boxShadow: ch.rowShadow,
  },
  resBtn: { height: 36, borderRadius: 18, paddingHorizontal: 16, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
});
