import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Sport } from '@/data/types';
import { colors } from '@/theme';

/**
 * Design-phase photos, one per sport (Unsplash, see assets/photos/CREDITS.md).
 * Phase 2: use the match / tournament / venue photo URL from the API.
 */
export const SPORT_PHOTO: Partial<Record<Sport, number>> = {
  cricket: require('../../../assets/photos/live-cricket.jpg') as number,
  football: require('../../../assets/photos/live-football.jpg') as number,
  badminton: require('../../../assets/photos/live-badminton.jpg') as number,
  pickleball: require('../../../assets/photos/live-pickleball.jpg') as number,
  volleyball: require('../../../assets/photos/live-volleyball.jpg') as number,
};

/**
 * Photo filling its parent under a Deep Blue gradient that darkens toward
 * the bottom (where text sits). Without a photo: solid Deep Blue.
 * `stops` = [top, middle, bottom] overlay opacities.
 */
export function PhotoBackdrop({
  photo,
  stops = [0.35, 0.45, 0.9],
  leftShade = 0.55,
  tint = colors.blueDeep,
}: {
  photo?: number;
  stops?: [number, number, number];
  leftShade?: number;
  /** Overlay colour (default Deep Blue; live cards use Dark Navy). */
  tint?: string;
}) {
  const has = photo !== undefined;
  // Gradient ids are global on web: make them unique per tint.
  const k = tint.replace(/[^a-z0-9]/gi, '');
  return (
    <>
      {has && <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={150} />}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`pv${k}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={tint} stopOpacity={has ? stops[0] : 1} />
              <Stop offset="0.5" stopColor={tint} stopOpacity={has ? stops[1] : 1} />
              <Stop offset="1" stopColor={tint} stopOpacity={has ? stops[2] : 1} />
            </LinearGradient>
            <LinearGradient id={`ph${k}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={tint} stopOpacity={leftShade} />
              <Stop offset="0.7" stopColor={tint} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#pv${k})`} />
          {leftShade > 0 && <Rect x="0" y="0" width="100%" height="100%" fill={`url(#ph${k})`} />}
        </Svg>
      </View>
    </>
  );
}
