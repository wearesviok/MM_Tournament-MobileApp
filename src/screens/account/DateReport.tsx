import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useMemo, useState, type ComponentRef, type Ref } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dayLabel, monthTitle } from '@/account/format';
import { addDays, dayKey, parseDay, weekStart, type DayKey } from '@/account/report';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';

type RNView = ComponentRef<typeof View>;

/** Calendar icon at the end of the week, with the selected day's month under it: opens the calendar pop-up. */
const CalendarButton = forwardRef<RNView, { selected: DayKey; onPress: () => void }>(function CalendarButton({ selected, onPress }, ref) {
  const { t, dict } = useT();
  const d = parseDay(selected);
  const otherYear = d.getFullYear() !== new Date().getFullYear();
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('account.openCalendar', { month: monthTitle(dict.account, d.getFullYear(), d.getMonth()) })}
      style={({ pressed }) => [st.calOpen, pressed && st.calOpenPressed]}
      hitSlop={4}
    >
      <Ionicons name="calendar-outline" size={21} color={ac.navy} />
      <AT size={12} w={700} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {`${dict.account.monthsShort[d.getMonth()]}${otherYear ? ` ${String(d.getFullYear()).slice(2)}` : ''}`}
      </AT>
    </Pressable>
  );
});

/** Monday–Sunday. Selected day = navy shield, lime dot = match day; swipe sideways to change week. The calendar icon comes last. */
export function WeekStrip({
  selected,
  matchDays,
  onPick,
  onCalendar,
  calendarRef,
}: {
  selected: DayKey;
  matchDays: Set<DayKey>;
  onPick: (k: DayKey) => void;
  onCalendar: () => void;
  calendarRef?: Ref<RNView>;
}) {
  const { dict } = useT();
  const start = weekStart(selected);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx <= -40) onPick(addDays(selected, 7));
          else if (g.dx >= 40) onPick(addDays(selected, -7));
        },
      }),
    [selected, onPick],
  );
  return (
    <View style={st.week} {...pan.panHandlers}>
      {days.map((k, i) => (
        <DayCell key={k} k={k} short={dict.account.weekdaysShort[i]!} on={k === selected} match={matchDays.has(k)} onPress={() => onPick(k)} />
      ))}
      <CalendarButton ref={calendarRef} selected={selected} onPress={onCalendar} />
    </View>
  );
}

const DAY_H = 62;
function DayCell({ k, short, on, match, onPress }: { k: DayKey; short: string; on: boolean; match: boolean; onPress: () => void }) {
  const { dict } = useT();
  const [w, setW] = useState(0);
  const H = DAY_H;
  // Shield: rounded top, sides down to 84 %, point at the bottom centre.
  const shield = w ? `M0 13Q0 0 13 0H${w - 13}Q${w} 0 ${w} 13V${H * 0.84}L${w / 2} ${H}L0 ${H * 0.84}Z` : '';
  return (
    <Pressable
      onPress={onPress}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="button"
      aria-selected={on}
      accessibilityLabel={dayLabel(dict.account, k, match)}
      style={st.day}
    >
      {on && w ? (
        <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
          <Path d={shield} fill={ac.navy} />
        </Svg>
      ) : null}
      <AT size={22} w={800} condensed color={on ? ac.white : ac.text2} style={st.dayNum} maxFontSizeMultiplier={1.2}>
        {parseDay(k).getDate()}
      </AT>
      <AT size={12} w={500} color={on ? ac.white : ac.text2} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {short}
      </AT>
      {match ? <View style={st.dot} /> : null}
    </Pressable>
  );
}

/** The selected day's match and result, the next match (today) or what happened since (an earlier day). */
export function ReportBox({ line, sub, onPress, showToday, onToday }: { line: string; sub: string; onPress?: () => void; showToday: boolean; onToday: () => void }) {
  const { t } = useT();
  return (
    <View style={st.report}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : 'text'}
        style={st.reportText}
        accessibilityLabel={`${line.replace(' ›', '')}. ${sub.replace(' ›', '')}`}
      >
        <AT size={14} w={700} lh={1.3}>
          {line}
        </AT>
        <AT size={13} w={400} lh={1.3} color={ac.text2} style={st.mt2}>
          {sub}
        </AT>
      </Pressable>
      {showToday ? (
        <Pressable onPress={onToday} accessibilityRole="button" accessibilityLabel={t('account.report.todayA11y')} style={st.todayBtn}>
          <AT size={13} w={700} color={ac.white}>
            {t('account.report.today')}
          </AT>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Navy calendar pop-up, Monday first. Lime dots = match days, today outlined, selected day lime with navy text, that
 * day's match below. Always in sync with the week strip (they share the selected day). Closes on Done, a tap outside
 * and Android Back.
 */
export function CalendarDialog({
  open,
  selected,
  today,
  matchDays,
  dayTitle,
  daySub,
  onPick,
  onClose,
}: {
  open: boolean;
  selected: DayKey;
  today: DayKey;
  matchDays: Set<DayKey>;
  dayTitle: string;
  daySub: string;
  onPick: (k: DayKey) => void;
  onClose: () => void;
}) {
  const { t, dict } = useT();
  const sel = parseDay(selected);
  const [shown, setShown] = useState<{ y: number; m: number } | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  // Each time it opens, start on the selected day's month.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setShown(null);
  }
  const cm = shown ?? { y: sel.getFullYear(), m: sel.getMonth() };
  const move = (n: number) => {
    const d = new Date(cm.y, cm.m + n, 1);
    setShown({ y: d.getFullYear(), m: d.getMonth() });
  };
  const first = new Date(cm.y, cm.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const len = new Date(cm.y, cm.m + 1, 0).getDate();
  const rows = Math.ceil((lead + len) / 7);
  const cells = Array.from({ length: rows * 7 }, (_, i) => {
    const n = i - lead + 1;
    return n > 0 && n <= len ? dayKey(new Date(cm.y, cm.m, n)) : null;
  });
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.scrimWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} importantForAccessibility="no" accessible={false} />
        <View style={st.cal} accessibilityViewIsModal accessibilityLabel={t('account.calendar.title')}>
          <View style={st.calHead}>
            <Pressable onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel={t('account.calendar.prev')} style={st.calArrow}>
              <Ionicons name="chevron-back" size={20} color={ac.white} />
            </Pressable>
            <AT size={19} w={800} color={ac.white} accessibilityRole="header">
              {monthTitle(dict.account, cm.y, cm.m)}
            </AT>
            <Pressable onPress={() => move(1)} accessibilityRole="button" accessibilityLabel={t('account.calendar.next')} style={st.calArrow}>
              <Ionicons name="chevron-forward" size={20} color={ac.white} />
            </Pressable>
          </View>
          <View style={st.calWeek} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {dict.account.weekdaysShort.map((d) => (
              <AT key={d} size={12} w={600} color={ac.onNavyMuted} style={st.calWeekDay}>
                {d}
              </AT>
            ))}
          </View>
          <View style={st.grid}>
            {cells.map((k, i) => {
              if (!k) return <View key={`e${i}`} style={st.cell} />;
              const on = k === selected;
              const isToday = k === today;
              const m = matchDays.has(k);
              return (
                <Pressable key={k} onPress={() => onPick(k)} accessibilityRole="button" aria-selected={on} accessibilityLabel={dayLabel(dict.account, k, m)} style={st.cell}>
                  <View style={[st.cellIn, on && st.cellOn, isToday && !on && st.cellToday]}>
                    <AT size={16} w={700} color={on ? ac.navy : ac.white}>
                      {parseDay(k).getDate()}
                    </AT>
                  </View>
                  {m ? <View style={[st.calDot, { backgroundColor: on ? ac.navy : ac.lime }]} /> : null}
                </Pressable>
              );
            })}
          </View>
          <View style={st.calFoot}>
            <AT size={13} w={600} color={ac.onNavyMuted}>
              {dayLabel(dict.account, selected, false)}
            </AT>
            <AT size={16} w={800} color={ac.white} style={st.mt2}>
              {dayTitle}
            </AT>
            <AT size={13} w={400} color={ac.onNavyMuted} style={st.mt2}>
              {daySub}
            </AT>
          </View>
          <View style={st.calBtns}>
            <Pressable onPress={() => onPick(today)} accessibilityRole="button" style={[st.calBtn, st.calBtnLine]}>
              <AT size={15} w={700} color={ac.white}>
                {t('account.calendar.today')}
              </AT>
            </Pressable>
            <Pressable onPress={onClose} accessibilityRole="button" style={[st.calBtn, st.calBtnLime]}>
              <AT size={15} w={700} color={ac.navy}>
                {t('account.calendar.done')}
              </AT>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  week: { flexDirection: 'row', gap: 2, marginTop: 8 },
  calOpen: { width: 46, height: 52, marginLeft: 6, borderRadius: 13, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center', gap: 2 },
  calOpenPressed: { opacity: 0.7 },
  day: { flex: 1, height: DAY_H, paddingBottom: 8, alignItems: 'center', justifyContent: 'center' },
  dayNum: { lineHeight: 26 },
  dot: { position: 'absolute', top: -2, right: 3, width: 11, height: 11, borderRadius: 6, backgroundColor: ac.lime, borderWidth: 2, borderColor: ac.navy },
  report: {
    marginTop: 4,
    minHeight: 64,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: ac.tint,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reportText: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' },
  mt2: { marginTop: 2 },
  todayBtn: { height: 44, paddingHorizontal: 15, borderRadius: 22, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  scrimWrap: { flex: 1, backgroundColor: ac.scrim, justifyContent: 'center', paddingHorizontal: 14 },
  cal: {
    borderRadius: 26,
    backgroundColor: ac.navy,
    padding: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calArrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  calWeek: { flexDirection: 'row', marginTop: 14, marginBottom: 4 },
  calWeekDay: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  cellIn: { width: 40, height: 40, borderRadius: 13, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: ac.lime },
  cellToday: { borderColor: 'rgba(255,255,255,0.55)' },
  calDot: { position: 'absolute', bottom: 6, width: 6, height: 6, borderRadius: 3 },
  calFoot: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' },
  calBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
  calBtn: { flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  calBtnLine: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' },
  calBtnLime: { backgroundColor: ac.lime },
});
