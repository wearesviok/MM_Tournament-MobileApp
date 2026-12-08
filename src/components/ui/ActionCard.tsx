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
 * bold italic title + lime bar, subtitle, the picture softly on the right,
 * then a lime pill and a raised round arrow button.
 * `h` = picture height as a share of the card (from the design);
 * `aspect` = the picture's width / height. Pictures: transparent PNG cut-outs in assets/images/cards.
 */
const LOOK: Record<ActionArtKind, { image: number; aspect: number; h: number; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }> = {
  join: { image: require('../../../assets/images/cards/trophy.png') as number, aspect: 369 / 449, h: 0.62, icon: 'trophy-outline' },
  challenge: { image: require('../../../assets/images/cards/players.png') as number, aspect: 607 / 611, h: 0.7, icon: 'sword-cross' },
  players: { image: require('../../../assets/images/cards/player17.png') as number, aspect: 544 / 571, h: 0.6, icon: 'account-group-outline' },
  organise: { image: require('../../../assets/images/cards/clipboard.png') as number, aspect: 492 / 588, h: 0.54, icon: 'calendar-month-outline' },
};

export const ACTION_CARD_H = 212;
const PAD = 14;
const BTN = 34;
/** Pictures sit behind the text, softened so the words always read clearly. */
const ART_OPACITY = 0.55;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/** Home action card. The pill hides when there is no data (the arrow stays). */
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
  /** Bold part of the pill, e.g. "₹500" or "25+". */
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
  // Narrow cards (≤ ~165 pt, e.g. 360-wide phones): smaller pill text + arrow so labels fit.
  const narrow = width < 165;
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  const imgH = Math.round(ACTION_CARD_H * look.h);
  const imgW = Math.min(width, Math.round(imgH * look.aspect));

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
      <View style={styles.bar} />
      <Text variant="v2Body" color="onBlueSoft" numberOfLines={narrow ? 3 : 2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>

      <View style={styles.footer}>
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton tone="navy" width={88} height={BTN} r={BTN / 2} />
          </SkeletonGroup>
        ) : metaValue ? (
          <View style={[styles.pill, narrow && styles.pillNarrow]}>
            <Text variant="v2BodyBold" color="onLime" numberOfLines={1} style={[styles.pillText, narrow && styles.pillTextNarrow]} maxFontSizeMultiplier={1}>
              {pill}
            </Text>
          </View>
        ) : null}
        <View style={[styles.arrow, narrow && styles.arrowNarrow]}>
          <Ionicons name="arrow-forward" size={narrow ? 15 : 17} color={jt.lime} />
        </View>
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
  title: { fontSize: 20, lineHeight: 22, marginTop: 8, maxWidth: '96%', textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 }, zIndex: 2 },
  bar: { width: 26, height: 4, borderRadius: 2, backgroundColor: jt.lime, marginTop: 7, zIndex: 2 },
  desc: { marginTop: 7, maxWidth: '56%', fontSize: 12.5, lineHeight: 16, color: colors.onBlue, textShadowColor: lv.bg, textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 }, zIndex: 2 },
  footer: { zIndex: 3, position: 'absolute', left: PAD, bottom: PAD, right: PAD - 4, flexDirection: 'row', alignItems: 'center', gap: 5 },
  pill: { flexShrink: 1, height: BTN, borderRadius: BTN / 2, backgroundColor: jt.lime, paddingHorizontal: 12, justifyContent: 'center', boxShadow: lv.neuRaisedSm },
  pillText: { fontSize: 13.5, lineHeight: 16 },
  pillNarrow: { paddingHorizontal: 9 },
  pillTextNarrow: { fontSize: 11.5, lineHeight: 14 },
  arrowNarrow: { width: 30, height: 30, borderRadius: 15 },
  arrow: { width: BTN, height: BTN, borderRadius: BTN / 2, backgroundColor: lv.bg, alignItems: 'center', justifyContent: 'center', boxShadow: lv.neuRaisedSm },
});
