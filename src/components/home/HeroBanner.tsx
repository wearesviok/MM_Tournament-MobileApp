import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageSource } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors } from '@/theme';

/** Arch that frames the athlete (mockup: ~172 × 250 pt, fully rounded top). */
const ARCH_W = 172;
const ARCH_TOP = 94;
/** Night stadium view along the bottom of the arch (design-phase picture, assets/images/hero-stadium.jpg). */
const STADIUM = require('../../../assets/images/hero-stadium.jpg') as number;
const STADIUM_H = 150;
/** Headline column (mockup: "THE / GAME / STARTS / HERE." on four lines). */
const HEADLINE_W = 170;
/** Lime band: −35° slope, ~100 pt thick, plus a thin 60% band below it. */
const SLOPE = Math.tan((35 * Math.PI) / 180);
const BAND = 122; // vertical thickness (= 100 pt perpendicular)

/**
 * Maidaan Blue hero: profile header, lime diagonal bands, athlete arch
 * (placeholder until the real cut-out exists) and "THE GAME STARTS HERE."
 * The bands are positioned to pass BELOW the headline and tagline, so the
 * lime "HERE." never sits on lime.
 */
export function HeroBanner({ height, topInset, header, athlete }: { height: number; topInset: number; header: ReactNode; athlete?: ImageSource }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  // Band's top edge at x=0 sits ~40 pt below the hero bottom-left content.
  const y0 = topInset + 400;
  const top = (x: number) => y0 - x * SLOPE;
  const band = `0,${top(0)} ${width},${top(width)} ${width},${top(width) + BAND} 0,${top(0) + BAND}`;
  const thinTop = (x: number) => top(x) + BAND + 10;
  const thin = `0,${thinTop(0)} ${width},${thinTop(width)} ${width},${thinTop(width) + 9} 0,${thinTop(0) + 9}`;
  return (
    <View style={[styles.hero, { height }]}>
      <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
        <Polygon points={band} fill={colors.lime} />
        <Polygon points={thin} fill={colors.limeSoft} />
      </Svg>

      <View style={[styles.arch, { top: topInset + ARCH_TOP }]} accessible accessibilityRole="image" accessibilityLabel={t('home.athleteA11y')}>
        {/* Stadium lights at the bottom, fading up into the navy arch. */}
        <View style={styles.stadium} pointerEvents="none">
          <Image source={STADIUM} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={0} />
          <Svg width={ARCH_W} height={STADIUM_H} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="stadiumFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.blue} stopOpacity={1} />
                <Stop offset="0.45" stopColor={colors.blue} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={ARCH_W} height={STADIUM_H} fill="url(#stadiumFade)" />
          </Svg>
        </View>
        {athlete ? (
          <Image source={athlete} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="image-outline" size={44} color={colors.onBlue} />
            <Text variant="v2Body" color="onBlue" align="center" numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {t('home.athletePlaceholder')}
            </Text>
          </View>
        )}
      </View>

      <View style={{ paddingTop: topInset + 12 }}>{header}</View>
      <View style={styles.copy}>
        <Text variant="v2Headline" color="onBlue" numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header" maxFontSizeMultiplier={1.1}>
          {t('home.headlineA')}{' '}
          <Text variant="v2Headline" color="lime">
            {t('home.headlineB')}
          </Text>
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={1} style={styles.tagline} maxFontSizeMultiplier={1.2}>
          {t('home.tagline')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.blue, overflow: 'hidden' },
  arch: {
    position: 'absolute',
    right: 10,
    bottom: 0,
    width: ARCH_W,
    borderTopLeftRadius: ARCH_W / 2,
    borderTopRightRadius: ARCH_W / 2,
    backgroundColor: colors.blue,
    borderWidth: 5,
    borderBottomWidth: 0,
    borderColor: colors.surface, // white outline (owner's choice)
    overflow: 'hidden',
  },
  stadium: { position: 'absolute', left: 0, right: 0, bottom: 0, height: STADIUM_H },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: STADIUM_H * 0.55 },
  copy: { paddingTop: 30, paddingLeft: 20, width: HEADLINE_W + 20 },
  tagline: { marginTop: 14 },
});
