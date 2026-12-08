import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LevelBars, SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import type { CatalogSport } from '@/data/sportsCatalog';
import { ob } from '@/theme';
import { CatalogGlyph, PressScale, T } from './kit';

/**
 * Skill level sheet: sport header, 2×2 level grid (fixed level colours + signal
 * bars), Confirm, and "Remove this sport" when the sport is already picked.
 */
export function SkillSheet({
  sport,
  current,
  onConfirm,
  onRemove,
  onClose,
}: {
  sport: CatalogSport | null;
  current?: SkillLevel;
  onConfirm: (level: SkillLevel) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Each cell carries a 6 pt ring area (3 white + 3 ink) around a button; gaps stay 14 between buttons.
  const btnW = Math.floor((Math.min(width, 560) - 48 - 14) / 2);
  const narrow = btnW < 170;
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<CatalogSport | null>(sport);
  const [level, setLevel] = useState<SkillLevel | undefined>(current);
  const p = useSharedValue(0);

  // Open: remember the sport + its saved level; close: animate out, then unmount.
  if (sport && sport !== shown) {
    setShown(sport);
    setLevel(current);
  }
  useEffect(() => {
    if (sport) p.value = withTiming(1, { duration: reduced ? 150 : 320, easing: Easing.out(Easing.cubic) });
    else
      p.value = withTiming(0, { duration: reduced ? 120 : 240, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setShown)(null);
      });
  }, [sport, p, reduced]);

  const scrim = useAnimatedStyle(() => ({ opacity: p.value }));
  const sheet = useAnimatedStyle(() => (reduced ? { opacity: p.value } : { transform: [{ translateY: (1 - p.value) * 520 }] }));

  if (!shown) return null;
  const pick = (l: SkillLevel) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    setLevel(l);
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { paddingBottom: 30 + insets.bottom }, sheet]} accessibilityViewIsModal>
        <View style={styles.grabber} />
        <T size={13} w={800} em={0.24} color={ob.kicker}>
          SPORTS &amp; SKILL
        </T>
        <View style={styles.sportRow}>
          <View style={styles.sportCircle}>
            <CatalogGlyph icon={shown.icon} size={40} color={ob.ink} />
          </View>
          <T size={30} w={900} color={ob.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.flex} accessibilityRole="header">
            {shown.name}
          </T>
        </View>
        <T size={17} w={700} color={ob.ink} style={styles.q}>
          Select your skill level
        </T>

        <View style={styles.grid} accessibilityRole="radiogroup">
          {SKILL_LEVELS.map((l) => {
            const on = level === l.id;
            const dim = !!level && !on;
            return (
              <View key={l.id} style={[styles.cell, { width: btnW + 12 }, on && styles.ring, dim && styles.dim]}>
                <Pressable
                  onPress={() => pick(l.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={l.label}
                  style={[styles.level, narrow && styles.levelNarrow, { backgroundColor: l.bg }]}
                >
                  <LevelBars filled={l.bars} color={l.bar} />
                  <T size={narrow ? 15 : 17} w={700} color={l.fg} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.flex}>
                    {l.label}
                  </T>
                </Pressable>
                {on && (
                  <View style={styles.tick}>
                    <Ionicons name="checkmark" size={15} color={ob.lime} />
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <PressScale
          scale={0.97}
          onPress={() => level && onConfirm(level)}
          disabled={!level}
          accessibilityRole="button"
          accessibilityLabel="Confirm"
          wrapStyle={styles.confirmWrap}
          style={[styles.confirm, { backgroundColor: level ? ob.blue : ob.disabled }]}
        >
          <T size={18} w={800} color={level ? ob.lime : ob.paleLime}>
            Confirm
          </T>
        </PressScale>
        {current && (
          <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${shown.name}`} style={styles.remove}>
            <T size={15} w={700} color={ob.ink} style={styles.removeText}>
              Remove this sport
            </T>
          </Pressable>
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  scrim: { backgroundColor: ob.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: ob.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
    paddingHorizontal: 24,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: ob.disabled, marginBottom: 16 },
  sportRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 },
  sportCircle: { width: 78, height: 78, borderRadius: 39, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  q: { marginTop: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginTop: 8, marginHorizontal: -6 },
  // Ring = 3 pt white gap + 3 pt ink (padding + border on the wrapper).
  cell: { borderRadius: 22, padding: 3, borderWidth: 3, borderColor: ob.white },
  ring: { borderColor: ob.ink },
  dim: { opacity: 0.5 },
  level: { height: 70, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  levelNarrow: { gap: 8, paddingHorizontal: 11 },
  tick: { position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: ob.ink, alignItems: 'center', justifyContent: 'center' },
  confirmWrap: { marginTop: 24 },
  confirm: { height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  remove: { alignSelf: 'center', marginTop: 14, minHeight: 44, justifyContent: 'center' },
  removeText: { textDecorationLine: 'underline' },
});
