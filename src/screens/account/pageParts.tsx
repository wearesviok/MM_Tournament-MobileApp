import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Btn, Divider } from './kit';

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
});
