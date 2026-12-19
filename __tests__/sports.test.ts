import { TEAM_CHALLENGE_SPORT_IDS } from '@/config/challengeSports';
import { ACTIVE_CATALOG, asAppSport, SPLASH_STRIP } from '@/data/sportsCatalog';
import { CORE_SPORTS, isActiveSport } from '@/data/types';
import { grounds } from '@/mocks/grounds';
import { sampleGroups } from '@/mocks/groups';
import { matches } from '@/mocks/matches';
import { highlights } from '@/mocks/highlights';
import { coaches, players } from '@/mocks/people';
import { tournaments } from '@/mocks/tournaments';
import { FILTER_SPORTS } from '@/services/challengeBrowse';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const FIVE = ['football', 'cricket', 'badminton', 'volleyball', 'pickleball'];

describe('the app runs five sports', () => {
  it('one list drives pickers, splash, challenges and filters', () => {
    expect([...CORE_SPORTS]).toEqual(FIVE);
    expect(ACTIVE_CATALOG.map((s) => s.id)).toEqual(FIVE);
    expect([...SPLASH_STRIP]).toEqual(FIVE);
    expect([...TEAM_CHALLENGE_SPORT_IDS]).toEqual(FIVE);
    expect(FILTER_SPORTS.slice(0, 5)).toEqual(FIVE);
    expect(asAppSport('pickleball')).toBe('pickleball');
    expect(asAppSport('tennis')).toBeUndefined();
    expect(asAppSport('volleyball')).toBe('volleyball');
    expect(isActiveSport('kabaddi')).toBe(false);
  });

  it('mock feeds only carry the five sports', () => {
    for (const x of [...tournaments, ...matches, ...sampleGroups, ...highlights]) expect(FIVE).toContain(x.sport);
    for (const g of grounds) g.sports.forEach((s) => expect(FIVE).toContain(s));
    for (const c of coaches) c.sports.forEach((s) => expect(FIVE).toContain(s));
    for (const p of players) p.sports.forEach((s) => expect(FIVE).toContain(s.sport));
  });
});
