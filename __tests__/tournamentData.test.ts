import { homeTournaments } from '@/data/mockDataService';
import { activeFilters, km, startAt, teamSize } from '@/screens/join/format';
import { closeBeforeStart, currentTournament, listTournaments, type ListParams } from '@/services/tournaments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

describe('tournament data', () => {
  it('Home shows the same facts as the tournament page it opens', () => {
    const open = homeTournaments().filter((t) => t.status === 'registration-open');
    expect(open.length).toBeGreaterThan(0);
    for (const t of open) {
      const page = currentTournament(t.id)!;
      expect(page).toBeTruthy();
      expect(t).toMatchObject({
        name: page.name,
        entryFee: page.fee,
        slotsFilled: page.slotsFilled,
        slotsTotal: page.slotsTotal,
        startDate: page.startDate,
        venueName: page.venue.name,
        organiser: page.organiser.name,
      });
      expect(t.prizes.join(' ').match(/₹[\d,]+/)?.[0]).toBe(`₹${page.prizePool.toLocaleString('en-IN')}`);
    }
  });

  it('registration closes before the start', async () => {
    const { items } = await listTournaments({ lat: 10.0159, lng: 76.3419, rangeKm: 1000, pageSize: 100 });
    expect(items.length).toBeGreaterThan(0);
    for (const t of items) expect(new Date(t.registrationClosesAt).getTime()).toBeLessThan(startAt(t).getTime());

    const base = { startDate: '2027-01-10', startTime: '07:00', reportMinutesBefore: 30 };
    const late = closeBeforeStart({ ...base, registrationClosesAt: new Date('2027-01-11T12:00:00').toISOString() });
    expect(late.registrationClosesAt).toBe(new Date('2027-01-10T06:30:00').toISOString());
    const early = { ...base, registrationClosesAt: new Date('2027-01-08T12:00:00').toISOString() };
    expect(closeBeforeStart(early)).toBe(early);
  });

  it('words sizes and distances properly', () => {
    expect([teamSize(1, 1), teamSize(5, 5), teamSize(8, 11)]).toEqual(['1 player', '5 players', '8–11 players']);
    expect([km(0), km(0.04), km(0.1), km(1.14), km(14.4)]).toEqual(['<0.1 km', '<0.1 km', '0.1 km', '1.1 km', '14 km']);
  });
});

test('the filter sheet covers what the quick chips did: sport, solo entry, beginner friendly, prize', async () => {
  const near = { lat: 10.0125, lng: 76.3512, rangeKm: 500, pageSize: 500 };
  const get = async (p: Partial<ListParams>) => (await listTournaments({ ...near, ...p })).items;
  const beginner = await get({ filters: { level: 'Beginner friendly' } });
  expect(beginner.length).toBeGreaterThan(0);
  expect(beginner.every((x) => ['Beginner friendly', 'All levels'].includes(x.level))).toBe(true);
  expect((await get({ filters: { entry: 'solo' } })).every((x) => x.entryMode !== 'team')).toBe(true);
  expect(activeFilters('football', { entry: 'solo', prize20k: true }).map((x) => x.label)).toEqual(['Football', 'Solo entry', 'Prize ₹20k+']);
  expect(activeFilters(undefined, { prize20k: false })).toEqual([]);
});
