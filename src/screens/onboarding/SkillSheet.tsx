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

/** One lime, getting stronger from Beginner to Professional: each button carries on where the last one ended. */
const RAMP = ['#F8FFDE', '#F0FFB4', '#E7FF7D', '#DFFF40', ob.lime];
const rampFill = (i: number) => ({ backgroundColor: RAMP[i + 1], backgroundImage: `linear-gradient(90deg, ${RAMP[i]}, ${RAMP[i + 1]})` });

/**
 * Skill level sheet: sport header, 2×2 level grid (one lime gradient + signal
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
  // Each cell carries a 4 pt ring area (2 white + 2 ink) around a button; gaps stay 10 between buttons.
  const btnW = Math.floor((Math.min(width, 560) - 48 - 10) / 2);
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
        <View style={styles.sportRow}>
          <View style={styles.sportCircle}>
            <CatalogGlyph icon={shown.icon} size={24} color={ob.ink} />
          </View>
          <T size={22} w={900} color={ob.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.flex} accessibilityRole="header">
            {shown.name}
          </T>
        </View>
        <T size={14} w={600} color={ob.kicker} style={styles.q}>
          Select your skill level
        </T>

        <View style={styles.grid} accessibilityRole="radiogroup">
          {SKILL_LEVELS.map((l, i) => {
            const on = level === l.id;
            return (
              <View key={l.id} style={[styles.cell, { width: btnW + 8 }, on && styles.ring]}>
                <Pressable
                  onPress={() => pick(l.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={l.label}
                  style={[styles.level, narrow && styles.levelNarrow, rampFill(i)]}
                >
                  <LevelBars filled={l.bars} color={ob.ink} scale={0.85} />
                  <T size={narrow ? 13.5 : 15} w={700} color={ob.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.flex}>
                    {l.label}
                  </T>
                </Pressable>
                {on && (
                  <View style={styles.tick}>
                    <Ionicons name="checkmark" size={12} color={ob.lime} />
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
          <T size={16} w={800} color={level ? ob.lime : ob.kicker}>
            Confirm
          </T>
        </PressScale>
        {current && (
          <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${shown.name}`} style={styles.remove}>
            <T size={14} w={700} color={ob.ink} style={styles.removeText}>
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
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 10,
    paddingHorizontal: 24,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: ob.disabled, marginBottom: 14 },
  sportRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sportCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  q: { marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginTop: 6, marginHorizontal: -4 },
  // Ring = 2 pt white gap + 2 pt ink (padding + border on the wrapper).
  cell: { borderRadius: 18, padding: 2, borderWidth: 2, borderColor: ob.white },
  ring: { borderColor: ob.ink },
  level: { height: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  levelNarrow: { gap: 8, paddingHorizontal: 11 },
  tick: { position: 'absolute', top: -5, right: -5, width: 20, height: 20, borderRadius: 10, backgroundColor: ob.ink, alignItems: 'center', justifyContent: 'center' },
  confirmWrap: { marginTop: 16 },
  confirm: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  remove: { alignSelf: 'center', marginTop: 6, minHeight: 44, justifyContent: 'center' },
  removeText: { textDecorationLine: 'underline' },
});
