import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { liveCardHeight } from '@/components/live/LiveMatchCard';
import type { HomePromo } from '@/data';
import { colors, fontFamily, lv } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

const MAXF = 1.2;

const PROMO_PHOTO: Record<HomePromo['photo'], number> = {
  trophy: require('../../../assets/images/cards/trophy.png') as number,
  football: require('../../../assets/photos/live-football.jpg') as number,
  badminton: require('../../../assets/photos/live-badminton.jpg') as number,
  pickleball: require('../../../assets/photos/live-pickleball.jpg') as number,
  cricket: require('../../../assets/photos/live-cricket.jpg') as number,
  volleyball: require('../../../assets/photos/live-volleyball.jpg') as number,
};

/**
 * Promo / ad creative in the Home carousel (same frame as a live card). Real-ad
 * layout in the advertiser's own colours: brand wordmark + "Ad" label, photo on
 * the right behind a slanted edge, and per kind a date block (event), price
 * with the old price struck through + badge (product), or a promo code (offer).
 */
export const PromoCard = memo(function PromoCard({ promo, width, onPress }: { promo: HomePromo; width: number; onPress: (p: HomePromo) => void }) {
  const c = promo.colors;
  const h = liveCardHeight(width);
  const photoW = Math.round(width * 0.5);
  const cut = 34; // slant of the photo edge
  const a11y = [
    promo.sponsored ? 'Ad' : undefined,
    promo.brand,
    promo.title,
    promo.subtitle,
    promo.date && `${promo.date.day} ${promo.date.month}`,
    promo.fact,
    promo.price && `${promo.price}${promo.unit ?? ''}${promo.was ? `, was ${promo.was}` : ''}`,
    promo.badge,
    promo.code && `code ${promo.code}`,
    promo.cta,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <PressableScale
      onPress={() => onPress(promo)}
      pressedScale={0.98}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.card, { width, height: h, backgroundColor: c.bg }]}
    >
      <View style={styles.clip}>
        {/* Photo on the right, slanted left edge in the creative's background colour. */}
        <View style={[styles.adPhoto, { width: photoW }]} pointerEvents="none">
          <Image source={PROMO_PHOTO[promo.photo]} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        </View>
        <Svg width={width} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Polygon points={`0,0 ${width - photoW + cut},0 ${width - photoW},${h} 0,${h}`} fill={c.bg} />
        </Svg>

        {promo.badge && (
          <View style={[styles.badge, { backgroundColor: c.badgeBg ?? c.accent }]} pointerEvents="none">
            <Text variant="v2SmallBold" style={[styles.badgeText, { color: c.badgeFg ?? c.accentFg }]} numberOfLines={2} maxFontSizeMultiplier={1}>
              {promo.badge.replace(' ', '\n')}
            </Text>
          </View>
        )}

        {promo.kind === 'event' && promo.date && (
          <View style={[styles.dateBlock, styles.dateStamp, { backgroundColor: c.accent }]} pointerEvents="none">
            <Text variant="v2BodyBold" style={[styles.dateDay, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
              {promo.date.day}
            </Text>
            <Text variant="v2SmallBold" style={[styles.dateMonth, { color: c.accentFg }]} maxFontSizeMultiplier={1}>
              {promo.date.month}
            </Text>
          </View>
        )}

        <View style={[styles.adBody, { width: width - photoW + 8 }]}>
          <View style={styles.adHead}>
            <Text variant="v2SmallBold" numberOfLines={1} style={[styles.brand, { color: c.fg }]} maxFontSizeMultiplier={1}>
              {promo.brand}
            </Text>
            {promo.sponsored && (
              <View style={[styles.adChip, { borderColor: c.fg }]}>
                <Text variant="v2SmallBold" style={[styles.adChipText, { color: c.fg }]} maxFontSizeMultiplier={1}>
                  Ad
                </Text>
              </View>
            )}
          </View>

          <Text variant="v2BodyBold" numberOfLines={2} style={[styles.adTitle, width < 345 && styles.adTitleNarrow, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
            {promo.title}
          </Text>
          <Text variant="v2Body" numberOfLines={1} style={[styles.adSub, { color: c.fg }]} maxFontSizeMultiplier={MAXF}>
            {promo.subtitle}
          </Text>

          <View style={styles.flex} />
          {promo.kind === 'product' && promo.price && (
            <View style={styles.priceRow}>
              <Text variant="v2BodyBold" style={[styles.price, { color: c.fg }]} maxFontSizeMultiplier={1}>
                {promo.price}
                {!!promo.unit && (
                  <Text variant="v2BodyBold" style={[styles.unit, { color: c.fg }]}>
                    {promo.unit}
                  </Text>
                )}
              </Text>
              {promo.was && (
                <Text variant="v2Small" style={[styles.was, { color: c.fg }]} maxFontSizeMultiplier={1}>
                  {promo.was}
                </Text>
              )}
            </View>
          )}
          {promo.kind === 'offer' && promo.code && (
            <View style={[styles.code, { borderColor: c.accent }]}>
              <Text variant="v2SmallBold" style={[styles.codeText, { color: c.accent }]} numberOfLines={1} maxFontSizeMultiplier={1}>
                CODE {promo.code}
              </Text>
            </View>
          )}
          {promo.kind === 'event' && promo.fact && (
            <Text variant="v2BodyBold" numberOfLines={1} style={[styles.fact, { color: c.accent }]} maxFontSizeMultiplier={MAXF}>
              {promo.fact}
            </Text>
          )}
          <View style={[styles.adCta, { backgroundColor: c.accent }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text variant="v2BodyBold" style={[styles.adCtaText, { color: c.accentFg }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {promo.cta} →
            </Text>
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  // Same frame as a live card: radius 26, hairline border, no drop shadow.
  // Same neumorphic frame as the live cards (shadow on the outer view, clipping on the inner one).
  card: { borderRadius: 26, boxShadow: lv.neuRaised },
  clip: { flex: 1, borderRadius: 26, overflow: 'hidden' },
  flex: { flex: 1 },
  adPhoto: { position: 'absolute', right: 0, top: 0, bottom: 0 },
  adBody: { flex: 1, padding: 16 },
  adHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brand: { fontSize: 11, lineHeight: 14, letterSpacing: 1.4, flexShrink: 1 },
  adChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, height: 16, justifyContent: 'center', opacity: 0.85 },
  adChipText: { fontSize: 9.5, lineHeight: 12 },
  dateBlock: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center' },
  dateStamp: { position: 'absolute', top: 12, right: 12, boxShadow: `0px 4px 10px ${colors.shadowBlue}` },
  dateDay: { fontSize: 18, lineHeight: 20, fontFamily: fontFamily.bodyBlack },
  dateMonth: { fontSize: 10, lineHeight: 12, letterSpacing: 1.2 },
  adTitle: { fontSize: 19, lineHeight: 22, marginTop: 8, fontFamily: fontFamily.bodyHeavy },
  adTitleNarrow: { fontSize: 16.5, lineHeight: 20 },
  adSub: { fontSize: 12.5, lineHeight: 16, marginTop: 3, opacity: 0.9 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  price: { fontSize: 22, lineHeight: 26, fontFamily: fontFamily.bodyBlack },
  unit: { fontSize: 13, opacity: 0.85 },
  was: { fontSize: 13, textDecorationLine: 'line-through', opacity: 0.75 },
  code: { alignSelf: 'flex-start', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 8, paddingHorizontal: 8, height: 26, justifyContent: 'center', marginBottom: 8 },
  codeText: { fontSize: 11.5, letterSpacing: 1 },
  fact: { fontSize: 14, marginBottom: 8 },
  adCta: { alignSelf: 'flex-start', height: 38, borderRadius: 19, paddingHorizontal: 18, justifyContent: 'center' },
  adCtaText: { fontSize: 14 },
  badge: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
    boxShadow: `0px 4px 10px ${colors.shadowBlue}`,
  },
  badgeText: { fontSize: 12, lineHeight: 13, textAlign: 'center', fontFamily: fontFamily.bodyBlack },
});
