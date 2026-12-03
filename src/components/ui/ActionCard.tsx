import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActionArt, type ActionArtKind } from '@/components/home/ActionArt';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export const ACTION_CARD_H = 184;
const ART = 66;
const ARROW_W = 40;
const MAXF = 1.15; // fixed-height card: cap scaling so large system fonts never clip

/**
 * Home action card (reference design): big heavy heading, short description,
 * lime count pill bottom-left ("From ₹500", "25+ teams") and a navy/lime
 * line illustration bottom-right. The pill hides when there is no data.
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
  isSample,
  hint,
  onPress,
}: {
  title: string;
  description: string;
  art: ActionArtKind;
  width: number;
  /** Bold part of the pill, e.g. "₹500" or "25+". */
  metaValue?: string;
  /** Smaller text after the value, e.g. "teams". */
  metaLabel?: string;
  /** Bold text before the value, e.g. "From". */
  metaPrefix?: string;
  metaLoading?: boolean;
  isSample?: boolean;
  hint?: string;
  onPress: () => void;
}) {
  const pill = metaValue ? [metaPrefix, metaValue, metaLabel].filter(Boolean).join(' ') : '';
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${pill ? `. ${pill}` : ''}`}
      accessibilityHint={hint}
      style={[styles.card, { width }]}
    >
      <Text variant="actionTitle" color="blueDeep" numberOfLines={2} maxFontSizeMultiplier={MAXF}>
        {title}
      </Text>
      {/* Narrower than the card so it never runs under the illustration. */}
      <Text variant="v2Meta" color="ink" numberOfLines={3} style={[styles.desc, { maxWidth: width - 16 - ART - 14 }]} maxFontSizeMultiplier={MAXF}>
        {description}
      </Text>

      <View style={styles.art}>
        <ActionArt kind={art} size={ART} />
      </View>

      {/* Small lime arrow pill (reference button), bottom-right. */}
      <View style={styles.arrow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <MaterialCommunityIcons name="arrow-right" size={20} color={colors.ink} />
      </View>

      <View style={[styles.bottom, { maxWidth: width - 28 - ARROW_W - 8 }]}>
        {metaLoading ? (
          <SkeletonGroup>
            <Skeleton width={84} height={28} r={14} />
          </SkeletonGroup>
        ) : metaValue ? (
          <>
            <View style={styles.pill}>
              {metaPrefix && (
                <Text variant="v2BodyBold" color="ink" style={[styles.pillStrong, styles.gapR]} maxFontSizeMultiplier={MAXF}>
                  {metaPrefix}
                </Text>
              )}
              <Text variant="v2BodyBold" color="ink" style={styles.pillStrong} maxFontSizeMultiplier={MAXF}>
                {metaValue}
              </Text>
              {metaLabel && (
                <Text variant="v2SmallBold" color="ink" numberOfLines={1} style={styles.gapL} maxFontSizeMultiplier={MAXF}>
                  {metaLabel}
                </Text>
              )}
            </View>
          </>
        ) : null}
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: ACTION_CARD_H,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    overflow: 'hidden',
    boxShadow: `0px 6px 16px ${colors.shadowSoft}`,
  },
  desc: { marginTop: 4 },
  art: { position: 'absolute', right: 10, bottom: 50 },
  arrow: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: ARROW_W,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 4px 12px ${colors.limeShadow}`,
  },
  bottom: { position: 'absolute', left: 14, bottom: 14, gap: 4, alignItems: 'flex-start' },
  pill: { flexDirection: 'row', alignItems: 'baseline', backgroundColor: colors.lime, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
  pillStrong: { fontSize: 14 },
  gapR: { marginRight: 4 },
  gapL: { marginLeft: 4 },
});
