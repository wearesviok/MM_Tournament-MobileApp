import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { AthleteFigure, type AthleteHandle } from '@/components/athlete/AthleteFigure';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useMyAthlete } from '@/state/athlete';
import { colors } from '@/theme';

/** Arch that frames the athlete (mockup: ~172 × 250 pt, fully rounded top). */
const ARCH_W = 172;
const ARCH_TOP = 94;
/** Night stadium view along the bottom of the arch (design-phase picture, assets/images/hero-stadium.jpg). */
const STADIUM = require('../../../assets/images/hero-stadium.jpg') as number;
const STADIUM_H = 150;
/** Full-body character (height = 2 × width), standing just above the sheet's 24 pt overlap. */
const FIGURE_W = 112;
const SHEET_OVERLAP = 24;
/** Headline column (mockup: "THE / GAME / STARTS / HERE." on four lines). */
const HEADLINE_W = 170;
/** Lime band: −35° slope, ~100 pt thick, plus a thin 60% band below it. */
const SLOPE = Math.tan((35 * Math.PI) / 180);
const BAND = 122; // vertical thickness (= 100 pt perpendicular)

/**
 * Maidaan Blue hero: profile header, lime diagonal bands, the user's athlete
 * character in the arch, wearing the kit of their first sport (tap for a
 * move, shirt button to change it) and
 * "THE GAME STARTS HERE." The bands are positioned to pass BELOW the headline
 * and tagline, so the lime "HERE." never sits on lime.
 * `active`: Home is on screen (the character idles and waves hello).
 */
export function HeroBanner({ height, topInset, header, active = true }: { height: number; topInset: number; header: ReactNode; active?: boolean }) {
  const { t } = useT();
  const { look, kit } = useMyAthlete();
  const figure = useRef<AthleteHandle>(null);
  // Wave hello each time Home comes into view.
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => figure.current?.play('wave'), 700);
    return () => clearTimeout(id);
  }, [active, look.id, kit.sport]);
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

      <View style={[styles.arch, { top: topInset + ARCH_TOP }]}>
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
        <PressableScale
          style={StyleSheet.absoluteFill}
          pressedScale={1}
          onPress={() => figure.current?.play()}
          accessibilityRole="button"
          accessibilityLabel={t('home.athleteA11y', { name: look.name })}
          accessibilityHint={t('home.athleteHint')}
        >
          <View style={styles.figure}>
            <AthleteFigure ref={figure} look={look} kit={kit} width={FIGURE_W} animate={active} />
          </View>
        </PressableScale>
        <PressableScale
          style={styles.edit}
          onPress={() => router.push('/athlete')}
          accessibilityRole="button"
          accessibilityLabel={t('home.athleteEdit')}
          hitSlop={8}
        >
          <Ionicons name="shirt-outline" size={16} color={colors.onLime} />
        </PressableScale>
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
  figure: { position: 'absolute', bottom: SHEET_OVERLAP + 4, left: 0, right: 0, alignItems: 'center' },
  edit: {
    position: 'absolute',
    right: 8,
    top: 64,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.lime,
    borderWidth: 2,
    borderColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { paddingTop: 30, paddingLeft: 20, width: HEADLINE_W + 20 },
  tagline: { marginTop: 14 },
});
