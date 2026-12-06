import type { Registration } from '@/services/tournaments.model';
import { inr } from './format';

export type RegView = {
  waitlisted: boolean;
  /** Small kicker above the heading on the Registered screen. */
  kicker: string;
  /** Badge in the ticket foot; null = no badge. */
  badge: string | null;
  /** Replaces the usual sub-line when set. */
  note: string | null;
  /** Status pill text on My Tournaments → Upcoming. */
  pill: string;
};

/** How a registration reads on the Registered screen and the My Tournaments row. Pure, so it is tested. */
export function regView(reg: Pick<Registration, 'status' | 'paid' | 'amount' | 'refund'>, isTicket = false): RegView {
  const waitlisted = reg.status === 'waitlisted';
  const unpaid = reg.status === 'payment-pending';
  const free = reg.amount <= 0;
  const kicker = unpaid ? 'PAYMENT PENDING' : waitlisted ? "YOU'RE ON THE WAITLIST" : isTicket ? 'YOUR TICKET' : "YOU'RE REGISTERED";
  const badge = waitlisted || unpaid ? null : free ? 'FREE ENTRY' : reg.paid ? `PAID ${inr(reg.amount)}` : null;
  const note = unpaid ? 'Pay from My Tournaments to keep your place' : waitlisted ? "We'll let you know if a spot opens" : null;
  const pill = unpaid
    ? 'Payment pending — Pay now'
    : reg.status === 'partner-pending'
      ? 'Partner invite pending'
      : waitlisted
        ? 'On the waitlist'
        : reg.status === 'cancelled'
          ? `Cancelled — refund ${inr(reg.refund ?? reg.amount)}`
          : free
            ? '✓ Confirmed · Free entry'
            : '✓ Confirmed';
  return { waitlisted, kicker, badge, note, pill };
}
