import { activeFilters, km, teamSize } from '@/screens/join/format';
import { closeBeforeStart } from '@/services/tournaments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

describe('tournament data', () => {
  it('registration closes before the start', () => {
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

test('names the filters in use', () => {
  expect(activeFilters('football', { entry: 'solo', prize20k: true }).map((x) => x.label)).toEqual(['Football', 'Solo entry', 'Prize ₹20k+']);
  expect(activeFilters(undefined, { prize20k: false })).toEqual([]);
});
