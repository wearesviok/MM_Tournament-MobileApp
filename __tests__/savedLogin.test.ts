import { firstNameOf, maskedPhone, savedAfterLogout } from '@/state/savedLogin';
import type { MockUser } from '@/state/session';

const player = (id: string, name: string): MockUser => ({ id, name, role: 'athlete', verified: true, sports: [] });
const sajin = player('MM-1', 'Sajin K');
const arun = player('MM-2', 'Arun Thomas');

test('saving keeps the player who logs out, with their latest profile', () => {
  expect(savedAfterLogout(null, sajin, true)).toBe(sajin);
  expect(savedAfterLogout(arun, sajin, true)).toBe(sajin);
  expect(savedAfterLogout(player('MM-1', 'Old name'), sajin, true)?.name).toBe('Sajin K');
});

test('logging out without saving forgets only that player', () => {
  expect(savedAfterLogout(sajin, sajin, false)).toBeNull();
  expect(savedAfterLogout(sajin, arun, false)).toBe(sajin);
  expect(savedAfterLogout(null, arun, false)).toBeNull();
});

test('name and number on the saved login', () => {
  expect(firstNameOf('  Sajin K ')).toBe('Sajin');
  expect(maskedPhone('9876543210')).toBe('+91 ••••• ••210');
  expect(maskedPhone(undefined)).toBeNull();
});
