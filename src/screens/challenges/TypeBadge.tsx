import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { ChallengeCategory } from '@/services/teamChallenges';
import { ch } from '@/theme';

/**
 * Challenge type icons (Team = two people, Player = one person, Open = globe, Fitness = pulse) in a
 * lime ring, no fill. One component for "Start a challenge" and the My challenges type block.
 * Drawn as SVG so the stroke width is exact (icon fonts can't set it).
 */
export function TypeIcon({ type, size, stroke, color = ch.neon }: { type: ChallengeCategory; size: number; stroke: number; color?: string }) {
  const p = { stroke: color, strokeWidth: stroke * (24 / size), fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {type === 'team' && (
        <>
          <Circle cx={9} cy={8} r={3.2} {...p} />
          <Path d="M2.5 19.5c0-3.5 2.9-5.4 6.5-5.4s6.5 1.9 6.5 5.4" {...p} />
          <Circle cx={16.8} cy={8.6} r={2.6} {...p} />
          <Path d="M17 14.2c2.7.1 4.5 1.8 4.5 4.6" {...p} />
        </>
      )}
      {type === 'player' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4.5 20.5c0-4 3.3-6.3 7.5-6.3s7.5 2.3 7.5 6.3" {...p} />
        </>
      )}
      {type === 'open' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M3 12h18M12 3c2.4 2.6 3.7 5.6 3.7 9s-1.3 6.4-3.7 9c-2.4-2.6-3.7-5.6-3.7-9S9.6 5.6 12 3z" {...p} />
        </>
      )}
      {type === 'fitness' && <Path d="M2.5 12h4.2l2.6-6.5 5 13 2.6-6.5h4.6" {...p} />}
    </Svg>
  );
}

/** Ring + icon (lime by default). `ring` px circle, `icon` px glyph, `stroke` px line width; optional `fill` and `shadow`. */
export function TypeBadge({
  type,
  ring,
  icon,
  stroke,
  color = ch.neon,
  fill,
  shadow,
}: {
  type: ChallengeCategory;
  ring: number;
  icon: number;
  stroke: number;
  color?: string;
  fill?: string;
  shadow?: string;
}) {
  return (
    <View style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2, borderColor: color, backgroundColor: fill, boxShadow: shadow }]}>
      <TypeIcon type={type} size={icon} stroke={stroke} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
