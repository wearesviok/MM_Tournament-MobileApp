import { CHECKOUT_SCRIPT, type CheckoutOptions, type CheckoutProof } from './razorpay.types';

type Checkout = new (o: object) => { open(): void };
const loaded = () => (window as unknown as { Razorpay?: Checkout }).Razorpay;

const load = () =>
  new Promise<Checkout>((resolve, reject) => {
    if (loaded()) return resolve(loaded()!);
    const s = document.createElement('script');
    s.src = CHECKOUT_SCRIPT;
    s.onload = () => resolve(loaded()!);
    s.onerror = () => {
      s.remove();
      reject(new Error('Couldn’t open the payment page. Check your connection.'));
    };
    document.body.appendChild(s);
  });

/** Null when the player closes it without paying. */
export async function openCheckout(options: CheckoutOptions): Promise<CheckoutProof | null> {
  const Razorpay = await load();
  return new Promise((resolve) => new Razorpay({ ...options, handler: resolve, modal: { ondismiss: () => resolve(null) } }).open());
}
