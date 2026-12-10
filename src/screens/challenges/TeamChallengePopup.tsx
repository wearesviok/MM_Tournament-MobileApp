import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { T } from '@/screens/onboarding/kit';
import { autoGround, groundsAt, sendTeamChallenge, suggestTeamSlots, usualFor, type MyTeamInfo, type RankedTeamRow, type TeamChallengeRow } from '@/services/teamChallenges';
import type { LatLng } from '@/services/tournaments';
import { ch, fontFamily } from '@/theme';
import { Heavy, OppBadge } from './ChallengeSheet';
import { fmtTime } from './logic';
import { sportName } from './parts';
import { shortDate, StatusPill } from './TeamChallengeList';

const MONTHS_FULL = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = ['06:00', '07:00', '08:00', '16:00', '17:00', '18:00', '19:00'];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const n = (x: number) => x.toLocaleString('en-IN');

type Pick = { k: 'preset'; i: number } | { k: 'custom' };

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

function SlotChip({ caption, label, on, onPress, icon, a11y }: { caption?: string; label: string; on: boolean; onPress: () => void; icon?: boolean; a11y: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a11y} style={[styles.slot, on && styles.slotOn]}>
      {caption && (
        <T size={10} w={800} color={on ? ch.lime : ch.muted} em={0.1} maxFontSizeMultiplier={1.1}>
          {caption}
        </T>
      )}
      <View style={styles.slotRow}>
        {icon && <Ionicons name="calendar-outline" size={16} color={on ? ch.white : ch.text} />}
        <T size={14} w={700} color={on ? ch.white : ch.text} numberOfLines={1}>
          {label}
        </T>
      </View>
    </Pressable>
  );
}

/**
 * Challenge popup over the Team challenge page: WHEN (best slot from both teams'
 * usual times, alternatives, or a custom pick), GROUND (auto: the nearest free
 * one at that time), Send → success state in the same sheet.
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
  const { height } = useWindowDimensions();
  const [shown, setShown] = useState<RankedTeamRow | null>(null);
  const [seen, setSeen] = useState<RankedTeamRow | null>(null);
  const [pick, setPick] = useState<Pick>({ k: 'preset', i: 0 });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [custom, setCustom] = useState<{ date?: string; time?: string }>({});
  const [userGround, setUserGround] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<TeamChallengeRow | null>(null);

  // Fresh form each time the popup opens for a team (it keeps the last team while sliding away).
  if (target !== seen) {
    setSeen(target);
    if (target) {
      setShown(target);
      setPick({ k: 'preset', i: 0 });
      setPickerOpen(false);
      setCustom({});
      setUserGround(null);
      setListOpen(false);
      setSending(false);
      setSent(null);
    }
  }
  const t = shown;

  const slots = useMemo(() => (t ? suggestTeamSlots(usualFor(myTeam?.id), usualFor(t.id)) : []), [t, myTeam]);
  const days = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1 + i));
  }, []);
  const customDone = !!(custom.date && custom.time);
  const chosen = pick.k === 'custom' && customDone ? { date: custom.date!, time: custom.time! } : (slots[pick.k === 'preset' ? pick.i : 0] ?? slots[0]);

  // Ground: auto = the nearest free one; the user's choice stays only while it is free at the chosen time.
  const options = useMemo(() => (chosen ? groundsAt(sport, chosen.date, chosen.time, centre) : []), [sport, chosen?.date, chosen?.time, centre]); // eslint-disable-line react-hooks/exhaustive-deps
  const userOk = userGround !== null && !!options.find((o) => o.id === userGround && o.free);
  if (userGround !== null && !userOk) setUserGround(null); // booked at the new time → back to AUTO
  const ground = userOk ? options.find((o) => o.id === userGround) : autoGround(options);

  const setCustomPart = (part: { date?: string; time?: string }) => {
    const next = { ...custom, ...part };
    setCustom(next);
    if (next.date && next.time) setPick({ k: 'custom' });
  };

  const send = async () => {
    if (!t || !chosen || !ground) return;
    setSending(true);
    const row = await sendTeamChallenge({ opponent: t, sport, date: chosen.date, time: chosen.time, groundId: ground.id });
    setSending(false);
    setSent(row);
    onSent(row);
  };

  const customLabel = customDone ? `${shortDate(custom.date!, true)} · ${fmtTime(custom.time!)}` : 'Pick date & time';
  const month = MONTHS_FULL[(custom.date ? new Date(custom.date) : days[0]!).getMonth()];

  return (
    <BottomSheet visible={!!target} onClose={onClose} hideClose scrimColor={ch.overlay} accessibilityLabel={t ? (sent ? 'Challenge sent' : `Challenge ${t.name}`) : 'Challenge'}>
      {t && !sent && (
        <>
          <ScrollView style={{ maxHeight: height * 0.7 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <OppBadge o={{ name: t.name, initials: t.initials, kind: 'team' }} size={56} />
              <View style={styles.flex}>
                <T size={22} w={800} color={ch.text} numberOfLines={2} accessibilityRole="header" style={styles.name}>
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
              <T size={14} w={800} color={ch.text} numberOfLines={1} style={styles.flex} align="right">
                {myTeam?.short ?? 'Your team'}
              </T>
              <T size={13} w={800} color={ch.muted} em={0.1}>
                VS
              </T>
              <T size={14} w={800} color={ch.text} numberOfLines={1} style={styles.flex}>
                {t.short}
              </T>
            </View>

            {/* WHEN */}
            <LabelRow
              label="WHEN"
              right={
                <T size={11.5} w={600} color={ch.muted} numberOfLines={1} style={styles.note}>
                  BEST = both teams usually free
                </T>
              }
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityRole="radiogroup">
              {slots.map((s, i) => (
                <SlotChip
                  key={`${s.date}${s.time}`}
                  caption={s.best ? 'BEST' : undefined}
                  label={`${shortDate(s.date, true)} · ${fmtTime(s.time)}`}
                  on={pick.k === 'preset' && pick.i === i}
                  onPress={() => {
                    setPick({ k: 'preset', i });
                    setPickerOpen(false);
                  }}
                  a11y={`${s.best ? 'Best: both teams usually free, ' : ''}${shortDate(s.date, true)}, ${fmtTime(s.time)}`}
                />
              ))}
              <SlotChip
                caption={customDone ? 'YOUR PICK' : 'CUSTOM'}
                label={customLabel}
                icon={!customDone}
                on={pick.k === 'custom' && customDone}
                onPress={() => setPickerOpen((x) => !x)}
                a11y={customDone ? `Your pick: ${customLabel}. Change` : 'Pick date and time'}
              />
            </ScrollView>

            {pickerOpen && (
              <View style={styles.picker}>
                <T size={13} w={700} color={ch.muted} style={styles.caps}>
                  DATE · {month}
                </T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
                  {days.map((d) => {
                    const id = ymd(d);
                    const on = custom.date === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => setCustomPart({ date: id })}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={shortDate(id, true)}
                        style={[styles.day, on && styles.dayOn]}
                      >
                        <T size={12} w={700} color={on ? ch.lime : ch.muted}>
                          {DOW[d.getDay()]}
                        </T>
                        <T size={18} w={800} color={on ? ch.white : ch.text}>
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
                    const on = custom.time === tm;
                    return (
                      <Pressable
                        key={tm}
                        onPress={() => setCustomPart({ time: tm })}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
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
            )}

            {/* GROUND */}
            <LabelRow
              label="GROUND"
              right={
                ground ? (
                  <View style={styles.badge}>
                    <T size={10.5} w={800} color={ch.wonFg} em={0.06}>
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
                <Pressable
                  onPress={() => setListOpen((x) => !x)}
                  accessibilityRole="button"
                  accessibilityLabel={listOpen ? 'Done choosing a ground' : 'Change ground'}
                  accessibilityState={{ expanded: listOpen }}
                  hitSlop={8}
                  style={styles.change}
                >
                  <T size={14} w={800} color={ch.text} style={styles.underline}>
                    {listOpen ? 'Done' : 'Change'}
                  </T>
                </Pressable>
              </View>
            ) : (
              <T size={14} w={600} color={ch.danger} style={styles.none}>
                No ground is free at this time. Pick another time.
              </T>
            )}
            {listOpen && chosen && (
              <View style={styles.list} accessibilityRole="radiogroup">
                {options.map((o, i) => {
                  const on = o.id === ground?.id;
                  return (
                    <Pressable
                      key={o.id}
                      disabled={!o.free}
                      onPress={() => setUserGround(o.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on, disabled: !o.free }}
                      accessibilityLabel={`${o.name}, ${o.kind}, ${o.area}${o.distanceKm !== undefined ? `, ${o.distanceKm.toFixed(1)} km` : ''}, ${o.free ? `free at ${fmtTime(chosen.time)}` : 'booked'}`}
                      style={[styles.gRow, i > 0 && styles.divider, !o.free && styles.booked]}
                    >
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? ch.navy : ch.muted} />
                      <View style={styles.flex}>
                        <T size={15} w={700} color={ch.text} numberOfLines={1}>
                          {o.name}
                        </T>
                        <T size={12.5} w={500} color={ch.muted} numberOfLines={1}>
                          {o.kind} · {o.area}
                          {o.distanceKm !== undefined ? ` · ${o.distanceKm.toFixed(1)} km` : ''}
                        </T>
                      </View>
                      <T size={12.5} w={800} color={o.free ? ch.wonFg : ch.muted}>
                        {o.free ? `Free at ${fmtTime(chosen.time)}` : 'Booked'}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <Pressable
            onPress={send}
            disabled={sending || !ground}
            accessibilityRole="button"
            accessibilityState={{ busy: sending, disabled: !ground }}
            style={[styles.send, (sending || !ground) && styles.sendOff]}
          >
            <T size={17} w={800} color={ch.navy} numberOfLines={1}>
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
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { lineHeight: 26 },
  close: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  vs: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ch.grey, borderRadius: 14, minHeight: 48, paddingHorizontal: 16 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 10, minHeight: 22 },
  caps: { letterSpacing: 1.2 },
  note: { flex: 1, textAlign: 'right' },
  chips: { gap: 8, paddingRight: 8 },
  slot: { minHeight: 52, borderRadius: 26, paddingHorizontal: 16, paddingVertical: 6, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, justifyContent: 'center' },
  slotOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  picker: { marginTop: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.page },
  days: { gap: 8, paddingTop: 8, paddingRight: 8 },
  day: { width: 48, height: 60, borderRadius: 14, backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  timeLabel: { marginTop: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  time: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: ch.white, borderWidth: 1, borderColor: ch.border, justifyContent: 'center' },
  badge: { marginLeft: 'auto', backgroundColor: ch.wonBg, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  groundRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  pin: { width: 52, height: 52, borderRadius: 26, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  change: { minHeight: 44, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  none: { paddingVertical: 8 },
  list: { marginTop: 10, borderRadius: 16, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, overflow: 'hidden' },
  gRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 12, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: ch.border },
  booked: { opacity: 0.5 },
  send: {
    marginTop: 16,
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
