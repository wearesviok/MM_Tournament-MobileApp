import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Group } from '@/data/types';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { SampleTag } from './SampleTag';
import { Text } from './Text';

const MAXF = 1.3;
const initials = (name: string) =>
  name
    .split(' ')
    .filter((w) => /[A-Za-z]/.test(w[0] ?? ''))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/**
 * v2 club row: 36 pt blue avatar (lime initials) · name · "Sport · N members" ·
 * "Join" (lime, deep-blue text) or "View" (blue outline) for members / restricted clubs.
 */
export const ClubRow = memo(function ClubRow({ group: g, onOpen, onJoin }: { group: Group; onOpen: (id: string) => void; onJoin: (id: string) => void }) {
  const { t } = useT();
  const meta = t('home.clubMeta', { sport: t(`sports.${g.sport}`), n: g.members });
  const canJoin = !g.isMember && g.membership === 'open';
  return (
    <View style={styles.row}>
      <PressableScale onPress={() => onOpen(g.id)} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={`${g.name}. ${meta}.${g.isSample ? ' Sample data.' : ''}`} style={styles.main}>
        <View style={styles.avatar}>
          <Text variant="v2BodyBold" color="lime" maxFontSizeMultiplier={1}>
            {initials(g.name)}
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="v2Name" color="ink" numberOfLines={2} style={styles.name} maxFontSizeMultiplier={MAXF}>
              {g.name}
            </Text>
            {g.isSample && <SampleTag />}
          </View>
          <Text variant="v2Meta" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {meta}
          </Text>
        </View>
      </PressableScale>
      <PressableScale
        onPress={() => (canJoin ? onJoin(g.id) : onOpen(g.id))}
        accessibilityRole="button"
        accessibilityLabel={`${canJoin ? t('home.join') : t('home.view')} ${g.name}`}
        hitSlop={8}
        style={[styles.btn, canJoin ? styles.join : styles.view]}
      >
        <Text variant="v2BodyBold" color={canJoin ? 'blueDeep' : 'blue'} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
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
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6 },
  name: { flexShrink: 1 },
  btn: { minWidth: 64, height: 34, borderRadius: 99, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  join: { backgroundColor: colors.lime },
  view: { borderWidth: 1.5, borderColor: colors.blue },
});
