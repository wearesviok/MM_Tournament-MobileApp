import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { SportArt } from '@/components/brand/SportArt';
import type { Highlight } from '@/data/types';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { compactNumber, formatDuration } from '@/utils/format';
import { Card } from './Card';
import { Text } from './Text';

/** 9:16 thumbnail for vertical highlight clips (drawn art until real video). */
export function HighlightThumb({ clip, onPress, width = 148 }: { clip: Highlight; onPress?: () => void; width?: number }) {
  const { t } = useT();
  const tag = clip.tag === 'goal-of-the-week' ? t('common.goalOfWeek') : clip.tag === 'best-performance' ? t('common.bestPerformance') : null;
  return (
    <Card
      tone="navy"
      onPress={onPress}
      style={[styles.card, { width, height: (width * 16) / 10.5 }]}
      accessibilityLabel={`${tag ? `${tag}. ` : ''}${clip.title}, ${clip.athleteName}. ${formatDuration(clip.durationSec)}. ${t('common.views', { n: compactNumber(clip.views) })}`}
      accessibilityHint="Plays the highlight"
    >
      <SportArt sport={clip.sport} style={StyleSheet.absoluteFill} seed={clip.id.length + clip.views} iconSize={0} />
      <View style={styles.shade} />
      {tag && (
        <View style={styles.tag}>
          <Ionicons name="star" size={10} color={colors.navy} />
          <Text variant="caption" color="onLime" style={styles.tagText}>
            {tag}
          </Text>
        </View>
      )}
      <View style={styles.play}>
        <Ionicons name="play" size={22} color={colors.navy} style={styles.playIcon} />
      </View>
      <View style={styles.meta}>
        <Text variant="bodySStrong" color="onNavy" numberOfLines={2}>
          {clip.title}
        </Text>
        <Text variant="caption" color="onNavySecondary" numberOfLines={1}>
          {clip.athleteName}
        </Text>
        <View style={styles.row}>
          <Ionicons name="eye-outline" size={12} color={colors.onNavyMuted} />
          <Text variant="caption" color="onNavyMuted">
            {compactNumber(clip.views)}
          </Text>
          <Text variant="caption" color="onNavyMuted">
            · {formatDuration(clip.durationSec)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(11,22,51,0.35)' },
  tag: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    height: 20,
  },
  tagText: { fontSize: 10.5 },
  play: {
    position: 'absolute',
    top: '34%',
    alignSelf: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { marginLeft: 3 },
  meta: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
});
