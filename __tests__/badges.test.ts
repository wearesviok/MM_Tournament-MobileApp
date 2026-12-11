/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { BADGE_PALETTE, badgeOf, contrast, inkOn, saveBadge } from '@/services/badges';

const WHITE = '#FFFFFF';
const NAVY = '#0B1633';

describe('badges', () => {
  it('contrast ratio matches WCAG (white on black 21:1, same colour 1:1)', () => {
    expect(contrast('#000000', WHITE)).toBeCloseTo(21, 0);
    expect(contrast(WHITE, WHITE)).toBeCloseTo(1, 5);
  });

  it('initials: white on dark colours, navy on light ones, always ≥ 4.5:1', () => {
    expect(inkOn('#C8323B', WHITE, NAVY)).toBe(WHITE);
    expect(inkOn('#F5B700', WHITE, NAVY)).toBe(NAVY);
    for (const c of BADGE_PALETTE) expect(contrast(c, inkOn(c, WHITE, NAVY))).toBeGreaterThanOrEqual(4.5);
  });

  it('logo beats colour; saving the default clears both; same object while unchanged', async () => {
    expect(badgeOf('nobody')).toBe(badgeOf('nobody'));
    await saveBadge('team-x', { logo: 'file:///logo.png', color: '#C8323B' });
    expect(badgeOf('team-x')).toEqual({ logo: 'file:///logo.png', fit: 'contain' });
    await saveBadge('team-x', { color: '#1E56C8' });
    expect(badgeOf('team-x')).toEqual({ color: '#1E56C8' });
    await saveBadge('team-x', {});
    expect(badgeOf('team-x')).toEqual({});
  });
});
