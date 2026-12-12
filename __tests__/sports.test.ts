import { TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { ACTIVE_CATALOG, asAppSport, SPLASH_STRIP } from '@/data/sportsCatalog';
import { CORE_SPORTS, isActiveSport } from '@/data/types';
import { grounds } from '@/mocks/grounds';
import { sampleGroups } from '@/mocks/groups';
import { matches } from '@/mocks/matches';
import { coaches, highlights, players } from '@/mocks/people';
import { tournaments } from '@/mocks/tournaments';
import { FILTER_SPORTS } from '@/services/challengeBrowse';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const FOUR = ['football', 'cricket', 'badminton', 'volleyball'];

describe('the app runs four sports', () => {
  it('one list drives pickers, splash, challenges and filters', () => {
    expect([...CORE_SPORTS]).toEqual(FOUR);
    expect(ACTIVE_CATALOG.map((s) => s.id)).toEqual(FOUR);
    expect([...SPLASH_STRIP]).toEqual(FOUR);
    expect([...TEAM_CHALLENGE_SPORT_IDS]).toEqual(FOUR);
    expect(FILTER_SPORTS.slice(0, 4)).toEqual(FOUR);
    expect(asAppSport('pickleball')).toBeUndefined();
    expect(asAppSport('volleyball')).toBe('volleyball');
    expect(isActiveSport('kabaddi')).toBe(false);
  });

  it('mock feeds only carry the four sports', () => {
    for (const x of [...tournaments, ...matches, ...sampleGroups, ...highlights]) expect(FOUR).toContain(x.sport);
    for (const g of grounds) g.sports.forEach((s) => expect(FOUR).toContain(s));
    for (const c of coaches) c.sports.forEach((s) => expect(FOUR).toContain(s));
    for (const p of players) p.sports.forEach((s) => expect(FOUR).toContain(s.sport));
  });
});
