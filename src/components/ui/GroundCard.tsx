import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { MapArt } from '@/components/brand/MapArt';
import type { Ground } from '@/data/types';
import { useT } from '@/i18n';
import { colors, radius, spacing, touch } from '@/theme';
import { formatINR } from '@/utils/format';
import { Button } from './Button';
import { Card } from './Card';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export function GroundCard({
  ground,
  onPress,
  onBook,
  onSave,
}: {
  ground: Ground;
  onPress?: () => void;
  onBook?: () => void;
  onSave?: () => void;
}) {
  const { t } = useT();
  const price = ground.pricePerHour === 0 ? t('common.free') : `${formatINR(ground.pricePerHour)}${t('common.perHour')}`;
  return (
    <Card onPress={onPress} style={styles.card} accessibilityLabel={`${ground.name}, ${ground.area}, ${t('common.km', { n: ground.distanceKm })}. ${price}. ${t('common.rated', { n: ground.rating })}.`}>
      <View>
        <MapArt seed={ground.name.length} style={styles.map} />
        <Pressable onPress={onSave} accessibilityRole="button" accessibilityLabel={t('common.save', { name: ground.name })} style={styles.save} hitSlop={4}>
          <Ionicons name="bookmark-outline" size={18} color={colors.navy} />
        </Pressable>
        {ground.floodlit && (
          <View style={styles.flood}>
            <Ionicons name="bulb" size={11} color={colors.lime} />
            <Text variant="caption" color="onNavy">
              {t('home.groundsFloodlit')}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <Text variant="h3" numberOfLines={1}>
          {ground.name}
        </Text>
        <View style={styles.row}>
          <Ionicons name="location-outline" size={13} color={colors.textSecondary} />
          <Text variant="bodyS" color="textSecondary" numberOfLines={1} style={styles.flex}>
            {ground.area} · {t('common.km', { n: ground.distanceKm })}
          </Text>
          <Ionicons name="star" size={12} color={colors.warning} />
          <Text variant="bodySStrong">{ground.rating.toFixed(1)}</Text>
        </View>
        <View style={styles.footer}>
          <View style={styles.sports}>
            {ground.sports.slice(0, 3).map((s) => (
              <View key={s} style={styles.sport}>
                <SportIcon sport={s} size={14} color="navy" />
              </View>
            ))}
          </View>
          <Text variant="bodyStrong">{price}</Text>
        </View>
        <Button label={t('common.book')} size="sm" variant="secondary" icon="calendar-outline" onPress={onBook} fullWidth />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { width: 236 },
  map: { height: 96 },
  save: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scale: 0.82 }],
  },
  flood: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.navy,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    height: 20,
  },
  body: { padding: spacing.md, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 2 },
  sports: { flexDirection: 'row', gap: 4 },
  sport: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.navyTint, alignItems: 'center', justifyContent: 'center' },
});
