import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors } from '@/theme';

/** Placeholder until the real athlete cut-out (Mera Maidaan kit) is supplied. 2× of 138×216. */
const ATHLETE = require('../../../assets/hero/athlete-placeholder.png') as number;
const ATHLETE_W = 138;
const ATHLETE_H = 216;
/** The Cool White sheet overlaps the hero by 24 pt; keep the feet above it. */
const ATHLETE_BOTTOM = 24;

/**
 * Maidaan Blue hero: profile header on top, two lime diagonal bands (−28°)
 * behind a right-aligned athlete cut-out, and the "THE GAME STARTS HERE."
 * headline. Clips everything to the hero.
 */
export function HeroBanner({ height, topInset, header }: { height: number; topInset: number; header: ReactNode }) {
  const { t } = useT();
  // Never let the athlete reach up into the header row.
  const athleteH = Math.min(ATHLETE_H, height - ATHLETE_BOTTOM - (topInset + 12 + 44 + 8));
  const athleteW = (athleteH / ATHLETE_H) * ATHLETE_W;
  return (
    <View style={[styles.hero, { height }]}>
      <View style={styles.slashWrap} pointerEvents="none">
        <View style={[styles.band, styles.bandWide, { bottom: height * 0.34 }]} />
        <View style={[styles.band, styles.bandThin, { bottom: height * 0.34 - 10 - 10 }]} />
      </View>
      <Image
        source={ATHLETE}
        style={[styles.athlete, { width: athleteW, height: athleteH }]}
        contentFit="contain"
        cachePolicy="memory-disk"
        accessibilityLabel={t('home.athleteA11y')}
        accessible
      />
      <View style={{ paddingTop: topInset + 12 }}>{header}</View>
      <View style={styles.copy}>
        <Text variant="v2Headline" color="onBlue" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
          {t('home.headlineA')}{' '}
          <Text variant="v2Headline" color="lime">
            {t('home.headlineB')}
          </Text>
        </Text>
        <Text variant="v2Body" color="onBlueSoft" numberOfLines={1} style={styles.tagline} maxFontSizeMultiplier={1.3}>
          {t('home.tagline')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.blue, overflow: 'hidden' },
  slashWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  band: { position: 'absolute', right: -80, width: 420, backgroundColor: colors.lime, transform: [{ rotate: '-28deg' }] },
  bandWide: { height: 46 },
  bandThin: { height: 10, backgroundColor: colors.limeSoft },
  athlete: { position: 'absolute', right: 8, bottom: ATHLETE_BOTTOM },
  copy: { paddingTop: 22, paddingLeft: 16, maxWidth: '60%' },
  tagline: { fontSize: 11, marginTop: 8 },
});
