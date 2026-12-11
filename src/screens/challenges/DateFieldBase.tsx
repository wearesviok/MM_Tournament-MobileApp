import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { dayLabel, ymdOf } from '@/services/challengeBrowse';
import { ch } from '@/theme';

/** A date field: `value`, `min`, `max` are YYYY-MM-DD; `onChange` gets YYYY-MM-DD. */
export type DateFieldProps = { label: string; value: string; min: string; max: string; onChange: (ymd: string) => void };

export const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
export const fromDate = (d: Date) => ymdOf(d);

/** Label above a 46 px field showing "1 Nov 2026"; tapping opens the picker. */
export function FieldButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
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
});
