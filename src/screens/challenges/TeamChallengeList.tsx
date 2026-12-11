import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeOutRight, LinearTransition, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { T } from '@/screens/onboarding/kit';
import {
  acceptTeamChallenge,
  allMyTeamChallenges,
  canManageResult,
  canRemove,
  confirmResult,
  declineTeamChallenge,
  disputeResult,
  enterResult,
  groundById,
  myTeamFor,
  removeTeamChallenge,
  type MyTeamInfo,
  type TeamChallengeRow,
  type TeamStatus,
} from '@/services/teamChallenges';
import { useToast } from '@/state/toast';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { ResultSheet, type ResultMode } from './ResultSheets';

/** One challenge card (40 px crest + 2 × 12 px padding + borders, rounded up). */
export const ROW_H = 68;
const CARD_GAP = 8;
/** The boxed list grows with its cards up to 3 tall (≈ 222 px); more scroll inside it. */
export const LIST_H = ROW_H * 3 + CARD_GAP * 2;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
/** "Sat 12 Dec" (withDay) or "12 Dec". */
export const shortDate = (iso: string, withDay = false) => {
  const d = parse(iso);
  return `${withDay ? `${DOW[d.getDay()]} ` : ''}${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const dayOf = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

type Tone = { bg: string; fg: string };
const PENDING: Tone = { bg: ch.waitingBg, fg: ch.waitingFg };
const GREEN: Tone = { bg: ch.wonBg, fg: ch.wonFg };
const GREY: Tone = { bg: ch.drawBg, fg: ch.drawFg };
export const STATUS: Record<TeamStatus, Tone & { label: string }> = {
  pending: { label: 'Pending', ...PENDING },
  accepted: { label: 'Accepted', ...GREEN },
  match_day: { label: 'Match day', bg: ch.lime, fg: ch.navy },
  live: { label: 'Live', bg: ch.blueTint, fg: ch.blueText },
  result_pending: { label: 'Result due', ...GREY },
  awaiting_confirm: { label: 'Awaiting confirm', ...PENDING },
  disputed: { label: 'Under review', ...GREY },
  completed: { label: 'Completed', ...GREEN },
  withdrawn: { label: 'Withdrawn', ...GREY },
  removed: { label: 'Removed', ...GREY },
  declined: { label: 'Declined', ...GREY },
  cancelled: { label: 'Cancelled', ...GREY },
  expired: { label: 'Expired', ...GREY },
  forfeit: { label: 'Forfeit', ...GREY },
};
/** "142–150" from the player's side. */
export const scoreText = (r: Pick<TeamChallengeRow, 'score'>) => (r.score ? `${r.score.us}–${r.score.them}` : '');
/** The pill for a row: completed shows "Won 164–151" (green) / "Lost …" / "Draw …" (grey). */
export function pillOf(r: TeamChallengeRow): Tone & { label: string } {
  if (r.status === 'completed' && r.outcome) {
    const word = r.outcome === 'won' ? 'Won' : r.outcome === 'lost' ? 'Lost' : 'Draw';
    return { label: `${word} ${scoreText(r)}`, ...(r.outcome === 'won' ? GREEN : GREY) };
  }
  return STATUS[r.status];
}

export function StatusPill({ s, label, tone }: { s: TeamStatus; label?: string; tone?: Tone }) {
  const st = tone ?? STATUS[s];
  return (
    <View style={[styles.pill, { backgroundColor: st.bg }]}>
      <T size={12} w={800} color={st.fg} maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {label ?? STATUS[s].label}
      </T>
    </View>
  );
}

/** Team crest: the team's colour with white initials (navy + lime when it has none). */
export function TeamCrest({ id, name, initials, size = 40, onNavy }: { id: string; name: string; initials: string; size?: number; onNavy?: boolean }) {
  const bg = ch.crest[id];
  return (
    <View
      style={[styles.crest, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? (onNavy ? ch.crestOnNavy : ch.navy) }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name} (team)`}
    >
      <T size={size * (initials.length > 2 ? 0.28 : 0.32)} w={800} color={bg ? ch.white : ch.lime} maxFontSizeMultiplier={1}>
        {initials}
      </T>
    </View>
  );
}

/** A 3 px-stroke ✕ drawn with two bars (icon fonts can't set the stroke). */
export function XMark({ size = 14, color }: { size?: number; color: string }) {
  const bar = { position: 'absolute' as const, width: size, height: 3, borderRadius: 1.5, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

/** The place: a ground for matches, free text for fitness / open ("With Anjali N."). */
export const placeOf = (r: Pick<TeamChallengeRow, 'place' | 'groundId'>) => r.place ?? groundById(r.groundId).name;
const details = (r: TeamChallengeRow) => `${sportName(r.sport)} · ${shortDate(r.date, true)} · ${fmtTime(r.time)} · ${placeOf(r)}`;
const DAY = 86400000;
/** Whole days from `today` (yyyy-mm-dd) to the match date. */
const daysUntil = (date: string, today: string) => Math.round((parse(date).getTime() - parse(today).getTime()) / DAY);
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
/** The card's second line, per status (owner spec, Dec 2026). */
export function detailOf(r: TeamChallengeRow, today: string, removedJustNow = false): string {
  const ground = placeOf(r);
  const sc = scoreText(r);
  switch (r.status) {
    case 'pending':
      return `${r.direction === 'received' ? 'Received · ' : ''}${details(r)}`;
    case 'accepted': {
      const n = daysUntil(r.date, today);
      return `${details(r)} · in ${n} ${n === 1 ? 'day' : 'days'}`;
    }
    case 'match_day':
      return `Today · ${fmtTime(r.time)} · ${ground}`;
    case 'live':
      return `Live${r.progress ? ` · ${r.progress}` : ''}`;
    case 'result_pending':
      return r.enteredBy === 'them' ? `Played ${shortDate(r.date)} · They entered ${sc}` : `Played ${shortDate(r.date)} · ${ground}`;
    case 'awaiting_confirm':
      return `You entered ${sc} · waiting for their captain`;
    case 'disputed':
      return `You disputed ${sc} · admin will review`;
    case 'completed':
      return `${shortDate(r.date)} · ${ground} · ${signed(r.points ?? 0)} pts · Verified`;
    case 'withdrawn': {
      const when = removedJustNow ? 'just now' : r.withdrawnAt ? dayOf(r.withdrawnAt) : '';
      return r.withdrawnBy === 'you' ? `You withdrew · ${when}` : `Withdrawn by ${r.opponent.short} · ${when}`;
    }
    case 'removed':
      return `Removed by you · ${removedJustNow ? 'just now' : r.withdrawnAt ? dayOf(r.withdrawnAt) : ''}`;
    case 'declined':
      return `Declined by ${r.direction === 'received' ? 'you' : r.opponent.short}${r.closedAt ? ` · ${dayOf(r.closedAt)}` : ''}`;
    case 'cancelled':
      return `Cancelled by both teams${r.closedAt ? ` · ${dayOf(r.closedAt)}` : ''}`;
    case 'expired':
      return `No reply in time · ${shortDate(r.date, true)}`;
    case 'forfeit':
      return `${r.forfeitBy === 'us' ? 'You' : r.opponent.short} didn't turn up · ${shortDate(r.date)}`;
  }
}
const ymdOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "Remove this challenge?" — centred dialog; overlay tap and back = No. */
function RemoveDialog({ row, busy, onNo, onYes }: { row: TeamChallengeRow | null; busy: boolean; onNo: () => void; onYes: () => void }) {
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  // Move focus into the dialog (web: the card; native: screen-reader focus).
  useEffect(() => {
    if (!row) return;
    const id = setTimeout(() => {
      const el = cardRef.current as unknown as { focus?: () => void } | null;
      if (Platform.OS === 'web') el?.focus?.();
      else {
        const h = findNodeHandle(cardRef.current);
        if (h) AccessibilityInfo.setAccessibilityFocus(h);
      }
    }, 50);
    return () => clearTimeout(id);
  }, [row]);
  return (
    <Modal visible={!!row} transparent animationType="fade" onRequestClose={onNo} statusBarTranslucent>
      <View style={styles.dlgRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onNo} accessibilityLabel="Close" accessible={false} />
        {row && (
          <View ref={cardRef} role="dialog" aria-modal aria-label="Remove this challenge?" tabIndex={-1} accessibilityViewIsModal style={styles.dlgCard}>
            <View style={styles.bin}>
              <Ionicons name="trash-outline" size={28} color={ch.red} />
            </View>
            <Heavy size={24} accessibilityRole="header" style={styles.dlgTitle}>
              Remove this challenge?
            </Heavy>
            <T size={15} w={500} color={ch.muted} align="center">
              Do you want to remove your challenge with{' '}
              <T size={15} w={800} color={ch.text}>
                {row.opponent.name}
              </T>
              ?
            </T>
            <T size={13} w={500} color={ch.muted} align="center" style={styles.dlgLine}>
              {details(row)}
            </T>
            <T size={13} w={500} color={ch.muted} align="center">
              They&apos;ll be told it&apos;s withdrawn.
            </T>
            <View style={styles.dlgBtns}>
              <Pressable onPress={onNo} accessibilityRole="button" style={[styles.dlgBtn, { backgroundColor: ch.grey }]}>
                <T size={16} w={800} color={ch.text}>
                  No
                </T>
              </Pressable>
              <Pressable
                onPress={onYes}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{ busy }}
                style={[styles.dlgBtn, { backgroundColor: ch.red }, busy && styles.busy]}
              >
                <T size={16} w={800} color={ch.white}>
                  Yes, remove
                </T>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const BAR = { bar: true } as const;
const HISTORY_LINK = { label: 'View in history', onPress: () => router.push('/challenge-history') };

/**
 * The player's team challenges + ✕ remove (confirm dialog) + Enter / Confirm result sheets.
 * Shared by the Team challenge page and Profile → My challenges. Render `dialog` once on the screen.
 * `onConfirmed`: a result was confirmed (the page switches to Completed).
 */
export function useTeamChallengeList(sport: string, limit?: number, opts?: { onConfirmed?: (row: TeamChallengeRow) => void }) {
  const toast = useToast();
  const [team, setTeam] = useState<MyTeamInfo | undefined>();
  const [data, setData] = useState<{ rows: TeamChallengeRow[]; total: number; today: string } | null>(null);
  /** Removed on this visit: their row says "just now". */
  const [justNow, setJustNow] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<TeamChallengeRow | null>(null);
  const [sheet, setSheet] = useState<{ mode: ResultMode; row: TeamChallengeRow } | null>(null);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    let alive = true;
    myTeamFor(sport).then(async (t) => {
      if (!alive) return;
      setTeam(t);
      // My challenges = every team the player is in (a challenge sent from another sport's tab stays listed).
      const all = await allMyTeamChallenges();
      const d = { rows: limit ? all.slice(0, limit) : all, total: all.length, today: ymdOf(new Date()) };
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
  }, [sport, limit, n]);

  const reload = useCallback(() => setN((x) => x + 1), []);
  const swap = (row: TeamChallengeRow) => setData((d) => (d ? { ...d, rows: d.rows.map((r) => (r.id === row.id ? row : r)) } : d));
  const confirm = async () => {
    if (!asking) return;
    setBusy(true);
    const res = await removeTeamChallenge(asking.id, team);
    setBusy(false);
    setAsking(null);
    if (!res) return;
    swap(res.row);
    if (res.ok) {
      setJustNow((u) => new Set(u).add(res.row.id));
      toast.show('Challenge removed', HISTORY_LINK, BAR);
    } else toast.show(res.reason === 'accepted' ? 'This challenge was already accepted' : 'This challenge is no longer pending', undefined, BAR);
  };
  const onAction = useCallback((row: TeamChallengeRow) => setSheet({ mode: row.enteredBy === 'them' ? 'confirm' : 'enter', row }), []);
  const done = (res: Awaited<ReturnType<typeof enterResult>>, ok: (row: TeamChallengeRow) => void) => {
    setBusy(false);
    setSheet(null);
    if (res.row) swap(res.row);
    if (res.ok) ok(res.row);
    else toast.show(res.reason === 'not-allowed' ? 'Only a captain or admin can do this' : 'This result has already changed', undefined, BAR);
  };
  const sheets = (
    <ResultSheet
      mode={sheet?.mode ?? 'enter'}
      row={sheet?.row ?? null}
      team={team}
      busy={busy}
      onClose={() => setSheet(null)}
      onSend={async (score) => {
        if (!sheet) return;
        setBusy(true);
        done(await enterResult(sheet.row.id, score), () => toast.show('Result sent · waiting for them', undefined, BAR));
      }}
      onConfirm={async () => {
        if (!sheet) return;
        setBusy(true);
        done(await confirmResult(sheet.row.id), (row) => {
          toast.show('Result confirmed · saved in History', HISTORY_LINK, BAR);
          opts?.onConfirmed?.(row);
        });
      }}
      onDispute={async (reason) => {
        if (!sheet) return;
        setBusy(true);
        done(await disputeResult(sheet.row.id, reason), () => toast.show('Disputed · admin will review', undefined, BAR));
      }}
    />
  );
  /** Accept → Upcoming · Decline → history (captain / admin; the service checks). */
  const respond = async (row: TeamChallengeRow, yes: boolean) => {
    setBusy(true);
    const res = await (yes ? acceptTeamChallenge : declineTeamChallenge)(row.id);
    setBusy(false);
    if (res.row) swap(res.row);
    if (!res.ok) toast.show(res.reason === 'not-allowed' ? 'Only a captain or admin can do this' : 'This challenge has already changed', undefined, BAR);
    else if (yes) toast.show(`Accepted · moved to ${res.row.status === 'accepted' && res.row.date > ymdOf(new Date()) ? 'Upcoming' : 'Matchday'}`, undefined, BAR);
    else toast.show('Challenge declined', HISTORY_LINK, BAR);
  };
  const prepend = useCallback(
    (row: TeamChallengeRow) => setData((d) => (d ? { ...d, rows: [row, ...d.rows.filter((r) => r.id !== row.id)].slice(0, limit ?? Infinity), total: d.total + 1 } : d)),
    [limit],
  );
  const dialog = (
    <>
      <RemoveDialog row={asking} busy={busy} onNo={() => setAsking(null)} onYes={confirm} />
      {sheets}
    </>
  );
  return { team, data, justNow, busy, askRemove: setAsking, onAction, respond, dialog, prepend, reload };
}

function Row({
  r,
  today,
  highlight,
  removable,
  justNow,
  onRemove,
  onAction,
  narrow,
}: {
  r: TeamChallengeRow;
  today: string;
  highlight: boolean;
  removable: boolean;
  justNow: boolean;
  onRemove: (r: TeamChallengeRow) => void;
  onAction?: (r: TeamChallengeRow) => void;
  narrow: boolean;
}) {
  const pill = pillOf(r);
  // A result to enter (navy) or the other captain's result to confirm (lime): captain / admin only.
  const action = r.status === 'result_pending' && onAction && canManageResult(r) ? (r.enteredBy === 'them' ? 'confirm' : 'enter') : null;
  return (
    <Animated.View
      exiting={FadeOutRight.duration(240)}
      layout={LinearTransition.duration(220)}
      style={[styles.row, highlight && r.status === 'pending' && styles.highlight, r.status === 'match_day' && styles.matchDay]}
    >
      {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} />}
      <View style={styles.flex}>
        <T size={15} w={700} color={ch.text} numberOfLines={1}>
          vs {r.opponent.name}
        </T>
        <T size={13} w={500} color={ch.muted} numberOfLines={narrow ? 3 : 2}>
          {detailOf(r, today, justNow)}
        </T>
      </View>
      {action ? (
        <Pressable
          onPress={() => onAction?.(r)}
          accessibilityRole="button"
          accessibilityLabel={`${action === 'enter' ? 'Enter result' : 'Confirm result'} for the match against ${r.opponent.name}`}
          style={[styles.act, action === 'enter' ? styles.actEnter : styles.actConfirm]}
        >
          <T size={13} w={800} color={action === 'enter' ? ch.white : ch.navy} numberOfLines={1}>
            {action === 'enter' ? 'Enter result' : 'Confirm result'}
          </T>
        </Pressable>
      ) : (
        <View style={removable && styles.pillRoom}>
          <StatusPill s={r.status} label={pill.label} tone={pill} />
        </View>
      )}
      {removable && (
        <Pressable onPress={() => onRemove(r)} accessibilityRole="button" accessibilityLabel={`Remove challenge with ${r.opponent.name}`} style={styles.x}>
          <XMark color={ch.fadedRed} />
        </Pressable>
      )}
    </Animated.View>
  );
}

/** Segmented status filters ("Pending 3"): one active, aria-pressed; filled in the status colour when active. */
export type FilterKey = 'pending' | 'upcoming' | 'results' | 'completed' | 'withdrawn' | 'cancelled' | 'expired' | 'forfeit' | 'all';
/** Selected filter: tinted fill + darker border/text in the status colour (owner spec). */
const FILTER_TONE: Record<FilterKey, Tone & { border?: string }> = {
  pending: PENDING,
  upcoming: GREEN,
  results: { bg: ch.lostBg, fg: ch.lostFg },
  completed: GREY,
  withdrawn: GREY,
  cancelled: GREY,
  expired: GREY,
  forfeit: GREY,
  all: { bg: ch.navy, fg: ch.white, border: ch.navy },
};
export function StatusFilters<K extends FilterKey>({
  items,
  value,
  onChange,
}: {
  items: { key: K; label: string; count?: number; dot?: boolean }[];
  value: K;
  onChange: (k: K) => void;
}) {
  // Small phones (~320 pt): a little less padding so the three team filters fit on one row.
  const tight = useWindowDimensions().width < 360;
  // Keep the selected filter in view (e.g. switched to Completed after confirming a result).
  const ref = useRef<ScrollViewInstance>(null);
  const xs = useRef<Partial<Record<FilterKey, number>>>({});
  useEffect(() => {
    const x = xs.current[value];
    if (x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - 16), animated: true });
  }, [value]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} accessibilityLabel="Filter by status">
      {items.map((it) => {
        const on = it.key === value;
        const tone = FILTER_TONE[it.key];
        return (
          <Pressable
            key={it.key}
            onLayout={(e) => (xs.current[it.key] = e.nativeEvent.layout.x)}
            onPress={() => onChange(it.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            {...({ 'aria-pressed': on } as object)}
            accessibilityLabel={`${it.label}${it.count !== undefined ? `, ${it.count}` : ''}${it.dot ? ', needs your action' : ''}`}
            style={[styles.filter, tight && styles.filterTight, on ? { backgroundColor: tone.bg, borderColor: tone.border ?? tone.fg } : null]}
          >
            <T size={13} w={700} color={on ? tone.fg : ch.muted} numberOfLines={1}>
              {it.label}
              {it.count !== undefined ? ` ${it.count}` : ''}
            </T>
            {it.dot && <View style={styles.dot} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Team challenge rows in a white card. `boxed`: the card is exactly 3 rows tall and
 * scrolls inside with a thin grey scrollbar; otherwise it grows with its rows.
 */
export function TeamChallengeList({
  rows,
  boxed,
  highlightId,
  team,
  justNow,
  onRemove,
  onAction,
  today,
  scrollTopKey,
}: {
  rows: TeamChallengeRow[];
  /** yyyy-mm-dd, from the hook's data (for "in n days"). */
  today: string;
  onAction?: (r: TeamChallengeRow) => void;
  boxed?: boolean;
  highlightId?: string;
  team?: MyTeamInfo;
  justNow: Set<string>;
  onRemove: (r: TeamChallengeRow) => void;
  /** Change it to scroll the boxed list back to the top (e.g. after sending). */
  scrollTopKey?: string;
}) {
  // Small phones (~320 pt): drop the crest so the opponent's name stays readable.
  const narrow = useWindowDimensions().width < 360;
  const sy = useSharedValue(0);
  const ref = useAnimatedRef<Animated.ScrollView>();
  const [contentH, setContentH] = useState(0);
  const scrolls = contentH > LIST_H + 1;
  const viewH = Math.min(contentH || LIST_H, LIST_H);
  const track = viewH - 8;
  const thumb = Math.max(28, track * Math.min(1, LIST_H / Math.max(1, contentH)));
  const max = Math.max(1, contentH - LIST_H);
  const onScroll = useAnimatedScrollHandler((e) => {
    sy.value = e.contentOffset.y;
  });
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (Math.min(max, Math.max(0, sy.value)) / max) * (track - thumb) }] }));
  useEffect(() => {
    if (scrollTopKey) ref.current?.scrollTo({ y: 0, animated: true });
  }, [scrollTopKey, ref]);

  const body = rows.map((r) => (
    <Row
      key={r.id}
      r={r}
      today={today}
      highlight={r.id === highlightId}
      removable={canRemove(r)}
      justNow={justNow.has(r.id)}
      onRemove={onRemove}
      onAction={onAction}
      narrow={narrow}
    />
  ));
  if (!boxed) return <View style={styles.cards}>{body}</View>;
  // Height fits the cards (1 card = 1 card tall), capped at 3; the rest scroll with a thin grey bar.
  return (
    <View style={{ maxHeight: LIST_H }}>
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: LIST_H }}
        contentContainerStyle={[styles.cards, scrolls && styles.barRoom]}
        onContentSizeChange={(_, h) => setContentH(h)}
      >
        {body}
      </Animated.ScrollView>
      {scrolls && (
        <View style={[styles.track, { height: track }]} pointerEvents="none">
          <Animated.View style={[styles.thumb, { height: thumb }, thumbStyle]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  cards: { gap: CARD_GAP },
  barRoom: { paddingRight: 12 },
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
    position: 'relative',
  },
  pillRoom: { marginRight: 24 },
  filters: { gap: 8, paddingTop: 4, paddingRight: 4, paddingBottom: 12 },
  filterTight: { paddingHorizontal: 10 },
  filter: { height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  highlight: { backgroundColor: ch.newRow },
  matchDay: { backgroundColor: ch.matchDay },
  act: { height: 34, borderRadius: 17, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  actEnter: { backgroundColor: ch.navy },
  actConfirm: { backgroundColor: ch.lime },
  // 10 px red dot with a 2 px page-colour ring: a Results card needs the player's action.
  dot: { position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: ch.red, borderWidth: 2, borderColor: ch.page },
  crest: { alignItems: 'center', justifyContent: 'center' },
  // Icon only, in the card's top-right corner, with an invisible 32 × 32 tap area.
  x: { position: 'absolute', top: 2, right: 2, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dlgRoot: { flex: 1, backgroundColor: ch.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dlgCard: { width: '100%', maxWidth: 360, backgroundColor: ch.white, borderRadius: 24, padding: 22, alignItems: 'center' },
  bin: { width: 60, height: 60, borderRadius: 30, backgroundColor: ch.redTint, alignItems: 'center', justifyContent: 'center' },
  dlgTitle: { marginTop: 14, marginBottom: 8, textAlign: 'center' },
  dlgLine: { marginTop: 10, marginBottom: 2 },
  dlgBtns: { flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  dlgBtn: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.6 },
  pill: { borderRadius: 14, paddingHorizontal: 10, minHeight: 26, justifyContent: 'center' },
  track: { position: 'absolute', right: 0, top: 4, width: 6, borderRadius: 3 },
  thumb: { width: 6, borderRadius: 3, backgroundColor: ch.scrollbar },
});
