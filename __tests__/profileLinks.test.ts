/// <reference types="jest" />
import { profileLinks } from '@/screens/profileLinks';

const t = (k: string) => ({ 'profile.myTournaments': 'My Tournaments', 'profile.myChallenges': 'My Challenges' })[k]!;

describe('profile menu', () => {
  it('shows My Tournaments and My Challenges (in that order) when signed in', () => {
    const links = profileLinks(false, t);
    expect(links.map((l) => l.label)).toEqual(['My Tournaments', 'My Challenges']);
    expect(links.find((l) => l.key === 'myChallenges')?.href).toBe('/my-challenges');
  });
  it('shows nothing to signed-out users', () => {
    expect(profileLinks(true, t)).toEqual([]);
  });
});
