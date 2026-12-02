import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { PressableScale } from './Pressable';
import { Text } from './Text';

type MCI = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type ActionCardProps = {
  title: string;
  description: string;
  /** Main illustration glyph, drawn inside the card's top-right corner. */
  icon: MCI;
  /** Small secondary glyph overlapping the main one (makes each card distinct). */
  badgeIcon?: MCI;
  /** Optional meta line, e.g. "From ₹300". */
  meta?: string;
  /** Shows a lock + "Sign-in required" hint for guests. */
  locked?: boolean;
  lockedLabel?: string;
  onPress: () => void;
};

export const ACTION_CARD_MIN_HEIGHT = 196;

/**
 * Home quick-action card. All four share size, padding and type scale:
 * illustration (top right), heading, description, optional meta line.
 */
export const ActionCard = memo(function ActionCard({ title, description, icon, badgeIcon, meta, locked, lockedLabel, onPress }: ActionCardProps) {
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}${meta ? ` ${meta}.` : ''}${locked && lockedLabel ? ` ${lockedLabel}.` : ''}`}
      style={styles.card}
    >
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no">
        <View style={styles.disc}>
          <MaterialCommunityIcons name={icon} size={28} color={colors.lime} />
        </View>
        {badgeIcon && (
          <View style={styles.badge}>
            <MaterialCommunityIcons name={badgeIcon} size={14} color={colors.navy} />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <Text variant="h3" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="bodyS" color="textSecondary" numberOfLines={4}>
          {description}
        </Text>
      </View>
      {(meta || locked) && (
        <View style={styles.meta}>
          {locked && <Ionicons name="lock-closed" size={12} color={colors.textSecondary} />}
          <Text variant="caption" color={meta ? 'success' : 'textSecondary'} numberOfLines={1}>
            {meta ?? lockedLabel}
          </Text>
        </View>
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: ACTION_CARD_MIN_HEIGHT,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  art: { alignSelf: 'flex-end', width: 56, height: 52 },
  disc: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    left: -4,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  text: { flex: 1, gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
