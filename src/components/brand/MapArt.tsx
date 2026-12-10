import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';

/**
 * Static map placeholder (phase 2: real static map tile for the ground).
 * Light, low-contrast streets + water + a navy pin, so it reads as "map".
 */
export const MapArt = memo(function MapArt({ seed = 0, style }: { seed?: number; style?: ViewStyle }) {
  const o = (seed * 37) % 60;
  return (
    <View style={[styles.wrap, style]} accessibilityElementsHidden importantForAccessibility="no">
      <Svg width="100%" height="100%" viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice">
        <Rect width="240" height="120" fill="#EEF2F8" />
        <Path d={`M${-20 + o} 120 C ${40 + o} 80, ${60 + o} 60, ${20 + o} 0 L ${-20 + o} 0 Z`} fill="#D6E6F5" />
        <Rect x={150 - o / 2} y="62" width="46" height="30" rx="4" fill="#DDEFE2" />
        <Path d={`M0 ${40 + o / 3} H240 M0 ${88 - o / 4} H240 M${70 + o} 0 V120 M${170 - o / 3} 0 V120`} stroke="#FFFFFF" strokeWidth={7} />
        <Path d={`M0 ${40 + o / 3} H240 M${70 + o} 0 V120`} stroke="#F7E7B9" strokeWidth={3} />
        <Path d={`M10 110 L${110 + o / 2} 10`} stroke="#FFFFFF" strokeWidth={4} />
      </Svg>
      <View style={styles.pin}>
        <Ionicons name="location" size={26} color={colors.navy} />
        <View style={styles.pinDot} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: '#EEF2F8', alignItems: 'center', justifyContent: 'center' },
  pin: { position: 'absolute', alignItems: 'center' },
  pinDot: { width: 8, height: 3, borderRadius: 2, backgroundColor: 'rgba(11,22,51,0.25)', marginTop: -2 },
});

