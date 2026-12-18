import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { T } from '@/screens/onboarding/kit';
import { autoGround, groundsAt, sendTeamChallenge, suggestTeamSlots, usualFor, type MyTeamInfo, type RankedTeamRow, type TeamChallengeRow } from '@/services/teamChallenges';
import { actionErrorMessage } from '@/services/notConnected';
import type { LatLng } from '@/services/tournaments';
import { useToast } from '@/state/toast';
import { ch, fontFamily } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { shortDate, StatusPill, TeamCrest } from './TeamChallengeList';

const MONTHS_FULL = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = ['06:00', '07:00', '08:00', '16:00', '17:00', '18:00', '19:00'];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const n = (x: number) => x.toLocaleString('en-IN');

type Pick = number | 'custom'; // preset slot index, or the custom date + time
const dayDate = (iso: string) => shortDate(iso, true).replace(/ \w+$/, ''); // "Sat 12"

/** Small caps label row: Barlow 700 · 13 · 1.2 letter-spacing · muted, with an optional right side. */
function LabelRow({ label, right }: { label: string; right?: React.ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <T size={13} w={700} color={ch.muted} style={styles.caps}>
        {label}
      </T>
      {right}
    </View>
  );
}

/**
 * WHEN chip. YOUR PICK and BEST are always navy, alternatives white; the selected one
 * gets a 3 px ring (lime on navy, navy on white), never a colour change.
 */
function SlotChip({
  caption,
  captionColor,
  label,
  navy,
  on,
  onPress,
  icon,
  a11y,
  onLayout,
}: {
  caption?: string;
  captionColor?: string;
  label: string;
  navy: boolean;
  on: boolean;
  onPress: () => void;
  icon?: boolean;
  a11y: string;
  onLayout: (x: number, w: number) => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLayout={(e) => onLayout(e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      {...({ 'aria-pressed': on } as object)}
      accessibilityLabel={a11y}
      style={[styles.slot, navy ? styles.slotNavy : styles.slotWhite, on && { boxShadow: `0px 0px 0px 3px ${navy ? ch.lime : ch.navy}` }]}
    >
      <T size={11} w={700} color={captionColor ?? ch.lime} em={0.09} maxFontSizeMultiplier={1.1}>
        {caption ?? ' '}
      </T>
      <View style={styles.slotRow}>
        {icon && <Ionicons name="calendar-outline" size={16} color={ch.white} />}
        <T size={15} w={700} color={navy ? ch.white : ch.text} numberOfLines={1}>
          {label}
        </T>
      </View>
    </Pressable>
  );
}

/**
 * Challenge popup over the Team challenge page. Opens fully expanded: WHEN (YOUR PICK ·
 * BEST from both teams' usual times · alternatives, with the date/time picker always
 * shown), GROUND (auto: the nearest free one at that time, list always shown), Send
 * pinned at the bottom → success state in the same sheet.
 */
export function TeamChallengePopup({
  target,
  sport,
  myTeam,
  centre,
  onClose,
  onSent,
  onView,
}: {
  target: RankedTeamRow | null;
  sport: string;
  myTeam?: MyTeamInfo;
  centre?: LatLng;
  onClose: () => void;
  /** Saved: add it to My challenges straight away. */
  onSent: (row: TeamChallengeRow) => void;
  /** "View in My challenges". */
  onView: (row: TeamChallengeRow) => void;
}) {
  const { height, width } = useWindowDimensions();
  const [shown, setShown] = useState<RankedTeamRow | null>(null);
  const [seen, setSeen] = useState<RankedTeamRow | null>(null);
  const [pick, setPick] = useState<Pick>(0);
  const [custom, setCustom] = useState<{ date: string; time: string } | null>(null);
  const [userGround, setUserGround] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<TeamChallengeRow | null>(null);
  const whenRef = useRef<ScrollViewInstance>(null);
  const chipX = useRef<Record<string, { x: number; w: number }>>({});
  const whenX = useRef(0);

  // Fresh form each time the popup opens for a team (it keeps the last team while sliding away).
  if (target !== seen) {
    setSeen(target);
    if (target) {
      setShown(target);
      setPick(0);
      setCustom(null);
      setUserGround(null);
      setSending(false);
      setSent(null);
    }
  }
  const t = shown;
  const toast = useToast();

  const slots = useMemo(() => (t ? suggestTeamSlots(usualFor(myTeam?.id), usualFor(t.id)) : []), [t, myTeam]);
  const days = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
  }, []);
  const chosen = pick === 'custom' && custom ? custom : (slots[typeof pick === 'number' ? pick : 0] ?? slots[0]);

  // Ground: auto = the nearest free one; the user's choice stays only while it is free at the chosen time.
  const options = useMemo(() => (chosen ? groundsAt(sport, chosen.date, chosen.time, centre) : []), [sport, chosen?.date, chosen?.time, centre]); // eslint-disable-line react-hooks/exhaustive-deps
  const userOk = userGround !== null && !!options.find((o) => o.id === userGround && o.free);
  if (userGround !== null && !userOk) setUserGround(null); // booked at the new time → back to AUTO
  const ground = userOk ? options.find((o) => o.id === userGround) : autoGround(options);

  // Keep the selected chip fully visible in the sideways row (scroll only when it's cut off).
  const reveal = (key: string) =>
    setTimeout(() => {
      const c = chipX.current[key];
      if (!c) return;
      const off = whenX.current;
      if (c.x < off) whenRef.current?.scrollTo({ x: Math.max(0, c.x - 18), animated: true });
      else if (c.x + c.w > off + width) whenRef.current?.scrollTo({ x: c.x + c.w - width + 18, animated: true });
    }, 30);
  const choose = (p: Pick) => {
    setPick(p);
    reveal(String(p));
  };
  /** Any date or time tap selects YOUR PICK (the other half comes from the current choice). */
  const setCustomPart = (part: { date?: string; time?: string }) => {
    setCustom({ date: part.date ?? custom?.date ?? chosen?.date ?? ymd(days[0]!), time: part.time ?? custom?.time ?? chosen?.time ?? '07:00' });
    choose('custom');
  };

  const send = async () => {
    if (!t || !chosen || !ground) return;
    setSending(true);
    try {
      const row = await sendTeamChallenge({ fromTeamId: String(myTeam?.id ?? ''), opponent: t, sport, date: chosen.date, time: chosen.time, groundId: ground.id });
      setSent(row);
      onSent(row);
    } catch (e) {
      toast.show(actionErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const pickLabel = custom ? `${shortDate(custom.date, true)} · ${fmtTime(custom.time)}` : 'Pick date & time';
  const month = MONTHS_FULL[(custom && pick === 'custom' ? new Date(custom.date) : days[0]!).getMonth()];
  const customOn = pick === 'custom';
  const place = sport === 'cycling' ? 'START POINT' : 'GROUND';

  return (
    <BottomSheet
      visible={!!target}
      onClose={onClose}
      hideClose
      swipeToClose
      scrimColor={ch.overlay}
      sheetStyle={[styles.sheet, { maxHeight: height * 0.9 }]}
      handleStyle={styles.handle}
      accessibilityLabel={t ? (sent ? 'Challenge sent' : `Challenge ${t.name}`) : 'Challenge'}
    >
      {t && !sent && (
        <>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyIn} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <TeamCrest id={t.id} name={t.name} initials={t.initials} size={56} />
              <View style={styles.flex}>
                <T size={22} w={800} color={ch.text} numberOfLines={2} accessibilityRole="header" style={styles.name}>
                  {t.name}
                </T>
                <T size={13} w={600} color={ch.muted} numberOfLines={2}>
                  #{t.rank} in {sportName(sport)} · {n(t.points)}
                  {'\u00A0'}pts · {t.w}
                  {'\u00A0'}W · {t.l}
                  {'\u00A0'}L
                </T>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close challenge" style={styles.close}>
                <Ionicons name="close" size={24} color={ch.text} />
              </Pressable>
            </View>

            {/* WHEN */}
            <View>
              <LabelRow
                label="WHEN"
                right={
                  <T size={12} w={600} color={ch.muted} numberOfLines={1} style={styles.note}>
                    BEST = both teams usually free
                  </T>
                }
              />
              <ScrollView
                ref={whenRef}
                onScroll={(e) => (whenX.current = e.nativeEvent.contentOffset.x)}
                scrollEventThrottle={32}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.bleed}
                contentContainerStyle={styles.chips}
              >
                <SlotChip
                  navy
                  caption="YOUR PICK"
                  captionColor={custom ? ch.lime : ch.mutedOnNavy}
                  label={pickLabel}
                  icon
                  on={customOn}
                  onPress={() => (custom ? choose('custom') : setCustomPart({}))}
                  a11y={custom ? `Your pick: ${pickLabel}` : 'Your pick: pick date and time below'}
                  onLayout={(x, w) => (chipX.current.custom = { x, w })}
                />
                {slots.map((s, i) => (
                  <SlotChip
                    key={`${s.date}${s.time}`}
                    navy={s.best}
                    caption={s.best ? 'BEST' : undefined}
                    label={`${dayDate(s.date)} · ${fmtTime(s.time)}`}
                    on={pick === i}
                    onPress={() => choose(i)}
                    a11y={`${s.best ? 'Best, both teams usually free: ' : ''}${shortDate(s.date, true)}, ${fmtTime(s.time)}`}
                    onLayout={(x, w) => (chipX.current[String(i)] = { x, w })}
                  />
                ))}
              </ScrollView>

              <View style={styles.picker}>
                <T size={13} w={700} color={ch.muted} style={styles.caps}>
                  DATE · {month}
                </T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
                  {days.map((d) => {
                    const id = ymd(d);
                    const on = customOn && custom?.date === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => setCustomPart({ date: id })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        {...({ 'aria-pressed': on } as object)}
                        accessibilityLabel={shortDate(id, true)}
                        style={[styles.day, on && styles.dayOn]}
                      >
                        <T size={12} w={700} color={on ? ch.white : ch.muted}>
                          {DOW[d.getDay()]}
                        </T>
                        <T size={20} w={800} color={on ? ch.white : ch.text}>
                          {d.getDate()}
                        </T>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <T size={13} w={700} color={ch.muted} style={[styles.caps, styles.timeLabel]}>
                  TIME
                </T>
                <View style={styles.wrap}>
                  {TIMES.map((tm) => {
                    const on = customOn && custom?.time === tm;
                    return (
                      <Pressable
                        key={tm}
                        onPress={() => setCustomPart({ time: tm })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        {...({ 'aria-pressed': on } as object)}
                        style={[styles.time, on && styles.dayOn]}
                      >
                        <T size={14} w={700} color={on ? ch.white : ch.text}>
                          {fmtTime(tm)}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* GROUND */}
            <View>
              <LabelRow
                label={place}
                right={
                  ground ? (
                    <View style={styles.badge}>
                      <T size={11} w={800} color={ch.wonFg} em={0.06}>
                        {userOk ? 'YOUR CHOICE' : 'AUTO · AVAILABLE'}
                      </T>
                    </View>
                  ) : undefined
                }
              />
              {ground && chosen ? (
                <View style={styles.groundRow}>
                  <View style={styles.pin}>
                    <Ionicons name="location-outline" size={22} color={ch.text} />
                  </View>
                  <View style={styles.flex}>
                    <T size={18} w={800} color={ch.text} numberOfLines={1}>
                      {ground.name}
                    </T>
                    <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                      {ground.kind} · {ground.area} ·{' '}
                      <T size={13} w={700} color={ch.wonFg}>
                        free at {fmtTime(chosen.time)}
                      </T>
                    </T>
                  </View>
                </View>
              ) : (
                <T size={14} w={600} color={ch.danger} style={styles.none}>
                  Nothing is free at this time. Pick another time.
                </T>
              )}
              {chosen && (
                <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={`Choose a ${place.toLowerCase()}`}>
                  {options.map((o, i) => {
                    const on = o.id === ground?.id;
                    const fg = o.free ? ch.text : ch.booked;
                    return (
                      <Pressable
                        key={o.id}
                        disabled={!o.free}
                        onPress={() => setUserGround(o.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on, disabled: !o.free }}
                        accessibilityLabel={`${o.name}, ${o.kind}, ${o.area}${o.distanceKm !== undefined ? `, ${o.distanceKm.toFixed(1)} km` : ''}, ${o.free ? `free at ${fmtTime(chosen.time)}` : 'booked'}`}
                        style={[styles.gRow, i > 0 && styles.divider]}
                      >
                        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? ch.navy : o.free ? ch.muted : ch.booked} />
                        <View style={styles.flex}>
                          <T size={15} w={700} color={fg} numberOfLines={1}>
                            {o.name}
                          </T>
                          <T size={12.5} w={500} color={o.free ? ch.muted : ch.booked} numberOfLines={1}>
                            {o.kind} · {o.area}
                            {o.distanceKm !== undefined ? ` · ${o.distanceKm.toFixed(1)} km` : ''}
                          </T>
                        </View>
                        <T size={12.5} w={800} color={o.free ? ch.wonFg : ch.booked}>
                          {o.free ? `Free at ${fmtTime(chosen.time)}` : 'Booked'}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>

          <Pressable
            onPress={send}
            disabled={sending || !ground}
            accessibilityRole="button"
            accessibilityState={{ busy: sending, disabled: !ground }}
            style={[styles.send, (sending || !ground) && styles.sendOff]}
          >
            <T size={18} w={800} color={ch.navy} numberOfLines={1}>
              Send challenge to {t.short}
            </T>
            <Ionicons name="paper-plane-outline" size={20} color={ch.navy} />
          </Pressable>
        </>
      )}

      {t && sent && (
        <View style={styles.success} accessibilityLiveRegion="polite">
          <View style={styles.check}>
            <Svg width={38} height={38} viewBox="0 0 24 24">
              <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={ch.navy} strokeWidth={3 * (24 / 38)} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </View>
          <Heavy size={28} accessibilityRole="header" style={styles.doneTitle}>
            Challenge sent
          </Heavy>
          <T size={15} w={500} color={ch.muted} align="center" style={styles.doneText}>
            Waiting for {t.name} to accept. You&apos;ll get a notification when they reply.
          </T>
          <View style={styles.summary}>
            <View style={styles.sumHead}>
              <T size={16} w={700} color={ch.text} numberOfLines={1} style={styles.flex}>
                {myTeam?.short ?? 'Your team'} vs {t.short}
              </T>
              <StatusPill s="pending" />
            </View>
            <T size={14} w={500} color={ch.muted}>
              {shortDate(sent.date, true)} · {fmtTime(sent.time)}
            </T>
            <T size={14} w={500} color={ch.muted} numberOfLines={1}>
              {ground?.name ?? ''} · {ground?.area ?? ''}
            </T>
          </View>
          <Pressable onPress={() => onView(sent)} accessibilityRole="button" style={[styles.send, styles.full]}>
            <T size={18} w={800} color={ch.navy}>
              View in My challenges
            </T>
          </Pressable>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 10, paddingHorizontal: 18, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 44, height: 5, backgroundColor: ch.dash, marginBottom: 10 },
  body: { flexShrink: 1 },
  bodyIn: { gap: 14, paddingBottom: 4 },
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { lineHeight: 26 },
  close: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, minHeight: 22 },
  caps: { letterSpacing: 1.2 },
  note: { flex: 1, textAlign: 'right' },
  bleed: { marginHorizontal: -18 },
  chips: { gap: 10, paddingHorizontal: 18, paddingVertical: 4 },
  slot: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  slotNavy: { backgroundColor: ch.navy },
  slotWhite: { backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border, paddingVertical: 6.5, paddingHorizontal: 14.5 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  picker: { marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: ch.page },
  days: { gap: 8, paddingTop: 8, paddingRight: 8 },
  day: { width: 48, height: 60, borderRadius: 14, backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  timeLabel: { marginTop: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  time: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border, justifyContent: 'center' },
  badge: { marginLeft: 'auto', backgroundColor: ch.wonBg, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  groundRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  pin: { width: 52, height: 52, borderRadius: 26, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  none: { paddingVertical: 8 },
  list: { marginTop: 10, borderRadius: 16, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, overflow: 'hidden' },
  gRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 12, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: ch.border },
  send: {
    marginTop: 14,
    height: 56,
    borderRadius: 28,
    backgroundColor: ch.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  sendOff: { opacity: 0.5 },
  full: { alignSelf: 'stretch' },
  success: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  check: { width: 76, height: 76, borderRadius: 38, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { marginTop: 14, fontFamily: fontFamily.bodyHeavyItalic },
  doneText: { marginTop: 6, maxWidth: 300 },
  summary: { alignSelf: 'stretch', marginTop: 18, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, gap: 4 },
  sumHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
