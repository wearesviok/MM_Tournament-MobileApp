/// <reference types="jest" />
import { guestCanOpen, guestCanOpenTab } from '@/state/guestPages';

declare const __dirname: string;
type Entry = { name: string; isDirectory: () => boolean };
const { readdirSync } = require('fs') as { readdirSync: (dir: string, o: { withFileTypes: true }) => Entry[] };
const APP = `${__dirname}/../src/app`;
const routes = (dir = '', out: string[] = []): string[] => {
  for (const e of readdirSync(`${APP}/${dir}`, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name !== '(tabs)' && e.name !== 'onboarding') routes(`${dir}${e.name}/`, out);
    } else if (!e.name.startsWith('_')) out.push(dir + e.name.replace('.tsx', ''));
  }
  return out;
};

it('a guest can open only the start, Profile and Support pages outside the tabs', () => {
  expect(routes().filter(guestCanOpen).sort()).toEqual(['index', 'profile/index', 'support/index']);
  for (const r of ['tournament/[id]/index', 'match/[id]', 'venues/index', 'notifications', 'challenge/index']) expect(routes()).toContain(r);
});
it('a guest can open Home, the Tournaments list and their Passport sign-in page in the bar', () => {
  const tabs = readdirSync(`${APP}/(tabs)`, { withFileTypes: true }).map((e) => e.name).filter((f) => !f.startsWith('_')).map((f) => f.replace('.tsx', ''));
  expect(tabs.filter(guestCanOpenTab).sort()).toEqual(['index', 'passport', 'tournaments']);
});
