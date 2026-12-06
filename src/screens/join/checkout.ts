import {
  SlotTakenError,
  type PaymentOrder,
  type PaymentOutcome,
  type PaymentProof,
  type RegisterInput,
  type RegisterResult,
  type Registration,
} from '@/services/tournaments.model';

export type CheckoutResult =
  | { kind: 'confirmed'; registration: Registration }
  | { kind: 'waitlisted'; registrationId: string }
  | { kind: 'cancelled' }
  | { kind: 'failed' }
  | { kind: 'slot-taken' };

/** The service calls the checkout needs (the facade functions in the app, jest fns in tests). */
export type CheckoutDeps = {
  register: (input: RegisterInput) => Promise<RegisterResult>;
  pay: (order: PaymentOrder) => Promise<PaymentOutcome>;
  confirm: (registrationId: string, proof?: PaymentProof) => Promise<Registration>;
  release: (registrationId: string) => Promise<void>;
};

/**
 * Register → (pay → confirm | release). No UI here:
 * - no payment order: a confirmed registration is a free entry, anything else is a waitlist place;
 * - a cancelled or failed payment gives the held slot back;
 * - the test gateway confirms with `{ testOutcome: 'success' }`.
 */
export async function runCheckout(input: RegisterInput, deps: CheckoutDeps): Promise<CheckoutResult> {
  let res: RegisterResult;
  try {
    res = await deps.register(input);
  } catch (e) {
    if (e instanceof SlotTakenError) return { kind: 'slot-taken' };
    throw e;
  }
  const { registrationId, registration, paymentOrder } = res;
  if (!paymentOrder) {
    return registration?.status === 'confirmed' ? { kind: 'confirmed', registration } : { kind: 'waitlisted', registrationId };
  }
  let outcome: PaymentOutcome;
  try {
    outcome = await deps.pay(paymentOrder);
  } catch (e) {
    await deps.release(registrationId);
    throw e;
  }
  if (outcome !== 'success') {
    await deps.release(registrationId);
    return { kind: outcome };
  }
  const confirmed = await deps.confirm(registrationId, paymentOrder.provider === 'test' ? { testOutcome: 'success' } : undefined);
  return { kind: 'confirmed', registration: confirmed };
}

export type ResumeResult = { kind: 'confirmed'; registration: Registration } | { kind: 'cancelled' } | { kind: 'failed' } | { kind: 'no-order' };

export type ResumeDeps = Pick<CheckoutDeps, 'pay' | 'confirm'> & {
  /** Re-reads the hold's order (the server creates a waitlist offer's order on the next read). */
  loadOrder: () => Promise<PaymentOrder | null>;
};

/**
 * Pay for an existing unpaid hold (`payment-pending`: a checkout that didn't finish, or a waitlist offer) and confirm
 * the same registration. Unlike `runCheckout`, a cancelled or failed payment keeps the hold: it is the player's place
 * until it expires, and they can try again.
 */
export async function resumeCheckout(hold: { registrationId: string; paymentOrder?: PaymentOrder | null }, deps: ResumeDeps): Promise<ResumeResult> {
  const order = hold.paymentOrder ?? (await deps.loadOrder());
  if (!order) return { kind: 'no-order' };
  const outcome = await deps.pay(order);
  if (outcome !== 'success') return { kind: outcome };
  const registration = await deps.confirm(hold.registrationId, order.provider === 'test' ? { testOutcome: 'success' } : undefined);
  return { kind: 'confirmed', registration };
}
