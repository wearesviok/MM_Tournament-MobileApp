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
 * Club row (inside the lime Clubs container): 32 pt navy avatar with lime
 * initials · name · "Sport · N members" · Join (navy, lime text) or View
 * (navy outline) for members and restricted groups.
 */
export const GroupRow = memo(function GroupRow({ group: g, onOpen, onJoin }: { group: Group; onOpen: (id: string) => void; onJoin: (id: string) => void }) {
  const { t } = useT();
  const meta = t('home.clubMeta', { sport: t(`sports.${g.sport}`), n: g.members });
  const canJoin = !g.isMember && g.membership === 'open';
  return (
    <View style={styles.row}>
      <PressableScale
        onPress={() => onOpen(g.id)}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${g.name}. ${meta}.${g.isSample ? ' Sample data.' : ''}`}
        style={styles.main}
      >
        <View style={styles.avatar}>
          <Text variant="microBold" color="lime" maxFontSizeMultiplier={1}>
            {initials(g.name)}
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="bodySStrong" color="cardText" numberOfLines={1} style={styles.name} maxFontSizeMultiplier={MAXF}>
              {g.name}
            </Text>
            {g.isSample && <SampleTag />}
          </View>
          <Text variant="caption" color="cardTextMuted" numberOfLines={1} style={styles.small} maxFontSizeMultiplier={MAXF}>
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
        <Text variant="microBold" color={canJoin ? 'lime' : 'cardText'} numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {canJoin ? t('home.join') : t('home.view')}
        </Text>
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, marginBottom: 6, borderRadius: 14, backgroundColor: colors.surface },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: 12.5, lineHeight: 16, flexShrink: 1 },
  small: { fontSize: 10.5, lineHeight: 13 },
  btn: { minWidth: 56, height: 30, borderRadius: 99, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  join: { backgroundColor: colors.navy },
  view: { borderWidth: 1.5, borderColor: colors.navy },
});
