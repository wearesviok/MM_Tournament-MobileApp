import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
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
};

/**
 * Photo filling its parent under a Deep Blue gradient that darkens toward
 * the bottom (where text sits). Without a photo: solid Deep Blue.
 * `stops` = [top, middle, bottom] overlay opacities.
 */
export function PhotoBackdrop({ photo, stops = [0.35, 0.45, 0.9], leftShade = 0.55 }: { photo?: number; stops?: [number, number, number]; leftShade?: number }) {
  const has = photo !== undefined;
  return (
    <>
      {has && <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={150} />}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="pv" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.blueDeep} stopOpacity={has ? stops[0] : 1} />
            <Stop offset="0.5" stopColor={colors.blueDeep} stopOpacity={has ? stops[1] : 1} />
            <Stop offset="1" stopColor={colors.blueDeep} stopOpacity={has ? stops[2] : 1} />
          </LinearGradient>
          <LinearGradient id="ph" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.blueDeep} stopOpacity={leftShade} />
            <Stop offset="0.7" stopColor={colors.blueDeep} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#pv)" />
        {leftShade > 0 && <Rect x="0" y="0" width="100%" height="100%" fill="url(#ph)" />}
      </Svg>
    </>
  );
}
