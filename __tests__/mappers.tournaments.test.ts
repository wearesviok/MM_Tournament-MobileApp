import { listQuery, normaliseRegStatus, tournamentItemFromApi, upcomingFromApi, type ApiTournament, type ApiUpcoming } from '@/api/mappers/tournaments';
import { haversineKm } from '@/services/tournaments.model';

const tournament = (over: Partial<ApiTournament> = {}): ApiTournament => ({
  id: 't1', name: 'Cup', sport: 'badminton', organiser: { name: 'Org', verified: true }, startDate: '2026-12-20', startTime: '07:00',
  reportMinutesBefore: 30, venue: { name: 'Hall', area: 'Kakkanad', lat: 10.02, lng: 76.34 }, format: 'Knockout', entryMode: 'solo',
  squadMin: 1, squadMax: 1, fee: 300, feeUnit: 'player', slotsTotal: 16, slotsFilled: 4, prizePool: 5000, level: 'Open',
  registrationClosesAt: '2026-12-19T00:00:00Z', featured: false, ...over,
});
const row = (id: string, status: string, startDate: string, extra: Partial<ApiUpcoming> = {}): ApiUpcoming => ({
  registrationId: id, tournamentId: 't1', mode: 'singles', playersCount: 1, squadMin: 1, amount: 300, paid: true, status,
  tournament: tournament({ startDate }), ...extra,
});

describe('tournament mappers', () => {
  it('listQuery flattens filters and drops empties', () => {
    const q = listQuery({ lat: 10, lng: 76, rangeKm: 5, q: '  ', filters: { solo: true, beginner: false, maxFee: 500 }, sort: 'fee' });
    expect(q).toEqual({ lat: 10, lng: 76, rangeKm: 5, solo: true, maxFee: 500, sort: 'fee' });
  });

  it('normaliseRegStatus', () => {
    expect(normaliseRegStatus('squad_short')).toBe('squad-short');
    expect(normaliseRegStatus('rejected')).toBe('cancelled');
    expect(normaliseRegStatus('payment_pending')).toBe('payment-pending');
    expect(normaliseRegStatus('weird')).toBeNull();
  });

  it('upcomingFromApi keeps unpaid holds (with order + deadline), drops unknowns, orders by start', () => {
    const order = { orderId: 'o1', amount: 350, provider: 'test' as const };
    const out = upcomingFromApi([
      row('late', 'confirmed', '2026-12-30'),
      row('hold', 'payment_pending', '2026-12-10', { paid: false, holdExpiresAt: '2026-12-08T10:00:00Z', paymentOrder: order }),
      row('odd', 'weird', '2026-12-11'),
      row('early', 'waitlisted', '2026-12-15'),
    ]);
    expect(out.map((e) => e.registrationId)).toEqual(['hold', 'early', 'late']);
    expect(out[0]!.status).toBe('payment-pending');
    expect(out[0]!.holdExpiresAt).toBe('2026-12-08T10:00:00Z');
    expect(out[0]!.paymentOrder).toEqual(order);
    expect(out[1]!.partnerInvite).toBe(false);
  });

  it('upcomingFromApi keeps partnerInvite on a partner_pending row', () => {
    const out = upcomingFromApi([row('inv', 'partner_pending', '2026-12-20', { partnerInvite: true, playerName: 'Anjali' })]);
    expect(out).toHaveLength(1);
    expect(out[0]!.status).toBe('partner-pending');
    expect(out[0]!.partnerInvite).toBe(true);
  });

  it('tournamentItemFromApi: no server distance and no venue coordinates is 0, not thousands of km', () => {
    const t = tournamentItemFromApi(tournament({ venue: { name: 'Hall', area: 'Kakkanad', lat: null as unknown as number, lng: null as unknown as number } }), { lat: 10, lng: 76.3 });
    expect(t.distanceKm).toBe(0);
  });

  it('tournamentItemFromApi computes the haversine when the server sends no distance', () => {
    const from = { lat: 10, lng: 76.3 };
    const t = tournamentItemFromApi(tournament(), from);
    expect(t.distanceKm).toBeCloseTo(haversineKm(from, t.venue), 6);
    expect(t.rules).toEqual([]);
    expect(t.registeredPreview).toEqual([]);
    expect(t.prizeSplit).toEqual([0, 0, 0]);
    expect(tournamentItemFromApi(tournament({ distanceKm: 2.5 }), from).distanceKm).toBe(2.5);
  });
});
