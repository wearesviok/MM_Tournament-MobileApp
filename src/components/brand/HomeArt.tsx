import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Line, Path, Polygon, Stop } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { colors } from '@/theme';

/**
 * Home illustrations (vector, offline, no reused people art).
 * Each action-card art is a 92 × 92 composition anchored bottom-right; the
 * card clips it with its radius.
 */

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

const SIZE = 92;

function Blob({ tone = 'lime' }: { tone?: 'lime' | 'navy' }) {
  return (
    <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
      <Circle cx={SIZE * 0.62} cy={SIZE * 0.66} r={SIZE * 0.5} fill={tone === 'lime' ? colors.lime : colors.navy} />
      <Circle cx={SIZE * 0.62} cy={SIZE * 0.66} r={SIZE * 0.5} fill="none" stroke={colors.navy} strokeOpacity={0.08} strokeWidth={10} />
    </Svg>
  );
}

function Glyph({ name, size, color, style }: { name: React.ComponentProps<typeof MaterialCommunityIcons>['name']; size: number; color: string; style: object }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} style={[styles.abs, style]} />;
}

export const ActionArt = memo(function ActionArt({ kind }: { kind: ActionArtKind }) {
  return (
    <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Blob />
      {kind === 'join' && (
        <>
          {/* racket + basketball + rugby ball */}
          <Glyph name="badminton" size={40} color={colors.navy} style={{ right: 34, bottom: 30, transform: [{ rotate: '-18deg' }] }} />
          <Glyph name="basketball" size={30} color={colors.navy} style={{ right: 8, bottom: 40 }} />
          <Glyph name="rugby" size={28} color={colors.navy} style={{ right: 12, bottom: 8, transform: [{ rotate: '25deg' }] }} />
        </>
      )}
      {kind === 'challenge' && (
        <>
          {/* crossed bats + VS */}
          <Glyph name="cricket" size={42} color={colors.navy} style={{ right: 30, bottom: 18, transform: [{ rotate: '-30deg' }] }} />
          <Glyph name="cricket" size={42} color={colors.navy} style={{ right: 6, bottom: 18, transform: [{ scaleX: -1 }, { rotate: '-30deg' }] }} />
          <View style={[styles.abs, styles.vs]}>
            <Text variant="sectionDisplay" color="lime" style={styles.vsText} maxFontSizeMultiplier={1}>
              VS
            </Text>
          </View>
        </>
      )}
      {kind === 'players' && (
        <>
          {/* player + magnifier */}
          <Glyph name="account" size={50} color={colors.navy} style={{ right: 22, bottom: 6 }} />
          <View style={[styles.abs, styles.lens]}>
            <MaterialCommunityIcons name="magnify" size={34} color={colors.navy} />
          </View>
        </>
      )}
      {kind === 'organise' && (
        <>
          {/* clipboard + trophy */}
          <Glyph name="clipboard-text-outline" size={46} color={colors.navy} style={{ right: 30, bottom: 12, transform: [{ rotate: '-8deg' }] }} />
          <View style={[styles.abs, styles.trophy]}>
            <MaterialCommunityIcons name="trophy-variant" size={26} color={colors.lime} />
          </View>
        </>
      )}
    </View>
  );
});

/**
 * 3D football pitch with a ball, 120 × 100, for the lime Clubs banner.
 * Drawn in navy with white markings so it reads on lime.
 */
export const PitchArt = memo(function PitchArt({ width = 120, height = 100 }: { width?: number; height?: number }) {
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={width} height={height} viewBox="0 0 120 100">
      <Defs>
        <LinearGradient id="pitchTop" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1C3A7A" />
          <Stop offset="1" stopColor={colors.navy} />
        </LinearGradient>
      </Defs>
      {/* slab sides (depth) */}
      <Polygon points="6,62 60,88 60,96 6,70" fill="#05112E" />
      <Polygon points="60,88 116,58 116,66 60,96" fill="#0B1A3F" />
      {/* pitch surface */}
      <Polygon points="6,62 62,34 116,58 60,88" fill="url(#pitchTop)" />
      {/* markings */}
      <Polygon points="12,62 62,38 110,58 60,84" fill="none" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={1.2} />
      <Line x1="36" y1="50" x2="86" y2="72" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={1.2} />
      <Ellipse cx="61" cy="61" rx="11" ry="5.5" fill="none" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={1.2} />
      <Polygon points="20,58 30,53 40,58 30,63" fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1} />
      <Polygon points="82,62 92,57 102,62 92,67" fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1} />
      {/* ball shadow + ball */}
      <Ellipse cx="72" cy="48" rx="9" ry="3.5" fill="#000000" opacity={0.25} />
      <Circle cx="72" cy="30" r="14" fill="#FFFFFF" />
      <Path d="M72 23 L78 27 L76 34 L68 34 L66 27 Z" fill={colors.navy} />
      <Path d="M72 16 L72 23 M78 27 L85 25 M76 34 L81 40 M68 34 L63 40 M66 27 L59 25" stroke={colors.navy} strokeWidth={1.4} />
      <Circle cx="72" cy="30" r="14" fill="none" stroke={colors.navy} strokeOpacity={0.2} strokeWidth={1} />
    </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  art: { width: SIZE, height: SIZE },
  abs: { position: 'absolute' },
  vs: { right: 24, bottom: 4, paddingHorizontal: 6, height: 22, borderRadius: 6, backgroundColor: colors.navy, justifyContent: 'center', transform: [{ skewX: '-10deg' }] },
  vsText: { fontSize: 15, lineHeight: 18 },
  lens: { right: 4, bottom: 34, width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  trophy: { right: 8, bottom: 40, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
});
