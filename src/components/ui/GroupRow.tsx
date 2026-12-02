import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Group } from '@/data/types';
import { useT } from '@/i18n';
import { colors, radius, spacing, touch } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

const initials = (name: string) =>
  name
    .split(' ')
    .filter((w) => /[A-Za-z]/.test(w[0] ?? ''))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/**
 * Club / community row: initials avatar · name · sport + area + members ·
 * "Join" (navy with lime text) or "View" (outlined) when already a member or
 * when membership is restricted.
 */
export const GroupRow = memo(function GroupRow({
  group: g,
  onOpen,
  onJoin,
}: {
  group: Group;
  onOpen: (id: string) => void;
  onJoin: (id: string) => void;
}) {
  const { t } = useT();
  const meta = t('home.clubMeta', { sport: t(`sports.${g.sport}`), area: g.area, n: g.members });
  const canJoin = !g.isMember && g.membership === 'open';
  return (
    <View style={styles.row}>
      <PressableScale
        onPress={() => onOpen(g.id)}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${g.name}. ${meta}.${g.isSample ? ` ${t('home.sample')}.` : ''}`}
        style={styles.main}
      >
        <View style={styles.avatar}>
          <Text variant="bodyStrong" color="navy">
            {initials(g.name)}
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="bodyStrong" numberOfLines={2} style={styles.shrink}>
              {g.name}
            </Text>
            {g.isSample && (
              <View style={styles.sample}>
                <Text variant="caption" color="textSecondary">
                  {t('home.sample')}
                </Text>
              </View>
            )}
          </View>
          <Text variant="bodyS" color="textSecondary" numberOfLines={2}>
            {meta}
          </Text>
        </View>
      </PressableScale>
      <PressableScale
        onPress={() => (canJoin ? onJoin(g.id) : onOpen(g.id))}
        accessibilityRole="button"
        accessibilityLabel={`${canJoin ? t('home.join') : t('home.view')} ${g.name}`}
        style={[styles.btn, canJoin ? styles.join : styles.viewBtn]}
      >
        <Text variant="buttonS" color={canJoin ? 'lime' : 'navy'}>
          {canJoin ? t('home.join') : t('home.view')}
        </Text>
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navyTint, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  shrink: { flexShrink: 1 },
  sample: { borderRadius: radius.xs, paddingHorizontal: 5, borderWidth: 1, borderColor: colors.border },
  btn: { minHeight: touch.min, minWidth: 68, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  join: { backgroundColor: colors.navy },
  viewBtn: { borderWidth: 1.5, borderColor: colors.navy },
});
