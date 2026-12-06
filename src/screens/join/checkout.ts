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
