import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeOutRight, LinearTransition, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { T } from '@/screens/onboarding/kit';
import { allMyTeamChallenges, canRemove, groundById, myTeamFor, removeTeamChallenge, type MyTeamInfo, type TeamChallengeRow, type TeamStatus } from '@/services/teamChallenges';
import { useToast } from '@/state/toast';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';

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

export const STATUS: Record<TeamStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Pending', bg: ch.waitingBg, fg: ch.waitingFg },
  accepted: { label: 'Accepted', bg: ch.wonBg, fg: ch.wonFg },
  withdrawn: { label: 'Withdrawn', bg: ch.drawBg, fg: ch.drawFg },
};

export function StatusPill({ s, label }: { s: TeamStatus; label?: string }) {
  const st = STATUS[s];
  return (
    <View style={[styles.pill, { backgroundColor: st.bg }]}>
      <T size={12} w={800} color={st.fg} maxFontSizeMultiplier={1.2}>
        {label ?? st.label}
      </T>
    </View>
  );
}

/** The three statuses, shown as a key above the list ("Pending · tap ✕ to remove" for a captain / admin). */
export function StatusKey({ canRemove: removable }: { canRemove?: boolean }) {
  return (
    <View
      style={styles.key}
      accessibilityLabel={`Status key: Pending, waiting for the opponent${removable ? ', tap the cross to remove' : ''}; Accepted; Withdrawn, by you or the other team`}
    >
      {(Object.keys(STATUS) as TeamStatus[]).map((s) => (
        <StatusPill key={s} s={s} label={s === 'pending' && removable ? 'Pending · tap ✕ to remove' : undefined} />
      ))}
    </View>
  );
}

/** Team crest: the team's colour with white initials (navy + lime when it has none). */
export function TeamCrest({ id, name, initials, size = 40 }: { id: string; name: string; initials: string; size?: number }) {
  const bg = ch.crest[id];
  return (
    <View
      style={[styles.crest, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? ch.navy }]}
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
function XMark({ size = 14, color }: { size?: number; color: string }) {
  const bar = { position: 'absolute' as const, width: size, height: 3, borderRadius: 1.5, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

const details = (r: TeamChallengeRow) => `${sportName(r.sport)} · ${shortDate(r.date, true)} · ${fmtTime(r.time)} · ${groundById(r.groundId).name}`;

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
              Do you want to remove your challenge to{' '}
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

/**
 * The player's team challenges + ✕ remove (confirm dialog). Shared by the Team challenge
 * page (10 latest) and Profile → My challenges (all). Render `dialog` once on the screen.
 */
export function useTeamChallengeList(sport: string, limit?: number) {
  const toast = useToast();
  const [team, setTeam] = useState<MyTeamInfo | undefined>();
  const [data, setData] = useState<{ rows: TeamChallengeRow[]; total: number } | null>(null);
  /** Removed on this visit: their row says "just now". */
  const [justNow, setJustNow] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<TeamChallengeRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    let alive = true;
    myTeamFor(sport).then(async (t) => {
      if (!alive) return;
      setTeam(t);
      // My challenges = every team the player is in (a challenge sent from another sport's tab stays listed).
      const all = await allMyTeamChallenges();
      const d = { rows: limit ? all.slice(0, limit) : all, total: all.length };
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
  }, [sport, limit, n]);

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
      toast.show('✓ Challenge removed', { label: 'View in history', onPress: () => router.push('/challenge-history') }, { bottom: true, ms: 3000 });
    } else toast.show(res.reason === 'accepted' ? 'This challenge was already accepted' : 'This challenge was already withdrawn');
  };
  const prepend = useCallback(
    (row: TeamChallengeRow) => setData((d) => (d ? { rows: [row, ...d.rows.filter((r) => r.id !== row.id)].slice(0, limit ?? Infinity), total: d.total + 1 } : d)),
    [limit],
  );
  const dialog = <RemoveDialog row={asking} busy={busy} onNo={() => setAsking(null)} onYes={confirm} />;
  return { team, data, justNow, askRemove: setAsking, dialog, prepend, reload: () => setN((x) => x + 1) };
}

function Row({
  r,
  highlight,
  removable,
  justNow,
  onRemove,
  narrow,
}: {
  r: TeamChallengeRow;
  highlight: boolean;
  removable: boolean;
  justNow: boolean;
  onRemove: (r: TeamChallengeRow) => void;
  narrow: boolean;
}) {
  const when = justNow ? 'just now' : r.withdrawnAt ? dayOf(r.withdrawnAt) : '';
  const detail = r.status === 'withdrawn' ? (r.withdrawnBy === 'you' ? `Removed by you · ${when}` : `Withdrawn by ${r.opponent.short} · ${when}`) : details(r);
  return (
    <Animated.View exiting={FadeOutRight.duration(240)} layout={LinearTransition.duration(220)} style={[styles.row, highlight && r.status === 'pending' && styles.highlight]}>
      {!narrow && <TeamCrest id={r.opponent.id} name={r.opponent.name} initials={r.opponent.initials} />}
      <View style={styles.flex}>
        <T size={15} w={700} color={ch.text} numberOfLines={1}>
          vs {r.opponent.name}
        </T>
        <T size={13} w={500} color={ch.muted} numberOfLines={1}>
          {r.direction === 'received' && r.status !== 'withdrawn' ? 'Received · ' : ''}
          {detail}
        </T>
      </View>
      <View style={removable && styles.pillRoom}>
        <StatusPill s={r.status} />
      </View>
      {removable && (
        <Pressable onPress={() => onRemove(r)} accessibilityRole="button" accessibilityLabel={`Remove challenge to ${r.opponent.name}`} style={styles.x}>
          <XMark color={ch.fadedRed} />
        </Pressable>
      )}
    </Animated.View>
  );
}

/** Segmented status filters ("Pending 3"): one active, aria-pressed; filled in the status colour when active. */
export type FilterKey = TeamStatus | 'removed' | 'all';
const FILTER_TONE: Record<FilterKey, { bg: string; fg: string }> = {
  pending: { bg: ch.waitingBg, fg: ch.waitingFg },
  accepted: { bg: ch.wonBg, fg: ch.wonFg },
  withdrawn: { bg: ch.drawBg, fg: ch.drawFg },
  removed: { bg: ch.drawBg, fg: ch.drawFg },
  all: { bg: ch.navy, fg: ch.white },
};
export function StatusFilters<K extends FilterKey>({ items, value, onChange }: { items: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void }) {
  // Small phones (~320 pt): a little less padding so the three team filters fit on one row.
  const tight = useWindowDimensions().width < 360;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} accessibilityLabel="Filter by status">
      {items.map((it) => {
        const on = it.key === value;
        const tone = FILTER_TONE[it.key];
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            {...({ 'aria-pressed': on } as object)}
            accessibilityLabel={`${it.label}${it.count !== undefined ? `, ${it.count}` : ''}`}
            style={[styles.filter, tight && styles.filterTight, on ? { backgroundColor: tone.bg, borderColor: it.key === 'all' ? ch.navy : tone.fg } : null]}
          >
            <T size={13} w={700} color={on ? tone.fg : ch.muted} numberOfLines={1}>
              {it.label}
              {it.count !== undefined ? ` ${it.count}` : ''}
            </T>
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
  scrollTopKey,
}: {
  rows: TeamChallengeRow[];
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

  const body = rows.map((r) => <Row key={r.id} r={r} highlight={r.id === highlightId} removable={canRemove(r)} justNow={justNow.has(r.id)} onRemove={onRemove} narrow={narrow} />);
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
  filters: { gap: 8, paddingBottom: 12 },
  filterTight: { paddingHorizontal: 10 },
  filter: { height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  highlight: { backgroundColor: ch.newRow },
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
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  track: { position: 'absolute', right: 0, top: 4, width: 6, borderRadius: 3 },
  thumb: { width: 6, borderRadius: 3, backgroundColor: ch.scrollbar },
});
