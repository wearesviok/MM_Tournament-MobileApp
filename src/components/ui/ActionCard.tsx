import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActionArt, type ActionArtKind } from '@/components/brand/HomeArt';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SampleTag } from './SampleTag';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export const ACTION_CARD = { height: 170, radius: 20 } as const;
/** Fixed-height card: cap font scaling so large system fonts never clip. */
const MAXF = 1.15;

export type ActionCardProps = {
  title: string;
  subtitle: string;
  description: string;
  metaLabel: string;
  /** Hidden (with its label) when undefined. */
  metaValue?: string;
  metaLoading?: boolean;
  isSample?: boolean;
  art: ActionArtKind;
  width: number;
  accessibilityHint?: string;
  onPress: () => void;
};

/**
 * Home action card. Same structure on every card so the rows align:
 * 26 pt heading · 17 pt sub-heading · 2-line description · meta bottom-left ·
 * lime disc illustration clipped by the bottom-right corner.
 */
export const ActionCard = memo(function ActionCard(p: ActionCardProps) {
  return (
    <PressableScale
      onPress={p.onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${p.title} ${p.subtitle}. ${p.description}${p.metaValue ? ` ${p.metaLabel}: ${p.metaValue}.` : ''}${p.isSample ? ' Sample data.' : ''}`}
      accessibilityHint={p.accessibilityHint}
      style={[styles.card, { width: p.width }]}
    >
      <View style={styles.art}>
        <ActionArt kind={p.art} />
      </View>
      <Text variant="cardHeading" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
        {p.title}
      </Text>
      <Text variant="cardSubheading" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
        {p.subtitle}
      </Text>
      {/* 2 lines at 390 pt; narrow phones (< 170 pt cards) get a 3rd line instead of an ellipsis. */}
      <Text variant="cardBody" color="cardTextSecondary" numberOfLines={p.width < 170 ? 3 : 2} style={styles.desc} maxFontSizeMultiplier={MAXF}>
        {p.description}
      </Text>
      {p.metaLoading ? (
        <SkeletonGroup style={styles.meta}>
          <Skeleton width={60} height={9} />
          <Skeleton width={40} height={15} style={styles.gap} />
        </SkeletonGroup>
      ) : p.metaValue ? (
        <View style={styles.meta}>
          <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.metaLabel} maxFontSizeMultiplier={MAXF}>
            {p.metaLabel}
          </Text>
          <View style={styles.valueRow}>
            <Text variant="metaLarge" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
              {p.metaValue}
            </Text>
            {p.isSample && <SampleTag />}
          </View>
        </View>
      ) : null}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    height: ACTION_CARD.height,
    borderRadius: ACTION_CARD.radius,
    backgroundColor: colors.cardSurface,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    overflow: 'hidden',
    boxShadow: '0px 4px 10px rgba(8,27,69,0.06)',
  },
  art: { position: 'absolute', right: -16, bottom: -16 },
  desc: { width: '92%', marginTop: 2 },
  meta: { position: 'absolute', left: 12, bottom: 12, maxWidth: '55%' },
  metaLabel: { fontSize: 11, lineHeight: 14 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  gap: { marginTop: 4 },
});
