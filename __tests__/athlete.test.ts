jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { kitForSport } from '@/components/athlete/kits';
import { athleteById, ATHLETES, athletesFor } from '@/components/athlete/looks';
import { athleteStore, primarySport } from '@/state/athlete';

test('characters of the player\'s gender come first, and all eight stay available', () => {
  expect(athletesFor('female').slice(0, 4).every((a) => a.body === 'female')).toBe(true);
  expect(athletesFor('female')).toHaveLength(ATHLETES.length);
  expect(athleteById(null, 'female').body).toBe('female');
});

test('the kit follows the first sport; a sport without its own kit trains', () => {
  expect(kitForSport(primarySport({ skills: [{ sport: 'cricket' }], sports: [{ sport: 'football' }] })).sport).toBe('cricket');
  expect(kitForSport('volleyball').sport).toBe('training');
});

test('each account keeps its own pick; unknown ids are ignored; clearing goes back to none', () => {
  athleteStore.set('a', 'zara');
  athleteStore.set('b', 'dev');
  athleteStore.set('b', 'nobody');
  expect([athleteStore.get('a'), athleteStore.get('b')]).toEqual(['zara', 'dev']);
  athleteStore.clear('a');
  expect([athleteStore.get('a'), athleteStore.get('b')]).toEqual([null, 'dev']);
});
