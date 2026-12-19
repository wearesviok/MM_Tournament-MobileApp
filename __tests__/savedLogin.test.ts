import { firstNameOf, maskedPhone, savedAfterLogout } from '@/state/savedLogin';
import type { SessionUser } from '@/services/auth.model';

const player = (id: string, name: string): SessionUser => ({ mmId: 'MM-0000-0001', id, name, role: 'athlete', verified: true, sports: [], phone: '9876543210', dob: { dd: '01', mm: '02', yyyy: '2000' } });
const sajin = player('MM_1', 'Sajin K');
const arun = player('MM_2', 'Arun Thomas');

test('saving keeps the player who logs out, with their latest profile', () => {
  expect(savedAfterLogout(null, sajin, true)).toEqual({ id: 'MM_1', name: 'Sajin K', phone: '9876543210' }); // nothing else is kept
  expect(savedAfterLogout(arun, sajin, true)?.id).toBe('MM_1');
  expect(savedAfterLogout(player('MM_1', 'Old name'), sajin, true)?.name).toBe('Sajin K');
});

test('logging out without saving forgets only that player', () => {
  expect(savedAfterLogout(sajin, sajin, false)).toBeNull();
  expect(savedAfterLogout(sajin, arun, false)).toBe(sajin);
  expect(savedAfterLogout(null, arun, false)).toBeNull();
});

test('name and number on the saved login', () => {
  expect(firstNameOf('  Sajin K ')).toBe('Sajin');
  expect(maskedPhone('9876543210')).toBe('+91 ••••• ••210');
  expect(maskedPhone('+971501234567')).toBe('••••• ••567');
  expect(maskedPhone(undefined)).toBeNull();
});
