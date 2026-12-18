import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { parseDay } from '@/account/report';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Btn, Card, Divider } from './kit';

type Icon = ComponentProps<typeof Ionicons>['name'];

/** Parts shared by the P1 and P2 pages of My Account. */

/** Navy summary card at the top of a page. */
export const NavyCard = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[st.navy, style]}>{children}</View>;

/** Three big numbers side by side, lime on navy. */
export function NavyNums({ items }: { items: { value: string | number; label: string }[] }) {
  return (
    <NavyCard style={st.nums}>
      {items.map((x, i) => (
        <View key={x.label} style={[st.num, i > 0 && st.numLine]} accessible accessibilityLabel={`${x.label}: ${x.value}`}>
          <AT size={32} w={800} condensed color={ac.lime} maxFontSizeMultiplier={1.3}>
            {x.value}
          </AT>
          <AT size={13} color={ac.onNavyMuted} style={st.center}>
            {x.label}
          </AT>
        </View>
      ))}
    </NavyCard>
  );
}

/** Navy tile with a lime icon. `off`: not earned yet (dashed, grey). */
export const IconWell = ({ icon, size = 42, off }: { icon: Icon; size?: number; off?: boolean }) => (
  <View style={[st.well, { width: size, height: size }, off && st.wellOff]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Ionicons name={icon} size={Math.round(size * 0.5)} color={off ? ac.icon : ac.lime} />
  </View>
);

/** A compact row inside a white card: something on the left, title and line, something on the right. */
export function Row({
  left,
  title,
  sub,
  right,
  onPress,
  a11y,
  last,
  mark,
}: {
  left?: ReactNode;
  title: string;
  sub?: string;
  right?: ReactNode;
  onPress?: () => void;
  a11y?: string;
  last?: boolean;
  /** Tinted (the player's own row in a ranking). */
  mark?: boolean;
}) {
  const inner = (
    <>
      {left}
      <View style={st.flex}>
        <AT size={15} w={700} lh={1.25}>
          {title}
        </AT>
        {sub ? (
          <AT size={13} color={ac.text2} lh={1.3}>
            {sub}
          </AT>
        ) : null}
      </View>
    </>
  );
  const label = a11y ?? [title, sub].filter(Boolean).join('. ');
  return (
    <>
      <View style={[st.row, mark && st.mark]}>
        {onPress ? (
          <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.main, pressed && st.pressed]}>
            {inner}
            {right === undefined ? <Ionicons name="chevron-forward" size={18} color={ac.icon} /> : null}
          </Pressable>
        ) : (
          <View style={st.main} accessible accessibilityLabel={label}>
            {inner}
          </View>
        )}
        {right}
      </View>
      {last ? null : <Divider />}
    </>
  );
}

// ---------- One-page lists (My Tournaments, My Challenges) ----------
/** Navy card for what comes next: lime date tile, where and when, "you're in", and one lime button. */
export function NextCard({ date, title, lines, state, starts, action, onPress }: { date: string; title: string; lines: string[]; state: string; starts?: string; action: string; onPress: () => void }) {
  const A = useT().dict.account;
  const d = parseDay(date);
  return (
    <View style={st.next}>
      <View style={st.nextTop}>
        <View style={st.date} accessible accessibilityLabel={`${A.weekdaysLong[d.getDay()]} ${d.getDate()} ${A.months[d.getMonth()]}`}>
          <AT size={28} w={800} condensed lh={1.15} maxFontSizeMultiplier={1.2}>
            {d.getDate()}
          </AT>
          <AT size={11} w={800} em={0.6} numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {`${A.monthsShort[d.getMonth()]} · ${A.weekdaysAbbr[d.getDay()]}`.toUpperCase()}
          </AT>
        </View>
        <View style={st.flex}>
          <AT size={20} w={800} color={ac.white} lh={1.2}>
            {title}
          </AT>
          {lines.filter(Boolean).map((l) => (
            <AT key={l} size={14} w={500} color={ac.onNavyMuted} lh={1.35} style={st.mt2}>
              {l}
            </AT>
          ))}
        </View>
      </View>
      <View style={st.inRow}>
        <View style={st.inPill}>
          <Ionicons name="checkmark" size={15} color={ac.lime} />
          <AT size={13} w={800} color={ac.lime}>
            {state}
          </AT>
        </View>
        {starts ? (
          <AT size={14} w={600} color={ac.white}>
            {starts}
          </AT>
        ) : null}
      </View>
      <Btn label={action} a11y={`${action}, ${title}`} kind="lime" onPress={onPress} />
    </View>
  );
}

/** Red outline: what the player has to do, and the buttons that do it. */
export function ActionCard({ left, title, sub, todo, more, children }: { left: ReactNode; title: string; sub: string; todo: string; more?: string; children: ReactNode }) {
  return (
    <Card pad style={st.action}>
      <View style={st.actionTop}>
        {left}
        <View style={st.flex}>
          <NameSub name={title} sub={sub} />
          <AT size={14} w={700} color={ac.red} lh={1.3} style={st.mt6}>
            {todo}
          </AT>
          {more ? (
            <AT size={13} color={ac.text2} lh={1.35}>
              {more}
            </AT>
          ) : null}
        </View>
      </View>
      {children}
    </Card>
  );
}

/** Someone else has to act: three steps, the second one now (lime). */
export function StepsCard({ left, title, sub, steps, a11y, note, onPress }: { left?: ReactNode; title: string; sub: string; steps: [string, string, string]; a11y: string; note: string; onPress?: () => void }) {
  const inner = (
    <Card pad style={st.waiting}>
      <View style={st.waitTop}>
        {left}
        <View style={st.flex}>
          <NameSub name={title} sub={sub} />
        </View>
        {onPress ? <Ionicons name="chevron-forward" size={18} color={ac.icon} /> : null}
      </View>
      <View accessible accessibilityLabel={a11y} style={st.steps}>
        <View style={st.track}>
          <View style={[st.dot, st.dotDone]}>
            <Ionicons name="checkmark" size={15} color={ac.lime} />
          </View>
          <View style={[st.line, { backgroundColor: ac.navy }]} />
          <View style={[st.dot, st.dotNow]} />
          <View style={[st.line, { backgroundColor: ac.segOff }]} />
          <View style={[st.dot, st.dotNext]} />
        </View>
        <View style={st.labels}>
          <AT size={12} w={700} style={st.flex}>
            {steps[0]}
          </AT>
          <AT size={12} w={800} style={st.center}>
            {steps[1]}
          </AT>
          <AT size={12} w={600} color={ac.text2} style={st.end}>
            {steps[2]}
          </AT>
        </View>
      </View>
      <AT size={14} color={ac.text2} lh={1.35}>
        {note}
      </AT>
    </Card>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[title, sub, a11y, note].join('. ')} style={({ pressed }) => pressed && st.pressed}>
      {inner}
    </Pressable>
  ) : (
    inner
  );
}

const NameSub = ({ name, sub }: { name: string; sub: string }) => (
  <>
    <AT size={16} w={800} lh={1.25}>
      {name}
    </AT>
    <AT size={13} color={ac.text2} lh={1.35}>
      {sub}
    </AT>
  </>
);

/** A row that opens or closes a list in place. */
export function Toggle({ label, open, onPress, quiet }: { label: string; open: boolean; onPress: () => void; quiet?: boolean }) {
  const color = quiet ? ac.text2 : ac.navy;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" aria-expanded={open} accessibilityLabel={label} style={({ pressed }) => [st.toggle, quiet && st.quiet, pressed && st.pressed]}>
      <AT size={15} w={700} color={color} style={st.flex}>
        {label}
      </AT>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={color} />
    </Pressable>
  );
}

/** Navy circle with a team's initials. */
export const Crest = ({ text }: { text: string }) => (
  <View style={st.crest} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <AT size={14} w={800} color={ac.lime} maxFontSizeMultiplier={1.2}>
      {text}
    </AT>
  </View>
);

/** "Leave team?" style question, on a sheet: closes on Cancel, a tap outside and Android Back. One tap sends once. */
export type Confirm = { title: string; body: string; action: string; cancel?: string; danger?: boolean; run: () => Promise<unknown> | void };
export function ConfirmSheet({ ask, onClose }: { ask: Confirm | null; onClose: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  // Keep the words while the sheet slides away.
  const [shown, setShown] = useState<Confirm | null>(ask);
  if (ask && ask !== shown) setShown(ask);
  const go = async () => {
    if (!shown || busy) return;
    setBusy(true);
    try {
      await shown.run();
    } finally {
      setBusy(false);
      onClose();
    }
  };
  return (
    <BottomSheet visible={!!ask} onClose={busy ? () => {} : onClose} hideClose accessibilityLabel={shown?.title} swipeToClose={!busy}>
      <AT size={21} w={800} lh={1.3} accessibilityRole="header">
        {shown?.title ?? ''}
      </AT>
      <AT size={15} lh={1.4} color={ac.text2} style={st.body}>
        {shown?.body ?? ''}
      </AT>
      <View style={st.btns}>
        <Btn label={shown?.cancel ?? t('account.cancel')} kind="outline" onPress={onClose} disabled={busy} style={st.flex} />
        <Btn label={shown?.action ?? ''} kind={shown?.danger ? 'red' : 'navy'} onPress={go} busy={busy} style={st.flex} />
      </View>
    </BottomSheet>
  );
}

/** Shows a long list in parts. */
export function useParts<T>(list: T[], size = 20) {
  const [n, setN] = useState(size);
  return { shown: list.slice(0, n), more: list.length > n ? () => setN((x) => x + size) : null };
}
export function ShowMore({ more }: { more: (() => void) | null }) {
  const { t } = useT();
  return more ? <Btn label={t('account.more')} kind="tint" onPress={more} /> : null;
}

/** Runs one request at a time (no double taps), and says which row is busy. */
export function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const run = async (key: string, fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, run };
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  navy: { backgroundColor: ac.navy, borderRadius: 22, padding: 18 },
  nums: { flexDirection: 'row', paddingHorizontal: 8 },
  num: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  numLine: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.16)' },
  well: { borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  wellOff: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: ac.radioOff },
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { backgroundColor: ac.tint, marginHorizontal: -14, paddingHorizontal: 14 },
  main: { flex: 1, minWidth: 0, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  pressed: { opacity: 0.75 },
  body: { marginTop: 6, marginBottom: 18 },
  btns: { flexDirection: 'row', gap: 10 },
  mt2: { marginTop: 2 },
  mt6: { marginTop: 6 },
  next: { backgroundColor: ac.navy, borderRadius: 24, padding: 18, gap: 14 },
  nextTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  date: { width: 72, borderRadius: 16, backgroundColor: ac.lime, alignItems: 'center', paddingVertical: 8 },
  inRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  inPill: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, borderRadius: 15, paddingHorizontal: 12, backgroundColor: 'rgba(215,255,0,0.16)' },
  action: { borderWidth: 2, borderColor: ac.red, gap: 12 },
  actionTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  waiting: { gap: 12 },
  waitTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  steps: { gap: 6 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { flex: 1, height: 4, borderRadius: 2 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: ac.navy },
  dotNow: { backgroundColor: ac.lime, borderWidth: 3, borderColor: ac.navy },
  dotNext: { backgroundColor: ac.white, borderWidth: 3, borderColor: ac.segOff },
  labels: { flexDirection: 'row', gap: 6 },
  end: { flex: 1, minWidth: 0, textAlign: 'right' },
  toggle: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  quiet: { paddingHorizontal: 4 },
  crest: { width: 44, height: 44, borderRadius: 22, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
