import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo, useId, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ac, fontFamily } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

/**
 * Per-card look: flat icon + stat number in the card's accent colour, and the
 * navy/lime 3D cut-out on the right. `h` = picture height as a share of the
 * card; `aspect` = picture width / height (assets/images/cards).
 */
const LOOK: Record<ActionArtKind, { image: number; aspect: number; h: number; accent: string; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { image: require('../../../assets/images/cards/trophy.png') as number, aspect: 369 / 449, h: 0.44, accent: ac.green, icon: 'trophy-outline' },
  challenge: { image: require('../../../assets/images/cards/players.png') as number, aspect: 607 / 611, h: 0.46, accent: ac.orange, icon: 'sword-cross' },
  players: { image: require('../../../assets/images/cards/player17.png') as number, aspect: 544 / 571, h: 0.46, accent: ac.blue, icon: 'account-group' },
  organise: { image: require('../../../assets/images/cards/clipboard.png') as number, aspect: 492 / 588, h: 0.44, accent: ac.purple, icon: 'calendar-month' },
};

export const ACTION_CARD_H = 212;
const PAD = 14;
const RADIUS = 28;
/** Room kept clear under the picture for the stat + arrow row. */
const FOOT = 48;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/**
 * Home action card: off-white card on the navy page. Accent icon, heavy italic
 * navy title, short description, the picture on the right fading into the
 * card, then the stat ("25+ teams": number in the accent colour) and a lime
 * arrow pill. The stat hides when there is no data; the arrow always shows.
 */
export const ActionCard = memo(function ActionCard({
  title,
  description,
  art,
  width,
  metaValue,
  metaLabel,
  metaPrefix,
  metaLoading,
  hint,
  onPress,
}: {
  title: string;
  description: string;
  art: ActionArtKind;
  width: number;
  /** Bold coloured part of the stat, e.g. "25+". */
  metaValue?: string;
  /** Text after the value, e.g. "teams". */
  metaLabel?: string;
  /** Text before the value, e.g. "From". */
  metaPrefix?: string;
  metaLoading?: boolean;
  isSample?: boolean;
  hint?: string;
  onPress: () => void;
}) {
  const look = LOOK[art];
  // Phone-width cards (~160–175 pt): smaller stat + arrow so "160+ players" fits.
  const narrow = width < 180;
  const stat = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  const imgH = Math.round(ACTION_CARD_H * look.h);
  const imgW = Math.min(width * 0.62, Math.round(imgH * look.aspect));
  const fade = `af${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${stat ? `. ${stat}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width }]}
    >
      {/* Picture on the right above the footer; its bottom fades into the card. */}
      <View style={styles.artClip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.art, { width: imgW, height: imgH }]}>
          <Image source={look.image} style={StyleSheet.absoluteFill} contentFit="contain" contentPosition="right bottom" transition={0} />
          <Svg width={imgW} height={imgH} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.55" stopColor={ac.card} stopOpacity={0} />
                <Stop offset="1" stopColor={ac.card} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width={imgW} height={imgH} fill={`url(#${fade})`} />
          </Svg>
        </View>
      </View>

      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <MaterialCommunityIcons name={look.icon} size={26} color={look.accent} />
      </View>
      <Text numberOfLines={2} style={[styles.title, narrow && styles.titleNarrow]} maxFontSizeMultiplier={MAXF}>
        {title}
      </Text>
      <Text variant="v2Body" numberOfLines={narrow ? 3 : 2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.stat}>
          {metaLoading ? (
            <SkeletonGroup>
              <Skeleton width={70} height={18} r={6} />
            </SkeletonGroup>
          ) : metaValue ? (
            <Text numberOfLines={1} style={[styles.statText, narrow && styles.statNarrow]} maxFontSizeMultiplier={1}>
              {!!metaPrefix && `${metaPrefix} `}
              <Text style={[styles.statValue, narrow && styles.statValueNarrow, { color: look.accent }]}>{metaValue}</Text>
              {!!metaLabel && ` ${metaLabel}`}
            </Text>
          ) : null}
        </View>
        <View style={[styles.arrow, narrow && styles.arrowNarrow]}>
          <Ionicons name="arrow-forward" size={narrow ? 18 : 20} color={ac.arrow} />
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: ACTION_CARD_H,
    borderRadius: RADIUS,
    padding: PAD,
    paddingTop: PAD + 2,
    backgroundColor: ac.card,
    boxShadow: ac.shadow,
  },
  // Picture clipped to the rounded corners (the card itself can't clip, or its shadow would be cut).
  artClip: { ...StyleSheet.absoluteFill, borderRadius: RADIUS, overflow: 'hidden' },
  art: { position: 'absolute', right: 0, bottom: FOOT },
  title: { color: ac.navy, fontFamily: fontFamily.bodyBlackItalic, fontSize: 21, lineHeight: 24, marginTop: 6, letterSpacing: -0.3 },
  titleNarrow: { fontSize: 19, lineHeight: 22 },
  desc: { color: ac.body, fontSize: 13, lineHeight: 17, marginTop: 6, maxWidth: '60%' },
  footer: { position: 'absolute', left: PAD, right: PAD - 2, bottom: PAD - 2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  stat: { flex: 1, minWidth: 0 },
  statText: { color: ac.navy, fontFamily: fontFamily.bodyHeavy, fontSize: 14, lineHeight: 22 },
  statNarrow: { fontSize: 12.5 },
  statValue: { fontFamily: fontFamily.bodyHeavy, fontSize: 21 },
  statValueNarrow: { fontSize: 18 },
  arrow: { width: 52, height: 32, borderRadius: 16, backgroundColor: ac.lime, alignItems: 'center', justifyContent: 'center' },
  arrowNarrow: { width: 44, height: 30, borderRadius: 15 },
});
