/// <reference types="jest" />
import { openCheckout } from '@/services/razorpay';
import { confirmPayment, startPayment } from '@/services/tournaments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/services/razorpay', () => ({ openCheckout: jest.fn() }));

const order = { provider: 'razorpay', orderId: 'order_1', amount: 500, amountPaise: 50000, currency: 'INR', keyId: 'rzp_test_x' };
const proof = { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' };
const open = openCheckout as jest.Mock;

beforeEach(() => open.mockReset());

it('opens the checkout with the server’s order and confirms with what it returns', async () => {
  open.mockResolvedValue(proof);
  expect(await startPayment(order)).toBe('success');
  expect(open.mock.calls[0][0]).toMatchObject({ key: 'rzp_test_x', order_id: 'order_1', amount: 50000, currency: 'INR', name: 'Mera Maidaan' });
  const sent: { url: string; body: unknown }[] = [];
  globalThis.fetch = jest.fn(async (url: string, init: { body: string }) => {
    sent.push({ url: String(url), body: JSON.parse(init.body) });
    return { status: 200, headers: { get: () => null }, text: async () => '{"data":{"registrationId":"reg_1","paid":true}}' };
  }) as never;
  expect(await confirmPayment('reg_1', order)).toMatchObject({ paid: true });
  expect(sent[0]!.url).toMatch(/\/registrations\/reg_1\/confirm$/);
  expect(sent[0]!.body).toEqual({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'sig' });
});

it('fills in the logged-in account’s number, not one the browser remembers', async () => {
  open.mockResolvedValue(null);
  await startPayment(order, { name: 'Ui Tester', contact: '+919800000700' });
  expect(open.mock.calls[0][0].prefill).toEqual({ name: 'Ui Tester', contact: '+919800000700' });
});

it('says cancelled when the player closes the checkout', async () => {
  open.mockResolvedValue(null);
  expect(await startPayment(order)).toBe('cancelled');
});
