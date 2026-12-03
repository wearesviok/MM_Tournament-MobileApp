import type { Group } from '@/data/types';

/**
 * DEV-ONLY SAMPLE DATA. There is no clubs/communities endpoint yet.
 * Every record is flagged `isSample` and the UI shows a "Sample" tag.
 * `mockDataService.listGroups` returns these only when `__DEV__` is true.
 */
export const sampleGroups: Group[] = [
  { id: 'grp-kakkanad-sunday-cricket', name: 'Kakkanad Sunday Cricket', sport: 'cricket', area: 'Kakkanad', members: 148, membership: 'open', isMember: false, memberInitials: ['R', 'N', 'J'], nextSession: { when: 'Sun 7 AM', spotsLeft: 7 }, isSample: true },
  { id: 'grp-kochi-5s-football', name: 'Kochi 5-a-side Collective', sport: 'football', area: 'Kaloor', members: 312, membership: 'open', isMember: false, memberInitials: ['S', 'A', 'B'], nextSession: { when: 'Sat 7 PM', spotsLeft: 4 }, isSample: true },
  { id: 'grp-edappally-shuttlers', name: 'Edappally Shuttlers', sport: 'badminton', area: 'Edappally', members: 86, membership: 'restricted', isMember: false, memberInitials: ['M', 'D', 'K'], nextSession: { when: 'Wed 6 AM', spotsLeft: 2 }, isSample: true },
  { id: 'grp-panampilly-pickle', name: 'Panampilly Pickleball Club', sport: 'pickleball', area: 'Panampilly Nagar', members: 64, membership: 'restricted', isMember: false, memberInitials: ['T', 'V', 'L'], nextSession: { when: 'Fri 6 PM', spotsLeft: 6 }, isSample: true },
  { id: 'grp-marine-drive-riders', name: 'Marine Drive Morning Riders', sport: 'cycling', area: 'Marine Drive', members: 205, membership: 'open', isMember: false, memberInitials: ['F', 'G', 'P'], nextSession: { when: 'Sat 5:30 AM', spotsLeft: 12 }, isSample: true },
];
