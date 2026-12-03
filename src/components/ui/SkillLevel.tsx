import { StyleSheet, View } from 'react-native';
import { ob } from '@/theme';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';

/**
 * The four skill levels and their fixed colours. Use these everywhere a level
 * appears (onboarding sheet, sports tiles, Passport, Profile).
 */
export const SKILL_LEVELS: { id: SkillLevel; label: string; bars: number; bg: string; fg: string; bar: string }[] = [
  { id: 'beginner', label: 'Beginner', bars: 1, bg: ob.paleLime, fg: ob.ink, bar: ob.ink },
  { id: 'intermediate', label: 'Intermediate', bars: 2, bg: ob.lime, fg: ob.ink, bar: ob.ink },
  { id: 'advanced', label: 'Advanced', bars: 3, bg: ob.blue, fg: ob.white, bar: ob.lime },
  { id: 'professional', label: 'Professional', bars: 4, bg: ob.deep, fg: ob.lime, bar: ob.lime },
];

export const skillLevel = (id: SkillLevel) => SKILL_LEVELS.find((l) => l.id === id)!;

const HEIGHTS = [5, 9, 13, 16];

/** Four rising signal bars; the first `filled` are solid, the rest at 22% opacity. */
export function LevelBars({ filled, color, scale = 1 }: { filled: number; color: string; scale?: number }) {
  return (
    <View style={[styles.row, { gap: 2 * scale, height: 16 * scale }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {HEIGHTS.map((h, i) => (
        <View key={h} style={{ width: 4 * scale, height: h * scale, borderRadius: 1.5 * scale, backgroundColor: color, opacity: i < filled ? 1 : 0.22 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
});
