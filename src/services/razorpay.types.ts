/** What Razorpay Checkout is opened with: the server's order. Card and UPI details are typed into Razorpay, never into the app. */
export type CheckoutOptions = { key: string; order_id: string; amount: number; currency: string; name: string; theme: { color: string }; prefill?: { name?: string; contact?: string } };
/** What a paid checkout returns. The server checks the signature. */
export type CheckoutProof = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

export const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
