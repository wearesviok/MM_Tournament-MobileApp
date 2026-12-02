import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActionArt, type ActionArtKind } from '@/components/brand/HomeArt';
import { colors, radius } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { Text } from './Text';

export const ACTION_CARD = { height: 180, radius: 22, art: 92 } as const;
/** Fixed-height card: cap font scaling so large system fonts never clip. */
const MAX_SCALE = 1.15;

export type ActionCardProps = {
  title: string;
  /** Second heading line, e.g. "Tournament" under "Join". */
  subtitle?: string;
  description: string;
  /** Meta block (bottom-left). Hidden when `metaValue` is undefined. */
  metaLabel?: string;
  metaValue?: string;
  metaLoading?: boolean;
  /** DEV sample meta: shows a small "Sample" tag. */
  sampleLabel?: string;
  art: ActionArtKind;
  width: number;
  accessibilityHint?: string;
  onPress: () => void;
};

/**
 * Home action card (180 pt tall): heading (+ sub-heading), two-line
 * description, meta block bottom-left, 92 pt illustration bottom-right
 * clipped by the 22 pt radius.
 */
export const ActionCard = memo(function ActionCard(p: ActionCardProps) {
  // Illustration is 92 pt on a 172+ pt card; scales down with narrower cards.
  const art = Math.round(ACTION_CARD.art * Math.min(1, p.width / 172));
  const heading = p.subtitle ? `${p.title} ${p.subtitle}` : p.title;
  return (
    <PressableScale
      onPress={p.onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${heading}. ${p.description}${p.metaValue ? ` ${p.metaLabel ?? ''} ${p.metaValue}.` : ''}${p.sampleLabel ? ` ${p.sampleLabel}.` : ''}`}
      accessibilityHint={p.accessibilityHint}
      style={[styles.card, { width: p.width }]}
    >
      <View style={[styles.artWrap, { transform: [{ scale: art / ACTION_CARD.art }] }, { right: -(ACTION_CARD.art - art) / 2, bottom: -(ACTION_CARD.art - art) / 2 }]}>
        <ActionArt kind={p.art} />
      </View>
      <View style={styles.text}>
        <Text variant="cardHeading" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
          {p.title}
        </Text>
        {p.subtitle && (
          <Text variant="cardSubheading" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={styles.sub}>
            {p.subtitle}
          </Text>
        )}
        {/* 2 lines at 390 pt; a 3rd line is allowed on narrow phones instead of truncating. */}
        <Text variant="cardBody" color="cardTextSecondary" numberOfLines={3} maxFontSizeMultiplier={MAX_SCALE} style={styles.desc}>
          {p.description}
        </Text>
      </View>
      {p.metaLoading ? (
        <SkeletonGroup style={styles.meta}>
          <Skeleton width={70} height={10} />
          <Skeleton width={44} height={16} style={styles.metaGap} />
        </SkeletonGroup>
      ) : p.metaValue ? (
        <View style={[styles.meta, { maxWidth: p.width - art + 8 }]}>
          {p.metaLabel && (
            <Text variant="metaSmall" color="cardTextSecondary" numberOfLines={2} maxFontSizeMultiplier={MAX_SCALE}>
              {p.metaLabel}
            </Text>
          )}
          <View style={styles.valueRow}>
            <Text variant="metaLarge" color="cardText" numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
              {p.metaValue}
            </Text>
            {p.sampleLabel && (
              <View style={styles.sample}>
                <Text variant="tileLabel" color="cardTextSecondary" maxFontSizeMultiplier={1}>
                  {p.sampleLabel}
                </Text>
              </View>
            )}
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
    borderColor: 'rgba(8,27,69,0.04)',
    boxShadow: '0px 4px 12px rgba(8,27,69,0.08)',
    overflow: 'hidden',
    paddingTop: 12,
    paddingLeft: 12,
  },
  artWrap: { position: 'absolute', right: 0, bottom: 0 },
  text: { paddingRight: 12 },
  sub: { marginTop: -2 },
  desc: { marginTop: 4 },
  meta: { position: 'absolute', left: 12, bottom: 14 },
  metaGap: { marginTop: 4 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sample: { borderRadius: radius.xs, borderWidth: 1, borderColor: 'rgba(8,27,69,0.15)', paddingHorizontal: 3, backgroundColor: colors.cardSurface },
});
