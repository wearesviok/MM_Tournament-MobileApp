import { StyleSheet, View } from 'react-native';
import { PitchArt } from '@/components/brand/HomeArt';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

/**
 * Lime "Clubs & Communities" banner (86 pt tall, radius 22). The 3D pitch
 * illustration is anchored bottom-right and rises ~14 pt above the banner.
 */
export function ClubsBanner({ title, seeAll, onPress }: { title: string; seeAll: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={`${title}. ${seeAll}`} style={styles.banner}>
      <View style={styles.text}>
        <Text variant="metaSmall" color="navy" maxFontSizeMultiplier={1.3}>
          {seeAll} ---&gt;
        </Text>
        <Text variant="cardSubheading" color="navy" style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {title}
        </Text>
      </View>
      <View style={styles.art} pointerEvents="none">
        <PitchArt />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: { height: 86, borderRadius: 22, backgroundColor: colors.lime, paddingLeft: 18, justifyContent: 'center', overflow: 'visible' },
  text: { gap: 4, paddingRight: 128 },
  title: { fontSize: 18, lineHeight: 22 },
  art: { position: 'absolute', right: 6, bottom: 0, width: 120, height: 100 },
});
