import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { Sport } from '@/data/types';
import { colors, type ColorToken } from '@/theme';

type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const SPORT_ICON: Record<Sport, MCIName> = {
  cricket: 'cricket',
  football: 'soccer',
  badminton: 'badminton',
  pickleball: 'table-tennis',
  basketball: 'basketball',
  volleyball: 'volleyball',
  swimming: 'swim',
  athletics: 'run',
  cycling: 'bike',
};

export function SportIcon({ sport, size = 18, color = 'text' }: { sport: Sport; size?: number; color?: ColorToken }) {
  return <MaterialCommunityIcons name={SPORT_ICON[sport]} size={size} color={colors[color]} accessibilityElementsHidden importantForAccessibility="no" />;
}
