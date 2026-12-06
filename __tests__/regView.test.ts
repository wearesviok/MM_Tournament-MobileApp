import { regView } from '@/screens/join/regView';

const inrOf = (n: number) => `₹${n.toLocaleString('en-IN')}`;

describe('regView', () => {
  it('waitlisted: waitlist kicker, no paid badge, note', () => {
    const v = regView({ status: 'waitlisted', paid: false, amount: 300 });
    expect(v.kicker).toBe("YOU'RE ON THE WAITLIST");
    expect(v.badge).toBeNull();
    expect(v.note).toBe("We'll let you know if a spot opens");
    expect(v.pill).toBe('On the waitlist');
  });

  it('free entry shows FREE ENTRY, not PAID', () => {
    const v = regView({ status: 'confirmed', paid: false, amount: 0 });
    expect(v.kicker).toBe("YOU'RE REGISTERED");
    expect(v.badge).toBe('FREE ENTRY');
    expect(v.pill).toBe('✓ Confirmed · Free entry');
  });

  it('PAID badge only when paid and amount > 0', () => {
    expect(regView({ status: 'confirmed', paid: true, amount: 550 }).badge).toBe(`PAID ${inrOf(550)}`);
    expect(regView({ status: 'confirmed', paid: false, amount: 550 }).badge).toBeNull();
    expect(regView({ status: 'confirmed', paid: true, amount: 550 }, true).kicker).toBe('YOUR TICKET');
  });
});
