import { Platform, Pressable, StyleSheet, Text as RNText, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { STAT_IDS, statTappable, type StatId } from '@/account/model';
import { useT } from '@/i18n';
import { useFontsReady } from '@/state/fontsReady';
import { ac, fontFamily } from '@/theme';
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

export type StatValues = Record<StatId, number | null>;

/**
 * The four stat cards, two rows of two. Navy and raised; only while one is pressed it turns lime and looks pushed in,
 * then its page opens. A card that is not tappable yet looks the same and never turns lime.
 */
export function StatCards({ values, onOpen }: { values: StatValues; onOpen: (id: StatId) => void }) {
  const { t } = useT();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 375;
  // Very large phone text: one card per row instead of wrapping or cutting the name off.
  const single = fontScale > 1.3;
  return (
    <View style={[st.grid, single && st.single]} accessibilityLabel={t('account.statsA11y')}>
      {STAT_IDS.map((id) => (
        <StatCard key={id} id={id} value={values[id]} narrow={narrow} single={single} tappable={statTappable(id)} onPress={() => onOpen(id)} />
      ))}
    </View>
  );
}

function StatCard({
  id,
  value,
  narrow,
  single,
  tappable,
  onPress,
}: {
  id: StatId;
  value: number | null;
  narrow: boolean;
  single: boolean;
  tappable: boolean;
  onPress: () => void;
}) {
  const { t } = useT();
  const fonts = useFontsReady();
  const shown = useCountUp(value ?? 0);
  const name = t(`account.stat.${id}`);
  const text = value === null ? '–' : id === 'winRate' ? `${shown}%` : String(shown);
  const spoken = value === null ? t('account.noValue') : id === 'winRate' ? `${value}%` : String(value);
  const label = t('account.statA11y', { name, value: spoken });
  const body = (on: boolean) => {
    const fg = on ? ac.navy : ac.white;
    return (
      <>
        <Svg width={21} height={21} viewBox="0 0 24 24" fill="none" style={st.icon}>
          <Path d={ICON[id]} stroke={fg} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <RNText
          numberOfLines={1}
          maxFontSizeMultiplier={single ? 2 : 1.15}
          style={[st.name, { color: fg, fontSize: narrow ? 13.5 : 14.5 }, fonts ? { fontFamily: fontFamily.display } : { fontWeight: '700' }]}
        >
          {name}
        </RNText>
        <RNText
          numberOfLines={1}
          maxFontSizeMultiplier={single ? 2 : 1.15}
          style={[st.num, { color: on ? ac.navy : ac.lime, fontSize: narrow ? 24 : 29 }, fonts ? { fontFamily: fontFamily.displayHeavy } : { fontWeight: '800' }]}
        >
          {text}
        </RNText>
      </>
    );
  };
  const cell = [st.cell, single && st.cellSingle];
  if (!tappable) {
    return (
      <View style={cell} accessible accessibilityLabel={label}>
        <View style={[st.card, { boxShadow: RAISED }]}>{body(false)}</View>
      </View>
    );
  }
  return (
    <View style={cell}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [st.card, pressed ? st.pressed : null, { boxShadow: pressed ? PRESSED : RAISED }]}
      >
        {({ pressed }) => body(pressed)}
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  single: { flexDirection: 'column' },
  // Two equal columns with a 12 pt gap.
  cell: { flexBasis: '45%', flexGrow: 1 },
  cellSingle: { flexBasis: 'auto' },
  card: { minHeight: 60, borderRadius: 18, backgroundColor: ac.navy, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' },
  pressed: { backgroundColor: ac.lime },
  icon: { marginRight: 7 },
  name: { flex: 1, minWidth: 0 },
  num: { lineHeight: 34, marginLeft: 4 },
});
