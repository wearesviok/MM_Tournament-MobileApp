import { memo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Sport } from '@/data/types';
import { palette } from '@/theme';
import { SportIcon } from '../ui/SportIcon';

/**
 * Generated banner art (no photos needed, works offline): a top-down playing
 * surface for the sport in faint white lines on navy, with a lime accent.
 * Phase 2 can replace this with organiser-uploaded banners.
 */
export const SportArt = memo(function SportArt({
  sport,
  style,
  seed = 0,
  iconSize = 44,
}: {
  sport: Sport;
  style?: ViewStyle;
  seed?: number;
  iconSize?: number;
}) {
  const line = 'rgba(255,255,255,0.14)';
  const flip = seed % 2 === 1;
  return (
    <View style={[styles.wrap, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={palette.navy700} />
            <Stop offset="1" stopColor={palette.navy900} />
          </LinearGradient>
        </Defs>
        <Rect width="320" height="160" fill="url(#bg)" />
        <G transform={flip ? 'translate(320,0) scale(-1,1)' : undefined}>
          {sport === 'football' && (
            <G stroke={line} strokeWidth={2} fill="none">
              <Rect x="-20" y="12" width="360" height="136" rx="3" />
              <Line x1="160" y1="12" x2="160" y2="148" />
              <Circle cx="160" cy="80" r="34" />
              <Rect x="-20" y="42" width="70" height="76" />
              <Rect x="270" y="42" width="70" height="76" />
            </G>
          )}
          {sport === 'cricket' && (
            <G stroke={line} strokeWidth={2} fill="none">
              <Circle cx="160" cy="80" r="150" />
              <Circle cx="160" cy="80" r="78" />
              <Rect x="146" y="40" width="28" height="80" fill="rgba(255,255,255,0.06)" />
              <Line x1="140" y1="52" x2="180" y2="52" />
              <Line x1="140" y1="108" x2="180" y2="108" />
            </G>
          )}
          {(sport === 'badminton' || sport === 'pickleball') && (
            <G stroke={line} strokeWidth={2} fill="none">
              <Rect x="40" y="16" width="240" height="128" />
              <Line x1="160" y1="16" x2="160" y2="144" strokeWidth={3} />
              <Line x1={sport === 'pickleball' ? 128 : 136} y1="16" x2={sport === 'pickleball' ? 128 : 136} y2="144" />
              <Line x1={sport === 'pickleball' ? 192 : 184} y1="16" x2={sport === 'pickleball' ? 192 : 184} y2="144" />
              <Line x1="40" y1="80" x2={sport === 'pickleball' ? 128 : 136} y2="80" />
              <Line x1={sport === 'pickleball' ? 192 : 184} y1="80" x2="280" y2="80" />
              {sport === 'badminton' && <Rect x="40" y="26" width="240" height="108" />}
            </G>
          )}
          {(sport === 'basketball' || sport === 'volleyball' || sport === 'swimming' || sport === 'athletics' || sport === 'cycling') && (
            <G stroke={line} strokeWidth={2} fill="none">
              {[30, 58, 86, 114, 142].map((y) => (
                <Line key={y} x1="-10" y1={y} x2="330" y2={y} />
              ))}
            </G>
          )}
          {/* lime speed accent */}
          <Path d="M218 160 L262 0 H282 L238 160 Z" fill={palette.lime500} opacity={0.9} />
          <Path d="M250 160 L294 0 H300 L256 160 Z" fill={palette.lime500} opacity={0.35} />
        </G>
      </Svg>
      <View style={[styles.icon, flip ? styles.iconRight : styles.iconLeft]}>
        <SportIcon sport={sport} size={iconSize} color="onNavySecondary" />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: palette.navy900 },
  icon: { position: 'absolute', bottom: 12, opacity: 0.9 },
  iconLeft: { left: 14 },
  iconRight: { right: 14 },
});
