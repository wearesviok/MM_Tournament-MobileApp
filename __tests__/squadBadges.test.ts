/// <reference types="jest" />
import { AVATAR_ICONS, defaultNameColor, initialsColorOn, LIME_NAME_COLOR, NAME_COLORS, sportBadgeImage, SQUAD_SPORT_IDS } from '@/config/squad';
import { createInAppMessages } from '@/messaging/inAppMessages';
import { badgeFace } from '@/squad/avatar';
import { isSquadError } from '@/squad/server/errors';
import { seedSquads } from '@/squad/server/seed';
import { createSquadServer } from '@/squad/server/server';
import { createStore } from '@/squad/server/store';
import { sportTiers, tiersSpoken, type TierInput } from '@/squad/tiers';

const sp = (sport: string, recentMatches90d: number, wins = 0, lastMatchAt: string | null = recentMatches90d ? '2026-12-01T10:00:00Z' : null): TierInput => ({ sport, recentMatches90d, wins, lastMatchAt });
const order = (xs: TierInput[]) => sportTiers(xs).map((t) => `${t.sport}:${t.tier}`);

describe('sportTiers: gold, silver, bronze by matches in the last 90 days', () => {
  test('most played first: 1st gold, 2nd silver, 3rd bronze, whatever order they come in', () => {
    expect(order([sp('football', 2), sp('cricket', 9), sp('badminton', 5)])).toEqual(['cricket:gold', 'badminton:silver', 'football:bronze']);
  });

  test('tie on matches: more total wins in that sport goes first', () => {
    expect(order([sp('football', 4, 1), sp('cricket', 4, 3)])).toEqual(['cricket:gold', 'football:silver']);
  });

  test('tie on matches and wins: the most recent match goes first', () => {
    expect(order([sp('football', 4, 2, '2026-11-01T10:00:00Z'), sp('cricket', 4, 2, '2026-12-10T10:00:00Z')])).toEqual(['cricket:gold', 'football:silver']);
  });

  test('a full tie keeps the order given (stable)', () => {
    expect(order([sp('volleyball', 3, 1), sp('football', 3, 1)])).toEqual(['volleyball:gold', 'football:silver']);
  });

  test('0 matches in the window is grey, sorted after played sports, and does not use up a podium place', () => {
    expect(order([sp('cricket', 0, 40), sp('football', 1)])).toEqual(['football:gold', 'cricket:grey']);
    expect(order([sp('cricket', 0), sp('badminton', 0)])).toEqual(['cricket:grey', 'badminton:grey']);
  });

  test('1, 2 and 3 sports', () => {
    expect(order([sp('cricket', 3)])).toEqual(['cricket:gold']);
    expect(order([sp('cricket', 3), sp('football', 1)])).toEqual(['cricket:gold', 'football:silver']);
    expect(order([sp('cricket', 3), sp('football', 1), sp('badminton', 2)])).toEqual(['cricket:gold', 'badminton:silver', 'football:bronze']);
    expect(sportTiers([])).toEqual([]);
  });

  test('screen-reader text names each sport and tier', () => {
    const t = sportTiers([sp('cricket', 3), sp('badminton', 2), sp('football', 1)]);
    expect(tiersSpoken(t, (s) => s[0]!.toUpperCase() + s.slice(1))).toBe('Cricket gold, Badminton silver, Football bronze');
  });

  test('every Squad sport has all five badge images', () => {
    for (const s of SQUAD_SPORT_IDS) for (const tier of ['gold', 'silver', 'bronze', 'lime', 'grey'] as const) expect(sportBadgeImage(s, tier)).toBeTruthy();
  });
});

describe('badge choice: photo > icon > initials on the name colour', () => {
  test('a photo wins over an icon, an icon wins over initials', () => {
    expect(badgeFace({ photoUrl: 'https://x/p.jpg', iconId: 'star', nameColor: '#2350B8' }, 'u1').kind).toBe('photo');
    expect(badgeFace({ photoUrl: null, iconId: 'star', nameColor: '#2350B8' }, 'u1').kind).toBe('icon');
    expect(badgeFace({ photoUrl: null, iconId: null, nameColor: '#2350B8' }, 'u1')).toEqual({ kind: 'initials', bg: '#2350B8', fg: '#FFFFFF' });
  });

  test('a photo that fails to load falls back to the icon, then the colour', () => {
    expect(badgeFace({ photoUrl: 'x', iconId: 'bolt', nameColor: '#0F766E' }, 'u1', true).kind).toBe('icon');
    expect(badgeFace({ photoUrl: 'x', iconId: null, nameColor: '#0F766E' }, 'u1', true)).toMatchObject({ kind: 'initials', bg: '#0F766E' });
  });

  test('an unknown icon id is ignored', () => {
    expect(badgeFace({ photoUrl: null, iconId: 'dragon', nameColor: '#0F766E' }, 'u1').kind).toBe('initials');
  });

  test('initials are navy on Lime and white on every other colour', () => {
    expect(initialsColorOn(LIME_NAME_COLOR)).toBe('#0B1633');
    for (const c of NAME_COLORS.filter((x) => x.hex !== LIME_NAME_COLOR)) expect(initialsColorOn(c.hex)).toBe('#FFFFFF');
  });

  test('default colour is stable per user id, one of the 8, and never Lime', () => {
    const ids = Array.from({ length: 400 }, (_, i) => `MM_${100000 + i * 37}`);
    for (const id of ids) {
      const c = defaultNameColor(id);
      expect(c).toBe(defaultNameColor(id));
      expect(c).not.toBe(LIME_NAME_COLOR);
      expect(NAME_COLORS.some((x) => x.hex === c)).toBe(true);
    }
    expect(new Set(ids.map(defaultNameColor)).size).toBeGreaterThan(3);
  });

  test('a missing or unknown colour uses the default for the id', () => {
    expect(badgeFace(null, 'abc')).toMatchObject({ kind: 'initials', bg: defaultNameColor('abc') });
    expect(badgeFace({ nameColor: '#123456' }, 'abc')).toMatchObject({ kind: 'initials', bg: defaultNameColor('abc') });
  });
});

describe('server: badge data', () => {
  function setup() {
    let t = Date.parse('2026-12-12T10:00:00Z');
    const server = createSquadServer({ store: createStore({ now: () => t }), messaging: createInAppMessages() });
    const KOCHI = { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' };
    return { server, KOCHI, advance: (ms: number) => (t += ms) };
  }
  const code = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return isSquadError(e) ? (e as { code: string }).code : String(e);
    }
    return 'OK';
  };

  test('a new user gets the stable default colour, no photo, no icon', async () => {
    const { server } = setup();
    await server.syncUser({ id: 'u1', name: 'Asha K' });
    const p = await server.getPlayer({ userId: 'u1' }, 'u1');
    expect(p.avatar).toEqual({ photoUrl: null, iconId: null, nameColor: defaultNameColor('u1') });
  });

  test('rejects unknown colours and icons, non-images and photos of 5 MB or more', async () => {
    const { server } = setup();
    await server.syncUser({ id: 'u1', name: 'Asha K' });
    const me = { userId: 'u1' };
    expect(await code(server.updateMyAvatar(me, { nameColor: '#123456' }))).toBe('VALIDATION');
    expect(await code(server.updateMyAvatar(me, { iconId: 'dragon' }))).toBe('VALIDATION');
    expect(await code(server.updateMyAvatar(me, { photo: { uri: 'file:///a.pdf', mimeType: 'application/pdf', sizeBytes: 1000 } }))).toBe('VALIDATION');
    expect(await code(server.updateMyAvatar(me, { photo: { uri: 'file:///a.jpg', mimeType: 'image/jpeg', sizeBytes: 5 * 1024 * 1024 } }))).toBe('VALIDATION');
    expect(await code(server.updateMyAvatar({ userId: null }, { nameColor: '#2350B8' }))).toBe('UNAUTHORIZED');
    expect(await code(server.updateMyAvatar(me, { nameColor: '#d7ff00', iconId: AVATAR_ICONS[0].id }))).toBe('OK');
  });

  test('photo and icon replace each other; the name colour stays', async () => {
    const { server } = setup();
    await server.syncUser({ id: 'u1', name: 'Asha K' });
    const me = { userId: 'u1' };
    await server.updateMyAvatar(me, { nameColor: '#6B3FA0', iconId: 'star' });
    let a = await server.updateMyAvatar(me, { photo: { uri: 'file:///me.jpg', mimeType: 'image/jpeg', sizeBytes: 120_000 } });
    expect(a).toEqual({ photoUrl: 'file:///me.jpg', iconId: null, nameColor: '#6B3FA0' });
    a = await server.updateMyAvatar(me, { iconId: 'bolt' });
    expect(a).toEqual({ photoUrl: null, iconId: 'bolt', nameColor: '#6B3FA0' });
    a = await server.updateMyAvatar(me, { iconId: null });
    expect(a).toEqual({ photoUrl: null, iconId: null, nameColor: '#6B3FA0' });
  });

  test('squad colour must be one of the 8', async () => {
    const { server, KOCHI } = setup();
    await server.syncUser({ id: 'u1', name: 'Asha K', sports: [{ sport: 'football', position: 'Forward' }] });
    expect(await code(server.createSquad({ userId: 'u1' }, { name: 'Bad Colour FC', sport: 'football', location: KOCHI, color: '#000000' }))).toBe('VALIDATION');
    const sq = await server.createSquad({ userId: 'u1' }, { name: 'Teal FC', sport: 'football', location: KOCHI, color: '#0F766E' });
    expect(sq.color).toBe('#0F766E');
    const def = await server.createSquad({ userId: 'u1' }, { name: 'Auto FC', sport: 'football', location: KOCHI });
    expect(NAME_COLORS.some((c) => c.hex === def.color) && def.color !== LIME_NAME_COLOR).toBe(true);
  });

  test('recentMatches90d counts verified matches in the last 90 days only, and moves as time passes', async () => {
    const { server, KOCHI, advance } = setup();
    await server.syncUser({ id: 'u1', name: 'Asha K', location: KOCHI, sports: [{ sport: 'badminton', position: 'Singles' }] });
    const at = (daysAgo: number) => new Date(Date.parse('2026-12-12T10:00:00Z') - daysAgo * 86_400_000).toISOString();
    const rec = (id: string, daysAgo: number, status: 'verified' | 'pending' = 'verified') =>
      server.recordMatchResult({ externalId: id, sport: 'badminton', squadId: null, opponent: 'X', outcome: 'won', score: '2–0', lineup: ['u1'], playedAt: at(daysAgo), status });
    await rec('a', 10);
    await rec('b', 80);
    await rec('c', 120);
    await rec('d', 5, 'pending');
    let s = (await server.getPlayer({ userId: 'u1' }, 'u1')).sports[0]!;
    expect(s).toMatchObject({ matches: 3, recentMatches90d: 2, lastMatchAt: at(10) });
    advance(15 * 86_400_000);
    s = (await server.getPlayer({ userId: 'u1' }, 'u1')).sports[0]!;
    expect(s.recentMatches90d).toBe(1);
  });

  test('player cards carry all of the player’s sports, and the seed shows a mix of tiers and badges', async () => {
    const { server } = setup();
    // The sample matches are dated back from Date.now(): hold it at the server's own clock, or the 90 days drift apart.
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-12T10:00:00Z'));
    await seedSquads(server).finally(() => now.mockRestore());
    const page = await server.listPlayers({ userId: 'MM_482913' }, { sport: 'cricket', pageSize: 50 });
    const jithin = page.items.find((p) => p.id === 'MM_310001')!;
    expect(jithin.sports.map((x) => x.sport).sort()).toEqual(['badminton', 'cricket', 'volleyball']);
    // Listed under cricket, but volleyball is his gold sport; badminton has no matches (grey).
    expect(sportTiers(jithin.sports).map((t) => `${t.sport}:${t.tier}`)).toEqual(['volleyball:gold', 'cricket:silver', 'badminton:grey']);
    expect(jithin.avatar.iconId).toBe('bolt');
    const vishnu = page.items.find((p) => p.id === 'MM_310004')!;
    expect(sportTiers(vishnu.sports).every((t) => t.tier === 'grey')).toBe(true);
    const withThree = page.items.filter((p) => p.sports.length === 3).length;
    expect(withThree).toBeGreaterThanOrEqual(3);
    const faces = page.items.map((p) => badgeFace(p.avatar, p.id).kind);
    expect(faces).toContain('photo');
    expect(faces).toContain('icon');
    expect(new Set(page.items.map((p) => p.avatar.nameColor)).size).toBeGreaterThan(4);
  });

  test('squad members carry their sports for badges', async () => {
    const { server } = setup();
    await seedSquads(server);
    const list = (await server.listSquads({ userId: 'MM_482913' }, { sport: 'cricket', q: 'Kakkanad' })).items[0]!;
    const d = await server.getSquad({ userId: 'MM_482913' }, list.id);
    expect(d.memberList!.every((m) => Array.isArray(m.sports) && m.sports.length >= 1 && m.avatar.nameColor)).toBe(true);
  });
});
