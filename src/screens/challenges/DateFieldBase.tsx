import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { dayLabel, ymdOf } from '@/services/challengeBrowse';
import { ch } from '@/theme';

/** A date field: `value`, `min`, `max` are YYYY-MM-DD; `onChange` gets YYYY-MM-DD. */
export type DateFieldProps = {
  label: string;
  value: string;
  min: string;
  max: string;
  onChange: (ymd: string) => void;
  /** 'underline': grey caps label over an underlined value. 'field': grey caps label over a 48 pt grey-bordered box (the tournament form). Default: the boxed field. */
  variant?: 'box' | 'underline' | 'field';
  /** 'field' only: red border. */
  error?: boolean;
};

export const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
export const fromDate = (d: Date) => ymdOf(d);

/** Label above a 46 px field showing "1 Nov 2026"; tapping opens the picker. */
export function FieldButton({
  label,
  value,
  onPress,
  variant = 'box',
  error,
}: {
  label: string;
  value: string;
  onPress: () => void;
  variant?: 'box' | 'underline' | 'field';
  error?: boolean;
}) {
  if (variant === 'field')
    return (
      <View style={styles.fWrap}>
        <T size={12} w={700} color="#8A94B2" em={0.066} upper numberOfLines={1}>
          {label}
        </T>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${dayLabel(value)}. Change date`}
          style={({ pressed }) => [styles.fBox, error && styles.fErr, pressed && styles.pressed]}
        >
          <T size={15} w={700} color="#071B49" numberOfLines={1} style={styles.flex}>
            {dayLabel(value)}
          </T>
          <Ionicons name="calendar-outline" size={16} color="#8A94B2" />
        </Pressable>
      </View>
    );
  if (variant === 'underline')
    return (
      <View style={styles.uWrap}>
        <T size={12} w={700} color="#8A94B2" em={0.066} upper>
          {label}
        </T>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${dayLabel(value)}. Change date`}
          style={({ pressed }) => [styles.under, pressed && styles.pressed]}
        >
          <T size={16} w={600} color="#071B49" numberOfLines={1} style={styles.flex}>
            {dayLabel(value)}
          </T>
          <Ionicons name="calendar-outline" size={16} color="#8A94B2" />
        </Pressable>
      </View>
    );
  return (
    <View style={styles.wrap}>
      <T size={12} w={700} color={ch.muted}>
        {label}
      </T>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${dayLabel(value)}. Change date`}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <T size={15} w={700} color={ch.navy} numberOfLines={1} style={styles.flex}>
          {dayLabel(value)}
        </T>
        <Ionicons name="calendar-outline" size={16} color={ch.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, gap: 6 },
  flex: { flex: 1, minWidth: 0 },
  field: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ch.navy,
    backgroundColor: ch.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pressed: { opacity: 0.75 },
  fWrap: { flex: 1, minWidth: 0, gap: 8 },
  fBox: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DFE4EE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fErr: { borderColor: '#C8323B' },
  uWrap: { flex: 1, minWidth: 0 },
  under: { minHeight: 44, borderBottomWidth: 1.5, borderBottomColor: '#DCE2EE', flexDirection: 'row', alignItems: 'center', gap: 6 },
});
