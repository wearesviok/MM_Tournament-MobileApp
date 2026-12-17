/// <reference types="jest" />
import { Platform } from 'react-native';
import { savePicture, sharePicture } from '@/services/sharePicture';

const mockCapture = jest.fn(async (..._a: unknown[]) => '/tmp/report.png');
const mockShare = jest.fn(async (..._a: unknown[]) => {});
const mockAvailable = jest.fn(async () => true);
const mockAsk = jest.fn(async (..._a: unknown[]) => ({ granted: true, canAskAgain: true }));
const mockCreate = jest.fn(async (..._a: unknown[]) => ({}));
jest.mock('react-native-view-shot', () => ({ captureRef: (...a: unknown[]) => mockCapture(...a) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: () => mockAvailable(), shareAsync: (...a: unknown[]) => mockShare(...a) }));
jest.mock('expo-media-library', () => ({ Asset: { create: (...a: unknown[]) => mockCreate(...a) }, requestPermissionsAsync: (...a: unknown[]) => mockAsk(...a) }));

const card = {} as never;
beforeEach(() => jest.clearAllMocks());

it('shares a picture file', async () => {
  expect(await sharePicture(card, 'Share my report')).toBe('done');
  expect(mockShare).toHaveBeenCalledWith('file:///tmp/report.png', expect.objectContaining({ mimeType: 'image/png' }));
  expect(mockAsk).not.toHaveBeenCalled(); // sharing never asks for photo access
});
it('says so when the phone has no share menu', async () => {
  mockAvailable.mockResolvedValueOnce(false);
  expect(await sharePicture(card, 'x')).toBe('unsupported');
  expect(mockCapture).not.toHaveBeenCalled();
});
it('saves after asking for add-only access', async () => {
  expect(Platform.OS).toBe('ios');
  expect(await savePicture(card)).toBe('saved');
  expect(mockAsk).toHaveBeenCalledWith(true);
  expect(mockCreate).toHaveBeenCalledWith('file:///tmp/report.png');
});
it('refused: nothing is saved, and it knows when only phone settings can change it', async () => {
  mockAsk.mockResolvedValueOnce({ granted: false, canAskAgain: true });
  expect(await savePicture(card)).toBe('denied');
  mockAsk.mockResolvedValueOnce({ granted: false, canAskAgain: false });
  expect(await savePicture(card)).toBe('blocked');
  expect(mockCreate).not.toHaveBeenCalled();
});
