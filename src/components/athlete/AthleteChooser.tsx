import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors, ob, spacing, touch } from '@/theme';
import { AthleteFigure, type AthleteHandle } from './AthleteFigure';
import type { Kit } from './kits';
import { athleteById, athletesFor, type AthleteLook } from './looks';

const COLS = 4;
const GAP = 12;
const PREVIEW_H = 300;
const PREVIEW_FIGURE_W = 140;

type Props = {
  selected: string;
  onSelect: (id: string) => void;
  kit: Kit;
  /** Characters of this gender come first. */
  gender: string | null;
  /** Page padding on each side (to size the grid). */
  side: number;
  /** 'dark' on the blue onboarding screens, 'light' on white app screens. */
  tone: 'dark' | 'light';
  /** Screen is visible: the preview idles and plays moves. */
  active: boolean;
};

/** Live preview (tap for a move) above a grid of the default characters, all in the player's kit. */
export function AthleteChooser({ selected, onSelect, kit, gender, side, tone, active }: Props) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const look = athleteById(selected, gender);
  const preview = useRef<AthleteHandle>(null);
  const dark = tone === 'dark';
  const card = dark ? ob.deep : colors.blue;
  const tile = Math.floor((width - side * 2 - GAP * (COLS - 1)) / COLS);
  const previewW = width - side * 2;

  // Each new pick says hello.
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => preview.current?.play('wave'), 300);
    return () => clearTimeout(id);
  }, [selected, active]);

  return (
    <View style={styles.wrap}>
      <PressableScale
        style={[styles.preview, { backgroundColor: card }]}
        pressedScale={0.99}
        onPress={() => preview.current?.play()}
        accessibilityRole="button"
        accessibilityLabel={t('athlete.previewA11y', { name: look.name, kit: kit.label })}
      >
        <Svg style={StyleSheet.absoluteFill} width={previewW} height={PREVIEW_H} pointerEvents="none">
          <Polygon points={`0,${PREVIEW_H * 0.78} ${previewW},${PREVIEW_H * 0.38} ${previewW},${PREVIEW_H * 0.6} 0,${PREVIEW_H}`} fill={colors.onNavy} opacity={0.06} />
        </Svg>
        <View style={styles.previewText}>
          <Text variant="v2Headline" color="lime" numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {look.name}
          </Text>
          <View style={styles.kitTag}>
            <Text variant="v2SmallBold" color="onNavy" numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {kit.label}
            </Text>
          </View>
        </View>
        <View style={styles.previewFigure} pointerEvents="none">
          <AthleteFigure ref={preview} look={look} kit={kit} width={PREVIEW_FIGURE_W} animate={active} />
        </View>
      </PressableScale>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {athletesFor(gender).map((a) => (
          <Option key={a.id} look={a} kit={kit} size={tile} card={card} dark={dark} selected={a.id === look.id} onPress={() => onSelect(a.id)} />
        ))}
      </View>
    </View>
  );
}

/** Head-and-shoulders thumbnail; lime ring when selected. */
function Option({ look, kit, size, card, dark, selected, onPress }: { look: AthleteLook; kit: Kit; size: number; card: string; dark: boolean; selected: boolean; onPress: () => void }) {
  // Show the top ~115 pt of the 160 × 320 figure, centred on the face.
  const s = size / 115;
  return (
    <PressableScale onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={look.name} style={[styles.option, { width: size }]}>
      <View style={[styles.bust, { width: size, height: size, borderRadius: size / 2, backgroundColor: card }, selected && styles.bustOn]}>
        <View style={{ position: 'absolute', left: size / 2 - 80 * s, top: size / 2 - 62 * s }}>
          <AthleteFigure look={look} kit={kit} width={160 * s} animate={false} />
        </View>
      </View>
      <Text variant="v2SmallBold" color={dark ? (selected ? 'lime' : 'onNavy') : selected ? 'navy' : 'textSecondary'} numberOfLines={1}>
        {look.name}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  preview: { height: PREVIEW_H, borderRadius: 24, overflow: 'hidden' },
  previewText: { position: 'absolute', top: spacing.lg, left: spacing.lg, right: spacing.lg, alignItems: 'flex-start', gap: spacing.xs },
  kitTag: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  previewFigure: { position: 'absolute', left: 0, right: 0, bottom: 4, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  option: { alignItems: 'center', gap: spacing.xs, minHeight: touch.min },
  bust: { overflow: 'hidden', borderWidth: 3, borderColor: 'transparent' },
  bustOn: { borderColor: colors.lime },
});
