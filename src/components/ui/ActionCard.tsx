import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, fontFamily, jt, lv } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export type ActionArtKind = 'join' | 'challenge' | 'players' | 'organise';

/**
 * Neumorphic card: same navy as the page, raised by a soft light shadow
 * (top-left) and a dark one (bottom-right). Lime icon in an inset well, white
 * bold italic title, subtitle, the picture on the right, then the stat (big
 * lime number over its label) and a lime arrow pill.
 * `h` = picture height as a share of the card (from the design);
 * `aspect` = the picture's width / height. Pictures: transparent PNG cut-outs in assets/images/cards.
 */
const LOOK: Record<ActionArtKind, { image: number; aspect: number; h: number; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { image: require('../../../assets/images/cards/trophy.png') as number, aspect: 369 / 449, h: 0.5, icon: 'trophy-outline' },
  challenge: { image: require('../../../assets/images/cards/players.png') as number, aspect: 607 / 611, h: 0.56, icon: 'sword-cross' },
  players: { image: require('../../../assets/images/cards/player17.png') as number, aspect: 544 / 571, h: 0.56, icon: 'account-group-outline' },
  organise: { image: require('../../../assets/images/cards/clipboard.png') as number, aspect: 492 / 588, h: 0.48, icon: 'calendar-month-outline' },
};

export const ACTION_CARD_H = 212;
const PAD = 14;
const BTN = 34; // arrow pill height
const PILL_W = 54;
/** Pictures sit behind the text, softened so the words always read clearly. */
const ART_OPACITY = 0.9;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/** Home action card. The stat hides when there is no data (the arrow stays). */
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
  const look = LOOK[art];
  // Narrow cards (≤ ~165 pt, e.g. 360-wide phones): smaller stat + arrow.
  const narrow = width < 165;
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  const statLabel = [metaPrefix, metaLabel].filter(Boolean).join(' ');
  const imgH = Math.round(ACTION_CARD_H * look.h);
  // Right half only, so the picture never runs into the title, description or stat.
  const imgW = Math.min(Math.round(width * 0.54), Math.round(imgH * look.aspect));

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${pill ? `. ${pill}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width }]}
    >

      {/* Transparent cut-out, bottom-right, straight on the card (no box, no fade). */}
      <View style={styles.artClip} pointerEvents="none">
        <View style={[styles.art, { width: imgW, height: imgH, opacity: ART_OPACITY }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={look.image} style={StyleSheet.absoluteFill} contentFit="contain" contentPosition="right bottom" transition={0} />
        </View>
      </View>

      <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <MaterialCommunityIcons name={look.icon} size={20} color={jt.lime} />
      </View>
      <Text variant="actionTitle" color="onBlue" numberOfLines={2} style={[styles.title, { fontFamily: fontFamily.bodyBlackItalic }]} maxFontSizeMultiplier={MAXF}>
        {title}
      </Text>
      <Text variant="v2Body" color="onBlueSoft" numberOfLines={narrow ? 3 : 2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>

      {/* Stat: big lime number with its label underneath ("42+" / "events"). */}
      <View style={styles.stat}>
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton tone="navy" width={56} height={24} r={6} />
            <Skeleton tone="navy" width={64} height={12} r={4} style={styles.skelGap} />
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
      <View style={[styles.arrow, narrow && styles.arrowNarrow]}>
        <Ionicons name="arrow-forward" size={narrow ? 18 : 20} color={colors.onLime} />
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: ACTION_CARD_H,
    borderRadius: 24,
    padding: PAD,
    backgroundColor: lv.bg,
    boxShadow: lv.neuRaised,
  },
  // Picture clipped to the card's rounded corners (the card itself can't clip, or its shadow would be cut).
  artClip: { ...StyleSheet.absoluteFill, borderRadius: 24, overflow: 'hidden' },
  art: { position: 'absolute', right: 0, bottom: 0 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', backgroundColor: lv.bg, boxShadow: lv.neuInset, zIndex: 2 },
  title: { fontSize: 20, lineHeight: 22, marginTop: 10, maxWidth: '96%', textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 }, zIndex: 2 },
  desc: { marginTop: 6, maxWidth: '56%', fontSize: 12.5, lineHeight: 16, color: colors.onBlue, textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 }, zIndex: 2 },
  stat: { zIndex: 3, position: 'absolute', left: PAD, bottom: PAD - 2, right: PAD + PILL_W + 6 },
  statValue: { color: jt.lime, fontFamily: fontFamily.bodyHeavy, fontSize: 26, lineHeight: 28, textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  statValueNarrow: { fontSize: 23, lineHeight: 25 },
  statLabel: { fontSize: 13.5, lineHeight: 17, textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  skelGap: { marginTop: 4 },
  // Lime pill with a dark arrow, raised off the card.
  arrow: {
    zIndex: 3,
    position: 'absolute',
    right: PAD - 2,
    bottom: PAD,
    width: PILL_W,
    height: BTN,
    borderRadius: BTN / 2,
    backgroundColor: jt.lime,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: lv.neuRaisedSm,
  },
  arrowNarrow: { width: 46, height: 30, borderRadius: 15 },
});
