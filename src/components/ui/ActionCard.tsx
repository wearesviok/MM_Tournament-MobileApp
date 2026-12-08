import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useId, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Image as SvgImage, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
import { fontFamily, lv } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

/**
 * Home action card (owner spec, Dec 2026). Navy gradient card with a thin light
 * border, raised off the page:
 *   top-left     big lime stat, white label under it
 *   top-right    the picture, fading into the card, faint lime glow behind it
 *   bottom-left  bold italic white title, grey subtitle
 *   bottom-right round icon badge with a lime glow
 * Long titles get the full width; the badge sits beside the subtitle.
 * `h` = picture height as a share of the card; `aspect` = picture width / height.
 * Pictures: transparent PNG cut-outs in assets/images/cards.
 */
const LOOK: Record<ActionArtKind, { image: number; aspect: number; h: number; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { image: require('../../../assets/images/cards/trophy.png') as number, aspect: 480 / 511, h: 0.6, icon: 'trophy-outline' },
  challenge: { image: require('../../../assets/images/cards/players.png') as number, aspect: 480 / 380, h: 0.6, icon: 'sword-cross' },
  players: { image: require('../../../assets/images/cards/player17.png') as number, aspect: 480 / 360, h: 0.6, icon: 'account-group-outline' },
  organise: { image: require('../../../assets/images/cards/clipboard.png') as number, aspect: 480 / 328, h: 0.56, icon: 'calendar-month-outline' },
};

export const ACTION_CARD_H = 212;
const R = 24;
const PAD = 14;
const BADGE = 36;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/** Home action card. The stat hides when there is no data. The whole card is the button. */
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
  /** Big lime number of the stat, e.g. "25+". */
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
  const id = `ac${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const look = LOOK[art];
  // Narrow cards (≤ ~165 pt, e.g. 360-wide phones): slightly smaller stat.
  const narrow = width < 165;
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  const statLabel = [metaPrefix, metaLabel].filter(Boolean).join(' ');
  // Height from the design, unless the picture would be wider than ~72% of the card; then fit the width.
  const imgW = Math.min(Math.round(width * (narrow ? 0.62 : 0.72)), Math.round(ACTION_CARD_H * look.h * look.aspect));
  const imgH = Math.round(imgW / look.aspect);
  const artX = width - 1.5 * 2 - imgW; // right edge of the clip (inside the border)

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${pill ? `. ${pill}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width }]}
    >
      {/* Fill + picture, clipped to the rounded corners (the card itself can't clip, or its shadow would be cut). */}
      <View style={styles.clip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={ACTION_CARD_H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lv.cardTop} />
              <Stop offset="1" stopColor={lv.cardBottom} />
            </LinearGradient>
            <RadialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={lv.lime} stopOpacity={0.16} />
              <Stop offset="1" stopColor={lv.lime} stopOpacity={0} />
            </RadialGradient>
            {/* Picture fades out (real transparency) at its bottom and left edges. */}
            <LinearGradient id={`${id}vg`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={1} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id={`${id}hg`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.2" stopColor="#FFFFFF" stopOpacity={1} />
            </LinearGradient>
            <Mask id={`${id}v`} maskUnits="userSpaceOnUse" x={artX} y={0} width={imgW} height={imgH}>
              <Rect x={artX} y={0} width={imgW} height={imgH} fill={`url(#${id}vg)`} />
            </Mask>
            <Mask id={`${id}h`} maskUnits="userSpaceOnUse" x={artX} y={0} width={imgW} height={imgH}>
              <Rect x={artX} y={0} width={imgW} height={imgH} fill={`url(#${id}hg)`} />
            </Mask>
          </Defs>
          <Rect width={width} height={ACTION_CARD_H} fill={`url(#${id}f)`} />
          <Rect x={width - imgW * 1.05} y={-imgH * 0.05} width={imgW * 1.1} height={imgH * 1.05} fill={`url(#${id}g)`} />
          <G mask={`url(#${id}v)`}>
            <SvgImage href={look.image} x={artX} y={0} width={imgW} height={imgH} preserveAspectRatio="xMaxYMin meet" mask={`url(#${id}h)`} />
          </G>
        </Svg>
      </View>

      {/* Stat: big lime number with its label underneath ("42+" / "events"). */}
      <View style={styles.stat}>
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton tone="navy" width={56} height={26} r={6} />
            <Skeleton tone="navy" width={52} height={12} r={4} style={styles.skelGap} />
          </SkeletonGroup>
        ) : metaValue ? (
          <>
            <Text numberOfLines={1} style={[styles.statValue, narrow && styles.statValueNarrow]} maxFontSizeMultiplier={1}>
              {metaValue}
            </Text>
            {!!statLabel && (
              <Text variant="v2Body" color="onBlue" numberOfLines={1} style={styles.statLabel} maxFontSizeMultiplier={1.1}>
                {statLabel}
              </Text>
            )}
          </>
        ) : null}
      </View>

      {/* Title + subtitle, bottom-left, with the icon badge centred against them on the right. */}
      <View style={styles.foot}>
        <Text variant="actionTitle" color="onBlue" numberOfLines={1} style={[styles.title, narrow && styles.titleNarrow]} maxFontSizeMultiplier={MAXF}>
          {title}
        </Text>
        <View style={styles.subRow}>
          <Text variant="v2Body" numberOfLines={narrow ? 3 : 2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
            {description}
          </Text>
          <View style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <MaterialCommunityIcons name={look.icon} size={19} color={lv.lime} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

const shadow = { textShadowColor: lv.cardBottom, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } } as const;

const styles = StyleSheet.create({
  card: {
    height: ACTION_CARD_H,
    borderRadius: R,
    padding: PAD,
    justifyContent: 'space-between',
    backgroundColor: lv.cardBottom,
    borderWidth: 1.5,
    borderColor: lv.cardBorder,
    boxShadow: lv.neuRaised,
  },
  clip: { ...StyleSheet.absoluteFill, borderRadius: R - 1.5, overflow: 'hidden' },
  stat: { alignSelf: 'flex-start', zIndex: 2 },
  statValue: { color: lv.lime, fontFamily: fontFamily.bodyHeavy, fontSize: 28, lineHeight: 30, ...shadow },
  statValueNarrow: { fontSize: 24, lineHeight: 26 },
  statLabel: { fontSize: 13, lineHeight: 16, ...shadow },
  skelGap: { marginTop: 4 },
  foot: { zIndex: 2 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  title: { fontFamily: fontFamily.bodyBlackItalic, fontSize: 20, lineHeight: 23, ...shadow },
  titleNarrow: { fontSize: 18, lineHeight: 21 },
  desc: { flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 16, color: lv.cardSub, ...shadow },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: lv.cardBottom, boxShadow: lv.badgeGlow },
});
