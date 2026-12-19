/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { deactivateAccount, deleteAccount } from '@/services/account';
import { actionErrorMessage, NotConnectedError } from '@/services/notConnected';

/** Never pretended, not even with sample data: the account may be a real one. */
it('deleting or deactivating an account says it is not available yet', async () => {
  await expect(deleteAccount()).rejects.toBeInstanceOf(NotConnectedError);
  await expect(deactivateAccount()).rejects.toBeInstanceOf(NotConnectedError);
});

it('the toast says it is coming soon, and nothing internal for other errors', () => {
  expect(actionErrorMessage(new NotConnectedError())).toMatch(/coming soon/);
  expect(actionErrorMessage(new Error('TypeError: x'))).toBe('Something went wrong. Please try again.');
});
