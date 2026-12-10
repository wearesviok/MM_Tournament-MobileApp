import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import { T } from '@/screens/onboarding/kit';
import { GROUNDS } from '@/services/challenges';
import {
  DEFAULT_FILTERS,
  groundById,
  lastGroundFor,
  myTeamChallenges,
  myTeamFor,
  RANKED_SPORTS,
  sendTeamChallenge,
  topTeams,
  undoTeamChallenge,
  type MyTeamInfo,
  type RankedTeamRow,
  type RankFilters,
  type TeamChallengeRow,
  type TeamStatus,
} from '@/services/teamChallenges';
import { useJoin } from '@/state/join';
import { ch, fontFamily } from '@/theme';
import { ChangeBtn, Chip, Heavy, Label, OppBadge } from './ChallengeSheet';
import { fmtTime, suggestSlots } from './logic';
import { sportName } from './parts';

const PAD = 18;
const ROW_H = 68;
const LIST_H = ROW_H * 3;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
const shortDate = (iso: string, withDay = false) => {
  const d = parse(iso);
  return `${withDay ? `${DOW[d.getDay()]} ` : ''}${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const n = (x: number) => x.toLocaleString('en-IN');

const STATUS: Record<TeamStatus, { label: string; bg: string; fg: string }> = {
  waiting: { label: 'Waiting', bg: ch.waitingBg, fg: ch.waitingFg },
  upcoming: { label: 'Upcoming', bg: ch.navy, fg: ch.lime },
  won: { label: 'Won', bg: ch.wonBg, fg: ch.wonFg },
  lost: { label: 'Lost', bg: ch.lostBg, fg: ch.lostFg },
  draw: { label: 'Draw', bg: ch.drawBg, fg: ch.drawFg },
};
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

/** Small in-sheet toast (the app toast sits under this modal). */
function useSheetToast() {
  const [msg, setMsg] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (text: string, undo?: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    setMsg({ text, undo });
    timer.current = setTimeout(() => setMsg(null), undo ? 5000 : 1800);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(null);
  };
  return { msg, show, hide };
}

function StatusPill({ s }: { s: TeamStatus }) {
  const st = STATUS[s];
  return (
    <View style={[styles.pill, { backgroundColor: st.bg }]}>
      <T size={12} w={800} color={st.fg} maxFontSizeMultiplier={1.2}>
        {st.label}
      </T>
    </View>
  );
}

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
 * Team challenges: opens as a sheet over Challenges and becomes a full page when
 * pulled up (or when the handle is tapped). My challenges (10 latest, scroll inside
 * the card) and Top teams ranked by challenge points for a sport. Challenge on a
 * team → prefilled popup → Send (2 taps), with Undo in a toast.
 */
export function TeamChallengesSheet({ visible, onClose, defaultSport }: { visible: boolean; onClose: () => void; defaultSport: string }) {
  const { height: H, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { centre } = useJoin();
  const HALF = Math.round(H * 0.08) + insets.top;
  // Small phones (~320 pt): ranked rows drop the crest so team names stay readable.
  const narrow = width < 360;
  const y = useSharedValue(H);
  const [mounted, setMounted] = useState(visible);
  const [full, setFull] = useState(false);
  if (visible && !mounted) setMounted(true);

  const ease = Easing.out(Easing.cubic);
  useEffect(() => {
    if (visible) {
      y.set(withTiming(HALF, { duration: 320, easing: ease }));
    } else if (mounted) {
      y.value = withTiming(H, { duration: 240 }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Back to sheet height on reopen.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setFull(false);
  }

  const snap = (to: 'full' | 'half' | 'close') => {
    'worklet';
    if (to === 'close') {
      runOnJS(onClose)();
      return;
    }
    y.set(withTiming(to === 'full' ? 0 : HALF, { duration: 260, easing: ease }));
    runOnJS(setFull)(to === 'full');
  };
  const start = useSharedValue(0);
  const pan = Gesture.Pan()
    .onStart(() => {
      start.value = y.value;
    })
    .onUpdate((e) => {
      y.set(Math.max(0, start.value + e.translationY));
    })
    .onEnd((e) => {
      if (e.velocityY < -600 || y.value < HALF / 2) snap('full');
      else if (e.velocityY > 900 || y.value > HALF + 140) snap('close');
      else snap('half');
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
    borderTopLeftRadius: interpolate(y.value, [0, HALF], [0, 28], 'clamp'),
    borderTopRightRadius: interpolate(y.value, [0, HALF], [0, 28], 'clamp'),
  }));
  const headPad = useAnimatedStyle(() => ({ paddingTop: interpolate(y.value, [0, HALF], [insets.top, 0], 'clamp') }));
  const overlayStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [HALF, H], [1, 0], 'clamp') }));

  // ── data ──
  const [sport, setSport] = useState(defaultSport);
  const [filters, setFilters] = useState<RankFilters>(DEFAULT_FILTERS);
  const [panel, setPanel] = useState<Panel>(null);
  const [homeTeam, setHomeTeam] = useState<MyTeamInfo | undefined>();
  const [sportTeam, setSportTeam] = useState<MyTeamInfo | undefined>();
  const [mine, setMine] = useState<{ rows: TeamChallengeRow[]; total: number } | null>(null);
  const [ranked, setRanked] = useState<RankedTeamRow[] | null>(null);
  const [target, setTarget] = useState<RankedTeamRow | null>(null);
  const toast = useSheetToast();

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    myTeamFor(defaultSport).then(async (t) => {
      if (!alive) return;
      setHomeTeam(t);
      setMine(t ? await myTeamChallenges(t.id) : { rows: [], total: 0 });
    });
    return () => {
      alive = false;
    };
  }, [visible, defaultSport]);
  useEffect(() => {
    if (!visible) return;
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
  }, [visible, sport, filters, centre]);

  const sportsRow = useMemo(() => [defaultSport, ...RANKED_SPORTS.filter((s) => s !== defaultSport)], [defaultSport]);

  const onSent = (row: TeamChallengeRow) => {
    setMine((m) => (m ? { rows: [row, ...m.rows].slice(0, 10), total: m.total + 1 } : m));
    toast.show(`Challenge sent to ${row.opponent.short}`, async () => {
      await undoTeamChallenge(row.id);
      if (homeTeam) setMine(await myTeamChallenges(homeTeam.id)); // back to the 10 latest
    });
  };

  const seeAll = () => {
    onClose();
    router.push({ pathname: '/my-challenges', params: { sub: 'history' } });
  };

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

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ch.overlay }, overlayStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close team challenges" />
        </Animated.View>

        <Animated.View style={[styles.sheet, { height: H }, sheetStyle]} accessibilityViewIsModal>
          {/* Header: drag to full page / down to close */}
          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.header, headPad]}>
              <Pressable
                onPress={() => (full ? snap('half') : snap('full'))}
                accessibilityRole="button"
                accessibilityLabel={full ? 'Shrink to a sheet' : 'Expand to full page'}
                style={styles.handleHit}
              >
                <View style={styles.handle} />
              </Pressable>
              <View style={styles.titleRow}>
                <Heavy size={30} accessibilityRole="header" style={styles.flex} numberOfLines={1}>
                  Team challenges
                </Heavy>
                <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
                  <Ionicons name="close" size={24} color={ch.text} />
                </Pressable>
              </View>
              <T size={15} w={600} color={ch.muted} numberOfLines={1}>
                Your team · {homeTeam?.name ?? '—'}
              </T>
            </Animated.View>
          </GestureDetector>

          <ScrollView style={styles.flex} contentContainerStyle={{ paddingBottom: HALF + insets.bottom + 32 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
            {/* My challenges */}
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Heavy size={22} accessibilityRole="header" style={styles.flex}>
                  My challenges
                </Heavy>
                {!!mine?.total && (
                  <Pressable onPress={seeAll} accessibilityRole="link" accessibilityLabel={`See all ${mine.total} team challenges`} hitSlop={10} style={styles.link}>
                    <T size={14} w={800} color={ch.text}>
                      See all {mine.total} ›
                    </T>
                  </Pressable>
                )}
              </View>
              {mine === null ? (
                <View style={[styles.card, { height: LIST_H, padding: 14, gap: 14 }]}>
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} width={width - PAD * 2 - 28} height={40} r={8} />
                  ))}
                </View>
              ) : mine.rows.length === 0 ? (
                <View style={[styles.card, styles.empty]}>
                  <T size={14} w={600} color={ch.muted} align="center">
                    {homeTeam ? 'No team challenges yet. Challenge a team below.' : 'Join or create a team to play team challenges.'}
                  </T>
                </View>
              ) : (
                <>
                  <MyChallengesList rows={mine.rows} />
                  <T size={12} w={500} color={ch.muted} align="center" style={styles.note}>
                    Showing {mine.rows.length} latest · scroll for more ·{' '}
                    <T size={12} w={800} color={ch.text} onPress={seeAll} accessibilityRole="link" style={styles.underline}>
                      See all
                    </T>{' '}
                    for every challenge
                  </T>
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
                      onPress={() => setSport(s)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      style={[styles.sportChip, on && styles.sportChipOn]}
                    >
                      <T size={14} w={800} color={on ? ch.white : ch.text}>
                        {sportName(s)}
                      </T>
                      {s === defaultSport && (
                        <View style={styles.yours}>
                          <T size={9.5} w={800} color={ch.navy} em={0.08} maxFontSizeMultiplier={1}>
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
                  You don&apos;t have a {sportName(sport)} team yet. Join or create one to challenge these teams.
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
                      {!narrow && <OppBadge o={{ name: r.name, initials: r.initials, kind: 'team' }} size={40} />}
                      <View style={styles.flex}>
                        <T size={15} w={700} color={ch.text} numberOfLines={2}>
                          {r.name}
                        </T>
                        <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                          {n(r.points)} pts · {r.w} W · {r.l} L
                        </T>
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
        </Animated.View>

        <ChallengePopup
          target={target}
          sport={sport}
          myTeam={sportTeam}
          onClose={() => setTarget(null)}
          onSent={(row) => {
            setTarget(null);
            onSent(row);
          }}
        />

        {toast.msg && (
          <View style={[styles.toastWrap, { top: insets.top + 10 }]} pointerEvents="box-none" accessibilityLiveRegion="polite">
            <View style={styles.toast}>
              <T size={14} w={800} color={ch.lime} style={styles.toastText} numberOfLines={2}>
                {toast.msg.text}
              </T>
              {toast.msg.undo && (
                <Pressable
                  onPress={() => {
                    const u = toast.msg?.undo;
                    toast.hide();
                    u?.();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Undo"
                  style={styles.undo}
                >
                  <T size={14} w={800} color={ch.navy}>
                    Undo
                  </T>
                </Pressable>
              )}
            </View>
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

/** 10 latest, 3 rows visible; the rest scroll inside the card with a thin custom scrollbar. */
function MyChallengesList({ rows }: { rows: TeamChallengeRow[] }) {
  const sy = useSharedValue(0);
  const [contentH, setContentH] = useState(LIST_H);
  const track = LIST_H - 16;
  const thumb = Math.max(28, track * Math.min(1, LIST_H / contentH));
  const max = Math.max(1, contentH - LIST_H);
  const onScroll = useAnimatedScrollHandler((e) => {
    sy.value = e.contentOffset.y;
  });
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (Math.min(max, Math.max(0, sy.value)) / max) * (track - thumb) }] }));

  return (
    <View style={[styles.card, { height: LIST_H }]}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} nestedScrollEnabled showsVerticalScrollIndicator={false} onContentSizeChange={(_, h) => setContentH(h)}>
        {rows.map((r, i) => {
          const ahead = r.status === 'waiting' || r.status === 'upcoming';
          const detail = ahead
            ? `${sportName(r.sport)} · ${shortDate(r.date, true)} · ${fmtTime(r.time)} · ${groundById(r.groundId).name}`
            : `${r.result ?? ''} · ${shortDate(r.date)} · ${r.points !== undefined ? `${r.points > 0 ? '+' : ''}${r.points} pts` : ''}`;
          return (
            <View key={r.id} style={[styles.myRow, i > 0 && styles.divider]}>
              <OppBadge o={{ name: r.opponent.name, initials: r.opponent.initials, kind: 'team' }} size={40} />
              <View style={styles.flex}>
                <T size={15} w={700} color={ch.text} numberOfLines={1}>
                  vs {r.opponent.name}
                </T>
                <T size={12.5} w={500} color={ch.muted} numberOfLines={1}>
                  {detail}
                </T>
              </View>
              <StatusPill s={r.status} />
            </View>
          );
        })}
      </Animated.ScrollView>
      {contentH > LIST_H + 1 && (
        <View style={styles.track} pointerEvents="none">
          <Animated.View style={[styles.thumb, { height: thumb }, thumbStyle]} />
        </View>
      )}
    </View>
  );
}

/** Bottom sheet over Team challenges, prefilled for the tapped team: best slot pre-selected, last ground. */
function ChallengePopup({
  target,
  sport,
  myTeam,
  onClose,
  onSent,
}: {
  target: RankedTeamRow | null;
  sport: string;
  myTeam?: MyTeamInfo;
  onClose: () => void;
  onSent: (row: TeamChallengeRow) => void;
}) {
  const [slot, setSlot] = useState(0);
  const [groundId, setGroundId] = useState('vyttila');
  const [pickGround, setPickGround] = useState(false);
  const [sending, setSending] = useState(false);
  const [seen, setSeen] = useState<RankedTeamRow | null>(null);
  // The popup keeps showing the last team while it slides away.
  const [shown, setShown] = useState<RankedTeamRow | null>(null);
  if (target !== seen) {
    setSeen(target);
    if (target) {
      setShown(target);
      setSlot(0);
      setGroundId(lastGroundFor(target.id));
      setPickGround(false);
      setSending(false);
    }
  }
  const slots = useMemo(() => suggestSlots(new Date()), []);
  const g = groundById(groundId);
  const t = shown;

  const send = async () => {
    if (!t) return;
    const s = slots[slot] ?? slots[0]!;
    setSending(true);
    const row = await sendTeamChallenge({ opponent: t, sport, date: s.date, time: s.time, groundId });
    onSent(row);
  };

  return (
    <BottomSheet visible={!!target} onClose={onClose} hideClose scrimColor={ch.overlay} accessibilityLabel={t ? `Challenge ${t.name}` : 'Challenge'}>
      {t && (
        <View>
          <View style={styles.popHead}>
            <OppBadge o={{ name: t.name, initials: t.initials, kind: 'team' }} size={56} />
            <View style={styles.flex}>
              <T size={22} w={800} color={ch.text} numberOfLines={2} accessibilityRole="header" style={styles.popName}>
                {t.name}
              </T>
              <T size={13} w={600} color={ch.muted} numberOfLines={2}>
                #{t.rank} in {sportName(sport)} · {n(t.points)} pts · {t.w}–{t.l}
              </T>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
              <Ionicons name="close" size={24} color={ch.text} />
            </Pressable>
          </View>

          <View style={styles.vs}>
            <T size={14} w={800} color={ch.text} numberOfLines={1} style={styles.vsSide} align="right">
              {myTeam?.short ?? 'Your team'}
            </T>
            <T size={13} w={800} color={ch.muted} em={0.1}>
              VS
            </T>
            <T size={14} w={800} color={ch.text} numberOfLines={1} style={styles.vsSide}>
              {t.short}
            </T>
          </View>

          <Label>When</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {slots.map((s, i) => (
              <Chip key={s.date} label={s.label} sub={s.suggested ? 'Best' : undefined} on={slot === i} onPress={() => setSlot(i)} />
            ))}
          </ScrollView>

          <Label>Ground</Label>
          <View style={styles.groundRow}>
            <View style={styles.pin}>
              <Ionicons name="location-outline" size={22} color={ch.text} />
            </View>
            <View style={styles.flex}>
              <T size={18} w={800} color={ch.text} numberOfLines={1}>
                {g.name}
              </T>
              <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                {g.area}
                {groundId === lastGroundFor(t.id) ? ' · last used' : ''}
              </T>
            </View>
            <ChangeBtn onPress={() => setPickGround((x) => !x)} label="Change ground" open={pickGround} />
          </View>
          {pickGround && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {GROUNDS.map((gr) => (
                <Chip
                  key={gr.id}
                  label={gr.name}
                  sub={gr.area}
                  on={gr.id === groundId}
                  onPress={() => {
                    setGroundId(gr.id);
                    setPickGround(false);
                  }}
                />
              ))}
            </ScrollView>
          )}

          <Pressable onPress={send} disabled={sending} accessibilityRole="button" accessibilityState={{ busy: sending }} style={[styles.send, sending && styles.sending]}>
            <T size={17} w={800} color={ch.navy} numberOfLines={1}>
              Send challenge to {t.short}
            </T>
            <Ionicons name="paper-plane-outline" size={20} color={ch.navy} />
          </Pressable>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  sheet: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: ch.page, overflow: 'hidden', maxWidth: 640, alignSelf: 'center', width: '100%' },
  header: { backgroundColor: ch.header, paddingHorizontal: PAD, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, boxShadow: ch.shadow },
  handleHit: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: ch.scrollbar },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 24, paddingHorizontal: PAD },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, minHeight: 40 },
  link: { minHeight: 44, justifyContent: 'center' },
  card: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, overflow: 'hidden' },
  empty: { padding: 20 },
  myRow: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 18 },
  divider: { borderTopWidth: 1, borderTopColor: ch.border },
  pill: { borderRadius: 14, paddingHorizontal: 10, minHeight: 26, justifyContent: 'center' },
  track: { position: 'absolute', right: 4, top: 8, bottom: 8, width: 6, borderRadius: 3 },
  thumb: { width: 6, borderRadius: 3, backgroundColor: ch.scrollbar },
  note: { marginTop: 10 },
  underline: { textDecorationLine: 'underline' },
  filterBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -PAD },
  sportRow: { paddingHorizontal: PAD, gap: 8, paddingBottom: 10 },
  sportChip: {
    minHeight: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ch.card,
    borderWidth: 1,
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
  // popup
  popHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  popName: { lineHeight: 26 },
  vs: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ch.grey, borderRadius: 14, minHeight: 48, paddingHorizontal: 16 },
  vsSide: { flex: 1, minWidth: 0 },
  chips: { gap: 8, paddingTop: 2, paddingRight: 8 },
  groundRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  pin: { width: 52, height: 52, borderRadius: 26, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  send: {
    marginTop: 18,
    height: 56,
    borderRadius: 28,
    backgroundColor: ch.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  sending: { opacity: 0.6 },
  // in-sheet toast
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 100 },
  toast: { backgroundColor: ch.navy, borderRadius: 22, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 18, paddingRight: 6, maxWidth: '90%' },
  toastText: { flexShrink: 1 },
  undo: { minHeight: 36, minWidth: 64, paddingHorizontal: 14, borderRadius: 18, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
});
