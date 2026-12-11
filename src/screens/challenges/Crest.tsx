import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { inkOn, useBadge, type Badge } from '@/services/badges';
import { ch } from '@/theme';

/**
 * A team's or player's crest in their own identity (never our navy / lime):
 * 1. Logo: white circle, 1.5 px border, logo fitted inside (team logos contain ~60%, player photos cover).
 * 2. Profile colour: filled with their colour; initials white, or navy if white is under 4.5:1.
 * 3. Default: white circle, 1.5 px border, navy initials.
 */
export function Crest({ id, name, initials, size = 40, label, badge }: { id: string; name: string; initials: string; size?: number; label?: string; badge?: Badge }) {
  const saved = useBadge(id);
  // `badge`: preview an unsaved choice (Profile → Badge).
  const b = badge ?? saved;
  const box = { width: size, height: size, borderRadius: size / 2 };
  const text = initials.slice(0, 3);
  const fontSize = Math.round(size * (text.length > 2 ? 0.27 : 0.31));
  const a11y = { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label ?? name };
  if (b.logo) {
    const cover = b.fit === 'cover';
    const inner = cover ? size : Math.round(size * 0.6);
    return (
      <View style={[styles.crest, box, styles.plain]} {...a11y}>
        <Image source={{ uri: b.logo }} style={{ width: inner, height: inner }} contentFit={cover ? 'cover' : 'contain'} accessible={false} />
      </View>
    );
  }
  if (b.color) {
    return (
      <View style={[styles.crest, box, { backgroundColor: b.color, borderColor: b.color }]} {...a11y}>
        <T size={fontSize} w={800} color={inkOn(b.color, ch.white, ch.navy)} maxFontSizeMultiplier={1}>
          {text}
        </T>
      </View>
    );
  }
  return (
    <View style={[styles.crest, box, styles.plain]} {...a11y}>
      <T size={fontSize} w={800} color={ch.navy} maxFontSizeMultiplier={1}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  crest: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, overflow: 'hidden', boxShadow: ch.crestShadow },
  plain: { backgroundColor: ch.white, borderColor: ch.border },
});
