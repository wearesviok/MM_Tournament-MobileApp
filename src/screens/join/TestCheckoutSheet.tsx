import { useCallback, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PressScale, T } from '@/screens/onboarding/kit';
import type { PaymentOrder, PaymentOutcome } from '@/services/tournaments';
import { jt } from '@/theme';
import { inr } from './format';

/**
 * Checkout for the backend's test payment provider: no money moves. The player picks the outcome.
 * `open(order)` shows the sheet and resolves once with the chosen outcome; closing the sheet is `cancelled`.
 */
export function useTestCheckout(): { sheet: ReactNode; open(order: PaymentOrder): Promise<PaymentOutcome> } {
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const pending = useRef<((o: PaymentOutcome) => void) | null>(null);

  const finish = useCallback((outcome: PaymentOutcome) => {
    const resolve = pending.current;
    pending.current = null;
    setOrder(null);
    resolve?.(outcome);
  }, []);

  const open = useCallback((o: PaymentOrder) => {
    pending.current?.('cancelled'); // never leave an earlier promise hanging
    return new Promise<PaymentOutcome>((resolve) => {
      pending.current = resolve;
      setOrder(o);
    });
  }, []);

  const sheet = <TestCheckoutSheet order={order} onDone={finish} />;
  return { sheet, open };
}

export function TestCheckoutSheet({ order, onDone }: { order: PaymentOrder | null; onDone: (o: PaymentOutcome) => void }) {
  return (
    <BottomSheet visible={!!order} onClose={() => onDone('cancelled')} title="Pay (test)">
      {order && (
        <View style={styles.body}>
          <T size={28} w={900} color={jt.ink}>
            {inr(order.amount)}
          </T>
          <T size={14} color={jt.mute} lh={20}>
            Test payment: no money moves
          </T>
          <PressScale scale={0.97} onPress={() => onDone('success')} accessibilityRole="button" style={[styles.btn, styles.primary]}>
            <T size={16} w={900} color={jt.lime}>
              Pay {inr(order.amount)}
            </T>
          </PressScale>
          <PressScale scale={0.97} onPress={() => onDone('failed')} accessibilityRole="button" style={[styles.btn, styles.secondary]}>
            <T size={15} w={800} color={jt.danger}>
              Simulate failure
            </T>
          </PressScale>
          <PressScale scale={0.97} onPress={() => onDone('cancelled')} accessibilityRole="button" style={[styles.btn, styles.secondary]}>
            <T size={15} w={800} color={jt.ink}>
              Cancel
            </T>
          </PressScale>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingBottom: 8 },
  btn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: jt.deep, marginTop: 8 },
  secondary: { backgroundColor: jt.cool },
});
