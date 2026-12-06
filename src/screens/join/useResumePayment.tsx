import { useCallback, useState, type ReactNode } from 'react';
import { useT } from '@/i18n';
import { confirmPayment, myUpcoming, startPayment, type PaymentOrder, type Registration } from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useToast } from '@/state/toast';
import { resumeCheckout } from './checkout';
import { joinErrorMessage } from './registerLogic';
import { useTestCheckout } from './TestCheckoutSheet';

export type PendingHold = { registrationId: string; paymentOrder?: PaymentOrder | null; tournament?: { name: string } };

/**
 * "Pay now" for an existing unpaid hold or waitlist offer: pays its order (re-reading the upcoming list when the
 * server hasn't created one yet) and confirms the same registration. Render `sheet` once in the screen.
 * Resolves with the confirmed registration, or null (cancelled, failed, or an error already shown as a toast).
 */
export function useResumePayment(): { sheet: ReactNode; resume: (hold: PendingHold) => Promise<Registration | null>; busyId: string | null } {
  const testCheckout = useTestCheckout();
  const { open } = testCheckout;
  const toast = useToast();
  const { t } = useT();
  const { bump, centre } = useJoin();
  const [busyId, setBusyId] = useState<string | null>(null);

  const resume = useCallback(
    async (hold: PendingHold): Promise<Registration | null> => {
      setBusyId(hold.registrationId);
      try {
        const res = await resumeCheckout(hold, {
          pay: (order) => (order.provider === 'test' ? open(order) : startPayment(order)),
          confirm: confirmPayment,
          loadOrder: async () => (await myUpcoming(centre)).find((e) => e.registrationId === hold.registrationId)?.paymentOrder ?? null,
        });
        if (res.kind === 'no-order') toast.show(t('join.noOrderYet'));
        else if (res.kind === 'failed') toast.show(t('join.paymentFailed'));
        if (res.kind !== 'confirmed') return null;
        toast.show(t('join.paidIn', { name: hold.tournament?.name ?? 'this tournament' }));
        bump();
        return res.registration;
      } catch (e) {
        toast.show(joinErrorMessage(e)); // e.g. HOLD_EXPIRED, PAYMENT_FAILED, gateway errors: the server's words
        bump(); // the hold may be gone now
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [open, toast, t, bump, centre],
  );

  return { sheet: testCheckout.sheet, resume, busyId };
}
