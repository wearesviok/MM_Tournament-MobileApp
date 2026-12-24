import type { DayKey } from './report';

/** Payments & Transactions: what the provider reported. Read only: no card, UPI or bank details ever reach the app. */
export type PaymentStatus = 'on_hold' | 'paid' | 'refunded' | 'failed';
export type RefundStep = 'asked' | 'sent' | 'received';
export type Payment = {
  id: string;
  /** Shown to the player and to support. */
  reference: string;
  /** What it was for (the tournament). */
  title: string;
  tournamentId?: string;
  /** null when the provider hasn't said yet. */
  date: DayKey | null;
  /** In paise, from the server: never worked out in the app. */
  amount: number;
  /** Missing when the gateway didn't say (the test gateway never does). */
  method?: 'upi' | 'card' | 'netbanking' | 'wallet';
  status: PaymentStatus;
  refund?: { amount: number; reason: 'withdrew' | 'not_approved' | 'cancelled'; asked: DayKey; sent?: DayKey; received?: DayKey };
  /** The organiser's or provider's PDF. */
  receiptUrl?: string;
};

/** ₹1,00,000 (Indian grouping); paise only when there are any. */
export function rupees(paise: number) {
  const whole = paise % 100 === 0;
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
const newest = (a: Payment, b: Payment) => (b.date ?? '9999').localeCompare(a.date ?? '9999') || b.id.localeCompare(a.id);
/** Receipts: money that was really taken (a hold or a failed payment has none). */
export const paymentTabs = (list: Payment[]) => {
  const all = [...list].sort(newest);
  return { payments: all, refunds: all.filter((p) => p.refund), receipts: all.filter((p) => p.status === 'paid' || p.status === 'refunded') };
};
export function refundSteps(r: NonNullable<Payment['refund']>): { step: RefundStep; date: DayKey | null; done: boolean }[] {
  return [
    { step: 'asked', date: r.asked, done: true },
    { step: 'sent', date: r.sent ?? null, done: !!r.sent },
    { step: 'received', date: r.received ?? null, done: !!r.received },
  ];
}
