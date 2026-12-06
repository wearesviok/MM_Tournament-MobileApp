import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { resumeCheckout } from '@/screens/join/checkout';
import { holdDeadline } from '@/screens/join/format';
import { existingEntryFor, joinErrorMessage, pendingHoldFor, quoteMode, teamNameOk } from '@/screens/join/registerLogic';
import { regView } from '@/screens/join/regView';
import { RegistrationNotConfirmedError, type PaymentOrder, type Registration, type UpcomingEntry } from '@/services/tournaments.model';

const order: PaymentOrder = { orderId: 'o1', amount: 350, provider: 'test' };
const reg = (status: Registration['status']): Registration => ({
  registrationId: 'r1', tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 350, paid: status === 'confirmed', status,
});
const entry = (id: string, tournamentId: string, status: Registration['status'], extra: Partial<UpcomingEntry> = {}) =>
  ({ ...reg(status), registrationId: id, tournamentId, partnerInvite: false, ...extra }) as UpcomingEntry;

describe('quoteMode (C1)', () => {
  it('never sends solo for a singles/doubles tournament', () => {
    expect(quoteMode('both', null)).toBe('singles');
    expect(quoteMode('both', 'solo')).toBe('singles');
    expect(quoteMode('both', 'team')).toBe('singles');
    expect(quoteMode('both', 'doubles')).toBe('doubles');
    expect(quoteMode('both', 'singles')).toBe('singles');
  });

  it('team and solo tournaments take their own mode only', () => {
    expect(quoteMode('team', null)).toBe('team');
    expect(quoteMode('team', 'solo')).toBe('team');
    expect(quoteMode('solo', null)).toBe('solo');
    expect(quoteMode('solo', 'singles')).toBe('solo');
  });
});

describe('teamNameOk (I4)', () => {
  it('needs 3 characters, as the server does', () => {
    expect(teamNameOk('XI')).toBe(false);
    expect(teamNameOk('  XI  ')).toBe(false);
    expect(teamNameOk('XIs')).toBe(true);
  });
});

describe('joinErrorMessage (I4)', () => {
  it('shows the server message from the error envelope', () => {
    expect(joinErrorMessage(new ApiError(422, 'VALIDATION_ERROR', 'Your partner is already entered.'))).toBe('Your partner is already entered.');
    expect(joinErrorMessage(new ApiError(409, 'REGISTRATION_CLOSED', 'Registration for this tournament has closed.'))).toBe(
      'Registration for this tournament has closed.',
    );
  });

  it('falls back to a field message, then the generic text for non-envelope errors', () => {
    expect(joinErrorMessage(new ApiError(422, 'VALIDATION_ERROR', '', { name: 'Too short.' }))).toBe('Too short.');
    expect(joinErrorMessage(new ApiError(502, 'HTTP_502', 'Something went wrong on our side.'))).toBe('Something went wrong. Please try again.');
    expect(joinErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });

  it('offline and not-confirmed keep their own messages', () => {
    expect(joinErrorMessage(new OfflineError())).toBe('No internet — try again');
    const nc = new RegistrationNotConfirmedError('payment-pending');
    expect(joinErrorMessage(nc)).toBe(nc.message);
  });
});

describe('pendingHoldFor / existingEntryFor (I2)', () => {
  const list = [
    entry('inv', 't1', 'partner-pending', { partnerInvite: true }),
    entry('hold', 't1', 'payment-pending', { paymentOrder: order }),
    entry('mine', 't2', 'confirmed'),
  ];
  it('finds my own unpaid hold for the tournament', () => {
    expect(pendingHoldFor(list, 't1')?.registrationId).toBe('hold');
    expect(pendingHoldFor(list, 't2')).toBeUndefined();
    expect(pendingHoldFor(null, 't1')).toBeUndefined();
  });
  it('finds my own entry, never a partner invite', () => {
    expect(existingEntryFor(list, 't2')?.registrationId).toBe('mine');
    expect(existingEntryFor([list[0]!], 't1')).toBeUndefined();
  });
});

describe('resumeCheckout (I2)', () => {
  const deps = (outcome: 'success' | 'cancelled' | 'failed' = 'success', loaded: PaymentOrder | null = null) => ({
    pay: jest.fn(async () => outcome),
    confirm: jest.fn(async () => reg('confirmed')),
    loadOrder: jest.fn(async () => loaded),
  });

  it('pays the existing order and confirms the same registration', async () => {
    const d = deps();
    const out = await resumeCheckout({ registrationId: 'r1', paymentOrder: order }, d);
    expect(d.loadOrder).not.toHaveBeenCalled();
    expect(d.pay).toHaveBeenCalledWith(order);
    expect(d.confirm).toHaveBeenCalledWith('r1', { testOutcome: 'success' });
    expect(out.kind).toBe('confirmed');
  });

  it('loads the order when the row has none yet (waitlist offer)', async () => {
    const d = deps('success', order);
    await resumeCheckout({ registrationId: 'r1' }, d);
    expect(d.loadOrder).toHaveBeenCalled();
    expect(d.pay).toHaveBeenCalledWith(order);
  });

  it('no order yet: tells the caller, pays nothing', async () => {
    const d = deps('success', null);
    expect(await resumeCheckout({ registrationId: 'r1', paymentOrder: null }, d)).toEqual({ kind: 'no-order' });
    expect(d.pay).not.toHaveBeenCalled();
  });

  it('cancel keeps the hold (no release) and never confirms', async () => {
    const d = deps('cancelled');
    expect(await resumeCheckout({ registrationId: 'r1', paymentOrder: order }, d)).toEqual({ kind: 'cancelled' });
    expect(d.confirm).not.toHaveBeenCalled();
  });
});

describe('payment-pending view (I2)', () => {
  it('reads as Payment pending — Pay now', () => {
    const v = regView({ status: 'payment-pending', paid: false, amount: 350 });
    expect(v.pill).toBe('Payment pending — Pay now');
    expect(v.badge).toBeNull();
    expect(v.kicker).toBe('PAYMENT PENDING');
  });

  it('holdDeadline: time today, else day + time', () => {
    const now = new Date(2026, 11, 7, 10, 0).getTime();
    expect(holdDeadline(new Date(2026, 11, 7, 18, 30).toISOString(), now)).toBe('6:30 PM today');
    expect(holdDeadline(new Date(2026, 11, 8, 9, 5).toISOString(), now)).toBe('9:05 AM, Tue 8 Dec');
    expect(holdDeadline(undefined, now)).toBeNull();
    expect(holdDeadline('garbage', now)).toBeNull();
  });
});
