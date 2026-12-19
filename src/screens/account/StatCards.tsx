import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { STAT_IDS, statTappable, type StatId } from '@/account/model';
import { useT } from '@/i18n';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { useCountUp } from './useCountUp';

/** Line icons from the board (trophy, two people, rising bars with an arrow, medal with a star), 21 pt. */
const ICON: Record<StatId, string> = {
  tournaments: 'M7 3.5h10v6.2a5 5 0 0 1-10 0zM7 5.5H3.2v1.6a3.8 3.8 0 0 0 4.1 3.8M17 5.5h3.8v1.6a3.8 3.8 0 0 1-4.1 3.8M12 14.7v2.8M8 20.8c0-2 1.3-3.3 4-3.3s4 1.3 4 3.3z',
  challenges:
    'M5 9.5a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0-5.8 0M1.8 19.5c0-3.4 2.4-6 6.1-6s6.1 2.6 6.1 6M13.6 6.6a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0-5.8 0M13.6 11.6c.9-.6 1.9-.9 3-.9 3.4 0 5.6 2.4 5.6 5.7',
  winRate: 'M4 20.5v-4M9 20.5v-6M14 20.5v-8M19 20.5V10M3.5 12.2c6 0 10.5-2.2 14.3-7.2M13.7 4.3l4.6-.3.4 4.6',
  awards: 'M8.8 9.8L4.5 3h15l-4.3 6.8M9.5 3l2.8 5M14.6 3l-2 4.2M6.5 15a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M12 12.7l.8 1.5 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2z',
};

// Older Android versions cannot draw inner shadows: keep the flat navy card with the outer shadow there.
const innerShadows = Platform.OS !== 'android' || Number(Platform.Version) >= 29;
const RAISED = innerShadows ? ac.statRaised : ac.statRaisedOuter;
const PRESSED = innerShadows ? ac.statPressed : ac.statPressedOuter;

const LABEL = '#C3CBE0'; // 11:1 on the navy card
/** The navy cards are as tall as the closed white cards below them (ExpandCard: 76 pt and its border). */
const HEIGHT = 78;
/** Name in the white cards' title style, a little smaller where the phone is too narrow for "My Tournaments". */
const nameSize = (width: number) => (width < 340 ? 15 : width < 375 ? 17 : 18);

function LineIcon({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path d={d} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Navy and raised; only while pressed it turns lime and looks pushed in. Without onPress it never does. */
function NavyCard({ label, onPress, wide, children }: { label: string; onPress?: () => void; wide?: boolean; children: (fg: string, num: string) => ReactNode }) {
  const shape = [st.card, wide && st.wide];
  if (!onPress) {
    return (
      <View style={[shape, { boxShadow: RAISED }]} accessible accessibilityLabel={label}>
        {children(ac.white, ac.lime)}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [shape, pressed && st.pressed, { boxShadow: pressed ? PRESSED : RAISED }]}
    >
      {({ pressed }) => (pressed ? children(ac.navy, ac.navy) : children(ac.white, ac.lime))}
    </Pressable>
  );
}

/** Full-width navy card with a small label before its number: My Organisation. */
export function NavyLinkCard({ icon, name, label, value, onPress }: { icon: string; name: string; label: string; value: number; onPress: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const max = fontScale > 1.3 ? 1.3 : 1.15;
  return (
    <NavyCard wide label={`${name}. ${label} ${value}`} onPress={onPress}>
      {(fg, num) => (
        <>
          <LineIcon d={icon} color={fg} />
          <AT size={nameSize(width)} w={800} lh={1.2} color={fg} numberOfLines={1} maxFontSizeMultiplier={max} style={st.wideName}>
            {name}
          </AT>
          <AT size={13} color={fg === ac.white ? LABEL : fg} numberOfLines={1} maxFontSizeMultiplier={max}>
            {label}
          </AT>
          <AT size={29} w={800} condensed color={num} numberOfLines={1} maxFontSizeMultiplier={max} lh={1.17}>
            {String(value)}
          </AT>
        </>
      )}
    </NavyCard>
  );
}

export type StatValues = Record<StatId, number | null>;

/** The four stat cards, two rows of two: icon and number on top, the name on one line below. A tap opens the stat's page. */
export function StatCards({ values, onOpen }: { values: StatValues; onOpen: (id: StatId) => void }) {
  const { t } = useT();
  const { fontScale } = useWindowDimensions();
  // Very large phone text: one card per row instead of wrapping or cutting the name off.
  const single = fontScale > 1.3;
  return (
    <View style={[st.grid, single && st.single]} accessibilityLabel={t('account.statsA11y')}>
      {STAT_IDS.map((id) => (
        <View key={id} style={[st.cell, single && st.cellSingle]}>
          <StatCard id={id} value={values[id]} single={single} onPress={statTappable(id) ? () => onOpen(id) : undefined} />
        </View>
      ))}
    </View>
  );
}

function StatCard({ id, value, single, onPress }: { id: StatId; value: number | null; single: boolean; onPress?: () => void }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const shown = useCountUp(value ?? 0);
  const name = t(`account.stat.${id}`);
  const text = value === null ? '–' : id === 'winRate' ? `${shown}%` : String(shown);
  const spoken = value === null ? t('account.noValue') : id === 'winRate' ? `${value}%` : String(value);
  const max = single ? 2 : 1.1;
  return (
    <NavyCard label={t('account.statA11y', { name, value: spoken })} onPress={onPress}>
      {(fg, num) => (
        <>
          <View style={st.top}>
            <LineIcon d={ICON[id]} color={fg} />
            <AT size={29} w={800} condensed color={num} numberOfLines={1} maxFontSizeMultiplier={max} lh={1.17}>
              {text}
            </AT>
          </View>
          <AT size={nameSize(width)} w={800} lh={1.2} color={fg} numberOfLines={1} maxFontSizeMultiplier={max}>
            {name}
          </AT>
        </>
      )}
    </NavyCard>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  single: { flexDirection: 'column' },
  // Two equal columns with a 12 pt gap.
  cell: { flexBasis: '45%', flexGrow: 1 },
  cellSingle: { flexBasis: 'auto' },
  card: { minHeight: HEIGHT, borderRadius: 18, backgroundColor: ac.navy, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', gap: 2 },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 7 },
  pressed: { backgroundColor: ac.lime },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wideName: { flex: 1, minWidth: 0 },
});
