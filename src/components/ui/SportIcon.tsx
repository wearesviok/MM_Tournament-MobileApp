import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { Sport } from '@/data/types';
import { colors, type ColorToken } from '@/theme';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Glyphs from MaterialCommunityIcons. Pickleball has no glyph there, so it's drawn below. */
export const SPORT_ICON: Record<Exclude<Sport, 'pickleball'>, MCIName> = {
  cricket: 'cricket',
  football: 'soccer',
  badminton: 'badminton',
  basketball: 'basketball',
  volleyball: 'volleyball',
  swimming: 'swim',
  athletics: 'run',
  cycling: 'bike',
};

/** Pickleball: solid paddle (no table-tennis rubber) + perforated ball. */
export function PickleballGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G transform="rotate(-35 10 10)">
        <Rect x="4" y="2" width="11" height="13" rx="4.5" fill={color} />
        <Rect x="8.2" y="14.5" width="2.6" height="7" rx="1.2" fill={color} />
      </G>
      <Circle cx="18.3" cy="17.8" r="4.3" fill="none" stroke={color} strokeWidth="1.8" />
      <Path d="M17 16.4h.01M19.6 16.4h.01M18.3 19.2h.01" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}

export function SportIcon({ sport, size = 18, color = 'text' }: { sport: Sport; size?: number; color?: ColorToken }) {
  if (sport === 'pickleball') {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <PickleballGlyph size={size} color={colors[color]} />
      </View>
    );
  }
  return <MaterialCommunityIcons name={SPORT_ICON[sport]} size={size} color={colors[color]} accessibilityElementsHidden importantForAccessibility="no" />;
}
