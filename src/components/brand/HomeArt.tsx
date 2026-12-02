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

/** 80 pt lime disc + 7 pt ring; the card places it at −16/−16 so the corner clips it. */
export const ART_DISC = 80;
export const ART_RING = 7;
const OUTER = ART_DISC + ART_RING * 2;

type MCI = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** One "3D" style for every card: a soft drop-shadow copy under each navy glyph. */
function Glyph3D({ name, size, color = colors.navy, style }: { name: MCI; size: number; color?: string; style: object }) {
  return (
    <View style={[styles.abs, style]}>
      <MaterialCommunityIcons name={name} size={size} color="rgba(8,27,69,0.22)" style={styles.shadow} />
      <MaterialCommunityIcons name={name} size={size} color={color} />
    </View>
  );
}

export const ActionArt = memo(function ActionArt({ kind }: { kind: ActionArtKind }) {
  // Glyphs sit in the visible (top-left) part of the disc; the rest is clipped.
  return (
    <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.ring}>
        <View style={styles.disc} />
      </View>
      {kind === 'join' && <Glyph3D name="trophy" size={36} style={{ left: 18, top: 14 }} />}
      {kind === 'challenge' && (
        <>
          <Glyph3D name="cricket" size={30} style={{ left: 12, top: 14, transform: [{ rotate: '-20deg' }] }} />
          <Glyph3D name="cricket" size={30} style={{ left: 28, top: 14, transform: [{ scaleX: -1 }, { rotate: '-20deg' }] }} />
          <View style={[styles.abs, styles.vs]}>
            <Text variant="microBold" color="lime" maxFontSizeMultiplier={1}>
              VS
            </Text>
          </View>
        </>
      )}
      {kind === 'players' && (
        <>
          <Glyph3D name="account" size={34} style={{ left: 12, top: 14 }} />
          <Glyph3D name="magnify" size={24} style={{ left: 36, top: 30 }} />
        </>
      )}
      {kind === 'organise' && (
        <>
          <Glyph3D name="clipboard-text-outline" size={32} style={{ left: 12, top: 14 }} />
          <View style={[styles.abs, styles.badge]}>
            <MaterialCommunityIcons name="trophy-variant" size={14} color={colors.lime} />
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
  art: { width: OUTER, height: OUTER },
  abs: { position: 'absolute' },
  ring: { width: OUTER, height: OUTER, borderRadius: OUTER / 2, backgroundColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center' },
  disc: { width: ART_DISC, height: ART_DISC, borderRadius: ART_DISC / 2, backgroundColor: colors.lime },
  shadow: { position: 'absolute', left: 2, top: 2 },
  vs: { left: 26, top: 46, paddingHorizontal: 5, height: 16, borderRadius: 4, backgroundColor: colors.navy, justifyContent: 'center' },
  badge: { left: 34, top: 36, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.lime },
});
