jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { APP_LINK } from '@/config/rewards';
import { DEMO_USER } from '@/mocks/demoUser';
import { cleanCode, inviteCode, inviteMessage, inviterOf, isInviteCode } from '@/services/referral';

test('the code is the first name and the last four digits of the MM ID', () => {
  expect(inviteCode({ name: 'Arun Thomas', mmId: 'MM-4829-1300' })).toBe('ARUN1300');
  expect(inviteCode({ name: '  José María', mmId: 'MM-1000-0042' })).toBe('JOSE0042');
  expect(inviteCode({ name: 'Venkatanarasimha', mmId: 'MM-1000-7788' })).toBe('VENKATAN7788');
});
test('a name without A to Z letters still gets a code that can be typed', () => {
  for (const name of ['അരുൺ തോമസ്', 'J', '']) expect(inviteCode({ name, mmId: 'MM-4829-1300' })).toBe('MM1300');
  for (const name of ['Arun', 'അരുൺ', 'Venkatanarasimha']) expect(isInviteCode(inviteCode({ name, mmId: 'MM-4829-1300' }))).toBe(true);
});
test('typing is tidied, and half a code is not accepted', () => {
  expect(cleanCode(' arun-1300 ')).toBe('ARUN1300');
  expect(['', 'ARUN', '1300', 'ARUN130', 'ARUN13000'].some(isInviteCode)).toBe(false);
});
test('the message has the code, and a link only once there is one', () => {
  const m = inviteMessage('ARUN1300');
  expect(m).toContain('ARUN1300');
  expect(m.includes('http')).toBe(!!APP_LINK);
});
test('only a code we know shows a name', () => {
  expect(inviterOf(inviteCode(DEMO_USER))).toBe('Arun Thomas');
  expect(inviterOf('RAHUL1234')).toBeNull();
});
