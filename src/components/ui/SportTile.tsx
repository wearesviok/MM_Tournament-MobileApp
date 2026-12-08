import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Sport } from '@/data/types';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SportIcon } from './SportIcon';
import { Text } from './Text';
import { useSelectAnim } from './useSelectAnim';

const OFF = { bg: colors.blueTint, border: colors.line };
const ON = { bg: colors.lime, border: colors.lime };

export const SPORT_TILE = { gap: 10 } as const;
/** Item width (box + label); ~5.3 visible so the row reads as scrollable. */
export const sportTileWidth = (screenW: number) => Math.max(66, Math.floor((screenW - 14 - 5 * SPORT_TILE.gap) / 5.3));

type Props =
  | { kind: 'sport'; width: number; sport: Sport; label: string; selected: boolean; hint: string; onPress: (s: Sport) => void; onDark?: boolean }
  | { kind: 'more'; width: number; label: string; hint: string; onPress: () => void; onDark?: boolean };

/**
 * Explore sports item (reference design): rounded-square pale-lavender box
 * with a navy sport icon and a bold navy label underneath. Selected sport =
 * Neon Lime box with a Deep Navy icon (fades in with a small pop); only one
 * sport is lime at a time. "More sports" is a plain box with "•••" so lime
 * always means "selected".
 */
export const SportTile = memo(function SportTile(p: Props) {
  const selected = p.kind === 'sport' && p.selected;
  const box = Math.min(62, p.width - 4);
  const anim = useSelectAnim(selected, OFF, ON);
  return (
    <PressableScale
      onPress={() => (p.kind === 'sport' ? p.onPress(p.sport) : p.onPress())}
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityState={p.kind === 'sport' ? { selected } : undefined}
      accessibilityLabel={p.label}
      accessibilityHint={p.hint}
      style={[styles.item, { width: p.kind === 'more' ? p.width + 16 : p.width }]}
    >
      <Animated.View style={[styles.box, { width: box, height: box, borderRadius: box * 0.3 }, anim]}>
        {p.kind === 'sport' ? <SportIcon sport={p.sport} size={26} color={selected ? 'blue' : 'ink'} /> : <Ionicons name="ellipsis-horizontal" size={26} color={colors.ink} />}
      </Animated.View>
      <Text
        variant="v2BodyBold"
        color={p.onDark ? (selected ? 'lime' : 'onBlue') : selected ? 'blue' : 'ink'}
        align="center"
        numberOfLines={1}
        style={styles.label}
        maxFontSizeMultiplier={1.2}
      >
        {p.label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  item: { alignItems: 'center', gap: 8 },
  box: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  label: { fontSize: 12, lineHeight: 16 },
});
