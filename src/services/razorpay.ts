import { useSyncExternalStore } from 'react';
import type { CheckoutOptions, CheckoutProof } from './razorpay.types';

/** On a phone the checkout is a web page shown by <RazorpayHost />; this hands it the order and waits. */
type Request = { options: CheckoutOptions; done: (proof: CheckoutProof | null) => void };
let request: Request | null = null;
const subs = new Set<() => void>();
const set = (r: Request | null) => {
  request = r;
  subs.forEach((f) => f());
};

/** Null when the player closes it without paying. */
export const openCheckout = (options: CheckoutOptions): Promise<CheckoutProof | null> =>
  new Promise((resolve) => {
    request?.done(null);
    set({
      options,
      done: (proof) => {
        set(null);
        resolve(proof);
      },
    });
  });

export const useCheckoutRequest = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => request,
    () => request,
  );
