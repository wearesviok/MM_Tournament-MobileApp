import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { ch } from '@/theme';
import { FieldButton, fromDate, toDate, type DateFieldProps } from './DateFieldBase';

/** Phones: the native date picker (Android dialog; iOS inline calendar in a sheet with Done). */
export function DateField({ label, value, min, max, onChange, variant, error }: DateFieldProps) {
  const [ios, setIos] = useState<Date | null>(null);
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toDate(value),
        mode: 'date',
        minimumDate: toDate(min),
        maximumDate: toDate(max),
        onValueChange: (_e, d) => onChange(fromDate(d)),
      });
    } else setIos(toDate(value));
  };
  const done = () => {
    if (ios) onChange(fromDate(ios));
    setIos(null);
  };
  return (
    <>
      <FieldButton label={label} value={value} onPress={open} variant={variant} error={error} />
      {Platform.OS === 'ios' && (
        <Modal visible={ios !== null} transparent animationType="fade" onRequestClose={() => setIos(null)}>
          <Pressable style={styles.scrim} onPress={() => setIos(null)} accessibilityLabel="Close" />
          <View style={styles.card}>
            {ios && (
              <DateTimePicker
                value={ios}
                mode="date"
                display="inline"
                minimumDate={toDate(min)}
                maximumDate={toDate(max)}
                accentColor={ch.navy}
                onValueChange={(_e, d) => setIos(d)}
              />
            )}
            <Pressable onPress={done} accessibilityRole="button" style={styles.done}>
              <T size={16} w={800} color={ch.navy}>
                Done
              </T>
            </Pressable>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: ch.overlay },
  card: { marginTop: 'auto', marginBottom: 'auto', marginHorizontal: 16, backgroundColor: ch.white, borderRadius: 22, padding: 12, gap: 8 },
  done: { height: 48, borderRadius: 24, backgroundColor: ch.neon, alignItems: 'center', justifyContent: 'center' },
});
