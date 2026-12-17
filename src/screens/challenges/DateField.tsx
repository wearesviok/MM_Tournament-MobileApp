import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { dayLabel, ymdOf } from '@/services/challengeBrowse';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { FieldButton, type DateFieldProps } from './DateFieldBase';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** Web: a calendar popover (the native picker has no web version). Phones use DateField.native.tsx. */
export function DateField({ label, value, min, max, onChange, variant, error }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => value.slice(0, 7));
  const show = () => {
    setMonth(value.slice(0, 7));
    setOpen(true);
  };
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => ymdOf(new Date(y, m - 1, i + 1)))];
  while (cells.length % 7) cells.push(null);
  const shift = (k: number) => setMonth(ymdOf(new Date(y, m - 1 + k, 1)).slice(0, 7));
  const canPrev = ymdOf(new Date(y, m - 1, 0)) >= min;
  const canNext = ymdOf(new Date(y, m, 1)) <= max;
  const today = ymdOf(new Date());

  return (
    <>
      <FieldButton label={label} value={value} onPress={show} variant={variant} error={error} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <View style={styles.pop} accessibilityLabel={`${label} date`} role="dialog">
          <View style={styles.head}>
            <Pressable onPress={() => shift(-1)} disabled={!canPrev} accessibilityRole="button" accessibilityLabel="Previous month" style={[styles.nav, !canPrev && styles.off]}>
              <Ionicons name="chevron-back" size={20} color={ch.navy} />
            </Pressable>
            <Heavy size={18} style={styles.title}>
              {MONTHS[m - 1]} {y}
            </Heavy>
            <Pressable onPress={() => shift(1)} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Next month" style={[styles.nav, !canNext && styles.off]}>
              <Ionicons name="chevron-forward" size={20} color={ch.navy} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {DOW.map((d) => (
              <View key={d} style={styles.cell}>
                <T size={12} w={700} color={ch.muted}>
                  {d}
                </T>
              </View>
            ))}
            {cells.map((d, i) => {
              if (!d) return <View key={`e${i}`} style={styles.cell} />;
              const disabled = d < min || d > max;
              const on = d === value;
              return (
                <Pressable
                  key={d}
                  disabled={disabled}
                  onPress={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={dayLabel(d)}
                  accessibilityState={{ selected: on, disabled }}
                  style={styles.cell}
                >
                  <View style={[styles.day, on && styles.dayOn, !on && d === today && styles.today]}>
                    <T size={14} w={on ? 800 : 600} color={on ? ch.white : disabled ? ch.border : ch.navy}>
                      {Number(d.slice(8))}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: ch.overlay },
  pop: {
    marginTop: 'auto',
    marginBottom: 'auto',
    alignSelf: 'center',
    width: 320,
    maxWidth: '92%',
    backgroundColor: ch.white,
    borderRadius: 20,
    padding: 12,
    gap: 8,
    boxShadow: ch.cardShadow,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, textAlign: 'center' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.25 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: ch.navy },
  today: { borderWidth: 1.5, borderColor: ch.border },
});
