import { StyleSheet, View } from 'react-native';
import { PitchArt } from '@/components/brand/HomeArt';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

/** Empty-state banner for Clubs: lime, "Explore clubs and communities ›", 3D pitch at right. */
export function ClubsBanner({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={label} style={styles.banner}>
      <Text variant="sectionHeading" color="navy" numberOfLines={2} style={styles.text} maxFontSizeMultiplier={1.2}>
        {label} ›
      </Text>
      <View style={styles.art} pointerEvents="none">
        <PitchArt />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: { minHeight: 86, borderRadius: 18, backgroundColor: colors.lime, paddingLeft: 16, justifyContent: 'center', overflow: 'visible' },
  text: { paddingRight: 128, fontSize: 17, lineHeight: 21 },
  art: { position: 'absolute', right: 6, bottom: 0, width: 120, height: 100 },
});
