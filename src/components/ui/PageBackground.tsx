import { useId } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { lv } from '@/theme';

/**
 * Main-tab page background (Home, Tournaments, Challenges): white fading to a
 * faint cool white, top → bottom, fixed behind the scrolling content.
 */
export function PageBackground() {
  const { width, height } = useWindowDimensions();
  // Gradient ids are global on web: one per instance.
  const id = `pageBg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lv.pageTop} />
          <Stop offset="1" stopColor={lv.pageBottom} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}
