/// <reference types="jest" />
import { toLiveCardModel } from '@/components/live/liveCardModel';
import { boardSides, momentsOf, shareText, situationOf, updatedAgo, winnerOf } from '@/components/live/matchCentreModel';
import { data } from '@/data';
import type { Match } from '@/data/types';
import { matches } from './fixtures/mocks/matches';

jest.mock('@/data', () => require('./fixtures/data'));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const get = (id: string) => matches.find((m) => m.id === id)!;
const view = (m: Match) => {
  const card = toLiveCardModel(m);
  return { card, sides: boardSides(m, card, data.getTeam(m.homeTeamId).name), strip: situationOf(m, card) };
};

it('cricket chase: batting side first, what is needed', () => {
  const { sides, strip } = view(get('m-live-t20-qf'));
  expect(sides[0]).toMatchObject({ side: 'away', score: '142/4', active: true, status: 'batting' });
  expect(sides[1]).toMatchObject({ side: 'home', score: '168/6', sub: '20 ov' });
  expect(strip).toEqual({ label: 'Need to win', text: '27 runs from 15 balls' });
});

it('football: who leads, and the score after each goal', () => {
  const m = get('m-live-u17-league');
  expect(view(m).strip).toEqual({ label: '2nd half', text: 'Vyttila Youth FC lead by 1' });
  const moments = momentsOf(m);
  expect(moments.map((x) => x.scoreAfter)).toEqual(['2–1', undefined, '1–1', '1–0']);
  expect(moments[0]).toMatchObject({ icon: 'goal', lead: 'GOAL! Aaron J.', rest: 'curls it into the top corner.' });
  expect(moments[1]).toMatchObject({ icon: 'yellow', lead: 'Yellow card', rest: 'Nihal S.' });
});

it('football: no running score when a goal has no event', () => {
  const m = get('m-live-u17-league');
  expect(momentsOf({ ...m, events: m.events.slice(1) }).every((x) => x.scoreAfter === undefined)).toBe(true);
});

it('finished: the winner matches the written result and comes first', () => {
  const done = matches.filter((m) => m.status === 'completed');
  expect(done.length).toBeGreaterThan(5);
  for (const m of done) {
    const w = winnerOf(m);
    const { sides, strip } = view(m);
    expect(strip).toEqual({ label: 'Result', text: m.result });
    if (!w) {
      expect(m.result).toMatch(/draw/i);
      expect(sides.some((s) => s.active || s.status)).toBe(false);
      continue;
    }
    expect(m.result!.startsWith(sides[0].name)).toBe(true);
    expect(sides[0]).toMatchObject({ side: w, active: true, status: 'winner' });
    expect(sides[1].active).toBe(false);
  }
});

it('upcoming: no score, only the start', () => {
  const { sides, strip, card } = view(get('m-sch-1'));
  expect(strip).toEqual({ label: 'Starts', text: '7:00 PM' });
  expect(sides.map((s) => s.score)).toEqual(['', '']);
  expect(shareText(get('m-sch-1'), card, sides)).toContain('Thrippunithura Tuskers vs Aluva Royals');
});

it('share text holds the score and the situation', () => {
  const m = get('m-live-t20-qf');
  const { card, sides } = view(m);
  expect(shareText(m, card, sides)).toBe(
    'Kochi T20 Premier Cup · Quarter-final 2\nEdappally Eagles 142/4 (17.3 ov)\nKakkanad Strikers 168/6 (20 ov)\nNeed to win: 27 runs from 15 balls\nMera Maidaan',
  );
});

it('updated label', () => {
  const now = Date.parse('2026-12-18T10:00:00Z');
  expect(updatedAgo('2026-12-18T09:59:55Z', now)).toBe('Updated just now');
  expect(updatedAgo('2026-12-18T09:59:40Z', now)).toBe('Updated 20 sec ago');
  expect(updatedAgo('2026-12-18T09:48:00Z', now)).toBe('Updated 12 min ago');
  expect(updatedAgo('2026-12-18T07:00:00Z', now)).toBe('Updated 3 hr ago');
});
