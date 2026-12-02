import { StyleSheet, View } from 'react-native';
import type { Team } from '@/data/types';
import { Text } from './Text';

/** Initials crest in team kit colour. No photos (safe for minors). */
export function TeamCrest({ team, size = 32 }: { team: Team; size?: number }) {
  return (
    <View
      style={[styles.crest, { width: size, height: size, borderRadius: size / 2, backgroundColor: team.color }]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text variant="caption" color="onNavy" style={{ fontSize: size * 0.32, lineHeight: size * 0.4 }}>
        {team.shortName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  crest: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
  },
});
