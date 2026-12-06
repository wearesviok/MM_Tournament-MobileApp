import { runCheckout } from '@/screens/join/checkout';
import { SlotTakenError, type PaymentOrder, type Registration, type RegisterResult } from '@/services/tournaments.model';

const reg = (status: Registration['status']): Registration => ({
  registrationId: 'r1', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: status === 'confirmed', status,
});
const order: PaymentOrder = { orderId: 'o1', amount: 350, provider: 'test' };
const input = { tournamentId: 't1', mode: 'singles' as const };

function deps(result: RegisterResult | Error, outcome: 'success' | 'cancelled' | 'failed' = 'success') {
  return {
    register: jest.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    }),
    pay: jest.fn(async () => outcome),
    confirm: jest.fn(async () => reg('confirmed')),
    release: jest.fn(async () => {}),
  };
}

describe('runCheckout', () => {
  it('test provider success confirms with the test outcome', async () => {
    const d = deps({ registrationId: 'r1', registration: reg('confirmed'), paymentOrder: order });
    const out = await runCheckout(input, d);
    expect(d.pay).toHaveBeenCalledWith(order);
    expect(d.confirm).toHaveBeenCalledWith('r1', { testOutcome: 'success' });
    expect(out.kind).toBe('confirmed');
  });

  it('cancelled releases the hold once and never confirms', async () => {
    const d = deps({ registrationId: 'r1', registration: null, paymentOrder: order }, 'cancelled');
    expect(await runCheckout(input, d)).toEqual({ kind: 'cancelled' });
    expect(d.release).toHaveBeenCalledTimes(1);
    expect(d.release).toHaveBeenCalledWith('r1');
    expect(d.confirm).not.toHaveBeenCalled();
  });

  it('failed releases the hold', async () => {
    const d = deps({ registrationId: 'r1', registration: null, paymentOrder: order }, 'failed');
    expect(await runCheckout(input, d)).toEqual({ kind: 'failed' });
    expect(d.release).toHaveBeenCalledWith('r1');
  });

  it('no order + waitlisted skips payment', async () => {
    const d = deps({ registrationId: 'r1', registration: reg('waitlisted'), paymentOrder: null });
    expect(await runCheckout(input, d)).toEqual({ kind: 'waitlisted', registrationId: 'r1' });
    expect(d.pay).not.toHaveBeenCalled();
  });

  it('no order + confirmed is a free entry', async () => {
    const d = deps({ registrationId: 'r1', registration: reg('confirmed'), paymentOrder: null });
    const out = await runCheckout(input, d);
    expect(out.kind).toBe('confirmed');
    expect(d.pay).not.toHaveBeenCalled();
    expect(d.confirm).not.toHaveBeenCalled();
  });

  it('slot taken', async () => {
    const d = deps(new SlotTakenError());
    expect(await runCheckout(input, d)).toEqual({ kind: 'slot-taken' });
  });

  it('a mock order without provider confirms without proof', async () => {
    const d = deps({ registrationId: 'r1', registration: reg('confirmed'), paymentOrder: { orderId: 'o', amount: 1 } });
    await runCheckout(input, d);
    expect(d.confirm).toHaveBeenCalledWith('r1', undefined);
  });

  it('rethrows other errors', async () => {
    const d = deps(new Error('boom'));
    await expect(runCheckout(input, d)).rejects.toThrow('boom');
  });
});
