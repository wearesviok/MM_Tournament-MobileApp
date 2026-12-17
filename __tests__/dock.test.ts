import { dockSection } from '@/components/ui/dockSection';

it('each page outside the tabs lights up its own dock button', () => {
  expect(dockSection('/profile')).toBe('profile');
  expect(dockSection('/profile/awards')).toBe('profile');
  expect(dockSection('/support/new')).toBe('profile');
  expect(dockSection('/challenge/team')).toBe('challenges');
  expect(dockSection('/challenge-history')).toBe('challenges');
  expect(dockSection('/organise/venues')).toBe('tournaments');
  expect(dockSection('/notifications')).toBeNull();
});
