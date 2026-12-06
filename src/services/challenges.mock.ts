import { VENUE_MAP as V, type Challenge, type ExploreTeam, type NewChallenge, type OpponentState, type RankedTeam, type Side } from './challenges.model';
import { haversineKm, type LatLng, type MyTeam } from './tournaments.model';
import { getMyTeams } from './tournaments.mock';

/** Challenges service, mock mode (EXPO_PUBLIC_USE_MOCKS=1): typed in-memory data with fake latency. */

const DAY = 86400000;
const iso = (days: number) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const side = (id: string, name: string, initials: string, color: string, kind: Side['kind'] = 'team'): Side => ({ id, name, initials, color, kind });

/** My sides (the demo player's teams + the player). */
const ME = {
  strikers: side('team-strikers', 'Kakkanad Strikers', 'KS', '#071B49'),
  vyttilaFc: side('team-vyttila-fc', 'Vyttila FC', 'VF', '#071B49'),
  me: side('me', 'You', 'ME', '#0A2A8F', 'player'),
};

export const TEAMS: ExploreTeam[] = [
  { id: 'team-strikers', name: 'Kakkanad Strikers', initials: 'KS', color: '#071B49', sport: 'cricket', level: 'advanced', members: 14, area: 'Kakkanad', lat: 10.0159, lng: 76.3419 },
  { id: 'xt-edp-eagles', name: 'Edappally Eagles', initials: 'EE', color: '#0A2A8F', sport: 'cricket', level: 'advanced', members: 13, area: 'Edappally', lat: 10.0261, lng: 76.3083 },
  { id: 'xt-klr-knights', name: 'Kaloor Knights', initials: 'KK', color: '#071B49', sport: 'cricket', level: 'intermediate', members: 12, area: 'Kaloor', lat: 9.9972, lng: 76.2997 },
  { id: 'xt-infopark-xi', name: 'InfoPark Techies XI', initials: 'IT', color: '#0A1A4A', sport: 'cricket', level: 'advanced', members: 15, area: 'Kakkanad', lat: 10.0105, lng: 76.364 },
  { id: 'xt-vyt-warriors', name: 'Vyttila Warriors', initials: 'VW', color: '#0A2A8F', sport: 'cricket', level: 'professional', members: 16, area: 'Vyttila', lat: 9.9673, lng: 76.3184 },
  { id: 'xt-trp-tuskers', name: 'Thrippunithura Tuskers', initials: 'TT', color: '#071B49', sport: 'cricket', level: 'beginner', members: 11, area: 'Thrippunithura', lat: 9.9439, lng: 76.3482 },
  { id: 'xt-blue-waves', name: 'Kochi Blue Waves FC', initials: 'BW', color: '#071B49', sport: 'football', level: 'intermediate', members: 10, area: 'Kakkanad', lat: 10.02, lng: 76.35 },
  { id: 'xt-marine-utd', name: 'Marine Drive United', initials: 'MU', color: '#0A2A8F', sport: 'football', level: 'advanced', members: 9, area: 'Marine Drive', lat: 9.9822, lng: 76.2756 },
  { id: 'xt-edp-city', name: 'Edappally City FC', initials: 'EC', color: '#0A1A4A', sport: 'football', level: 'beginner', members: 8, area: 'Edappally', lat: 10.0261, lng: 76.3083 },
  { id: 'xt-kaloor-xi', name: 'Kaloor Stadium XI', initials: 'KX', color: '#071B49', sport: 'football', level: 'intermediate', members: 11, area: 'Kaloor', lat: 9.9972, lng: 76.2997 },
  { id: 'team-vyttila-fc', name: 'Vyttila FC', initials: 'VF', color: '#071B49', sport: 'football', level: 'intermediate', members: 4, area: 'Vyttila', lat: 9.9673, lng: 76.3184 },
  { id: 'xt-smash-duo', name: 'Smash Bros (doubles)', initials: 'SB', color: '#0A2A8F', sport: 'badminton', level: 'intermediate', members: 2, area: 'Edappally', lat: 10.0273, lng: 76.3087 },
  { id: 'xt-shuttle-club', name: 'Shuttle Hub Club', initials: 'SH', color: '#071B49', sport: 'badminton', level: 'beginner', members: 18, area: 'Kakkanad', lat: 10.023, lng: 76.33 },
  { id: 'xt-feather-squad', name: 'Feather Squad', initials: 'FS', color: '#0A1A4A', sport: 'badminton', level: 'advanced', members: 6, area: 'Palarivattom', lat: 10.001, lng: 76.306 },
  { id: 'xt-raiders', name: 'Thrikkakara Raiders', initials: 'TR', color: '#0A2A8F', sport: 'kabaddi', level: 'intermediate', members: 10, area: 'Kakkanad', lat: 10.019, lng: 76.346 },
  { id: 'xt-hoops', name: 'Palarivattom Hoops', initials: 'PH', color: '#071B49', sport: 'basketball', level: 'beginner', members: 7, area: 'Palarivattom', lat: 10.001, lng: 76.306 },
];

const OPP = (t: ExploreTeam): Side => side(t.id, t.name, t.initials, t.color);
const byId = (id: string) => TEAMS.find((t) => t.id === id)!;

/** Opponents that were deleted / blocked me (rematch hidden). */
export const OPPONENT_STATE: Record<string, OpponentState> = {
  'xt-gone-fc': { exists: false, blockedMe: false },
  'xt-trp-tuskers': { exists: true, blockedMe: true },
};

let CHALLENGES: Challenge[] = [
  // open — anyone can accept
  { id: 'c-open-1', title: 'Sunday T10 friendly', sport: 'cricket', format: 'T10 · tennis ball', level: 'advanced', status: 'open', date: iso(2), time: '07:00', venue: V.maidaan, challenger: OPP(byId('xt-edp-eagles')), mine: false },
  { id: 'c-open-2', title: '5-a-side evening match', sport: 'football', format: '5-a-side · 2×20 min', level: 'intermediate', status: 'open', date: iso(1), time: '19:00', venue: V.infopark, challenger: OPP(byId('xt-blue-waves')), mine: false },
  { id: 'c-open-3', title: 'Doubles ladder warm-up', sport: 'badminton', format: 'Doubles · best of 3', level: 'intermediate', status: 'open', date: iso(4), time: '06:30', venue: V.shuttle, challenger: OPP(byId('xt-smash-duo')), mine: false },
  { id: 'c-open-4', title: 'Kabaddi practice match', sport: 'kabaddi', format: '7-a-side · 2×20 min', level: 'intermediate', status: 'open', date: iso(6), time: '18:00', venue: V.kabaddi, challenger: OPP(byId('xt-raiders')), mine: false },
  // upcoming — accepted, mine
  { id: 'c-up-1', title: 'Strikers vs Kaloor Knights', sport: 'cricket', format: 'T10 · tennis ball', level: 'intermediate', status: 'upcoming', date: iso(-1), time: '16:30', venue: V.kaloor, challenger: ME.strikers, opponent: OPP(byId('xt-klr-knights')), mine: true, mySide: 'challenger', canReport: true },
  // pending — sent, waiting
  { id: 'c-pend-1', title: 'Rematch: Strikers vs Edappally Eagles', sport: 'cricket', format: 'T20 · leather ball', level: 'advanced', status: 'pending', date: iso(9), time: '07:00', venue: V.vyttila, challenger: ME.strikers, opponent: OPP(byId('xt-edp-eagles')), mine: true, rematchOf: 'c-done-2' },
  // pending — received: Strikers were challenged and can accept or decline
  { id: 'c-pend-in-1', title: 'Vyttila Warriors vs Strikers', sport: 'cricket', format: 'T10 · tennis ball', level: 'advanced', status: 'pending', date: iso(5), time: '16:00', venue: V.vyttila, challenger: OPP(byId('xt-vyt-warriors')), opponent: ME.strikers, mine: true, mySide: 'opponent', canRespond: true },
  // completed — mine (newest first after sorting)
  { id: 'c-done-1', title: 'Strikers vs InfoPark Techies XI', sport: 'cricket', format: 'T10 · tennis ball', level: 'advanced', status: 'completed', date: iso(-3), time: '07:00', venue: V.maidaan, challenger: ME.strikers, opponent: OPP(byId('xt-infopark-xi')), mine: true, result: { outcome: 'win', score: '112/4 vs 98/9' } },
  { id: 'c-done-2', title: 'Strikers vs Edappally Eagles', sport: 'cricket', format: 'T20 · leather ball', level: 'advanced', status: 'completed', date: iso(-10), time: '07:00', venue: V.vyttila, challenger: OPP(byId('xt-edp-eagles')), opponent: ME.strikers, mine: true, result: { outcome: 'loss', score: '146/7 vs 151/5' } },
  { id: 'c-done-3', title: 'Vyttila FC vs Marine Drive United', sport: 'football', format: '5-a-side · 2×20 min', level: 'advanced', status: 'completed', date: iso(-15), time: '19:00', venue: V.infopark, challenger: ME.vyttilaFc, opponent: OPP(byId('xt-marine-utd')), mine: true, result: { outcome: 'draw', score: '3–3' } },
  { id: 'c-done-4', title: 'Singles vs Feather Squad', sport: 'badminton', format: 'Singles · best of 3', level: 'advanced', status: 'completed', date: iso(-21), time: '06:30', venue: V.edappally, challenger: ME.me, opponent: OPP(byId('xt-feather-squad')), mine: true, result: { outcome: 'win', score: '21–17, 21–19' } },
  { id: 'c-done-5', title: 'Strikers vs Thrippunithura Tuskers', sport: 'cricket', format: 'T10 · tennis ball', level: 'beginner', status: 'completed', date: iso(-30), time: '16:00', venue: V.kaloor, challenger: ME.strikers, opponent: OPP(byId('xt-trp-tuskers')), mine: true, result: { outcome: 'win', score: '120/2 vs 64 all out' } },
  { id: 'c-done-6', title: 'Vyttila FC vs Gone FC', sport: 'football', format: '7-a-side · 2×25 min', level: 'intermediate', status: 'completed', date: iso(-44), time: '17:00', venue: V.palari, challenger: ME.vyttilaFc, opponent: side('xt-gone-fc', 'Gone FC', 'GF', '#5A6688'), mine: true, result: { outcome: 'loss', score: '1–2' } },
  { id: 'c-done-7', title: 'Strikers vs Kaloor Knights', sport: 'cricket', format: 'T10 · tennis ball', level: 'intermediate', status: 'completed', date: iso(-60), time: '07:00', venue: V.kaloor, challenger: ME.strikers, opponent: OPP(byId('xt-klr-knights')), mine: true, result: { outcome: 'win' } },
];

const wait = (ms = 350) => new Promise<void>((r) => setTimeout(r, ms + Math.random() * 150));
const fail = () => (globalThis as { __mmChallengesError?: boolean }).__mmChallengesError;

/** All challenges the player can see (open ones + their own). */
export async function listChallenges(): Promise<Challenge[]> {
  await wait();
  if (fail()) throw new Error('Network error');
  return CHALLENGES.map((c) => ({ ...c }));
}

/** Completed, newest first. */
export async function myHistory(limit?: number): Promise<Challenge[]> {
  await wait(250);
  if (fail()) throw new Error('Network error');
  const done = CHALLENGES.filter((c) => c.mine && c.status === 'completed').sort((a, b) => b.date.localeCompare(a.date));
  return limit ? done.slice(0, limit) : done;
}

/** Active: accepted (upcoming) + sent / received (pending). */
export async function myActive(): Promise<Challenge[]> {
  await wait(250);
  return CHALLENGES.filter((c) => c.mine && (c.status === 'upcoming' || c.status === 'pending')).sort((a, b) => a.date.localeCompare(b.date));
}

export async function opponentStates(): Promise<Record<string, OpponentState>> {
  await wait(100);
  return { ...OPPONENT_STATE };
}

/** Teams directory near the player (recommendations are ranked client-side by `rankTeams`). */
export async function teamDirectory(centre?: LatLng): Promise<RankedTeam[]> {
  await wait();
  if (fail()) throw new Error('Network error');
  return TEAMS.map((t) => ({ ...t, distanceKm: centre ? haversineKm(centre, t) : undefined }));
}

/** The player's teams (excluded from recommendations; used as "Challenge as"). */
export async function myTeams(sport?: string): Promise<MyTeam[]> {
  const sports = sport ? [sport] : ['cricket', 'football', 'badminton', 'kabaddi', 'basketball'];
  return (await Promise.all(sports.map((s) => getMyTeams(s)))).flat();
}

/** Sends a challenge (pending until the opponent accepts). */
export async function createChallenge(input: NewChallenge): Promise<Challenge> {
  await wait(500);
  const mineSide = input.asTeamId ? CHALLENGES.find((c) => c.challenger.id === input.asTeamId)?.challenger : undefined;
  const challenger = mineSide ?? ME.me;
  const c: Challenge = {
    id: `c-${Date.now()}`,
    title: `${input.rematchOf ? 'Rematch: ' : ''}${challenger.name === 'You' ? 'You' : challenger.name} vs ${input.opponent.name}`,
    sport: input.sport,
    format: input.format,
    level: input.level,
    status: 'pending',
    date: input.date,
    time: input.time,
    venue: input.venue,
    challenger,
    opponent: input.opponent,
    mine: true,
    rematchOf: input.rematchOf,
  };
  CHALLENGES = [...CHALLENGES, c];
  return c;
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  await wait(150);
  return CHALLENGES.find((c) => c.id === id) ?? null;
}

function patch(id: string, p: Partial<Challenge>): Challenge {
  const c = CHALLENGES.find((x) => x.id === id);
  if (!c) throw new Error('Challenge not found');
  const next = { ...c, ...p };
  CHALLENGES = CHALLENGES.map((x) => (x.id === id ? next : x));
  return { ...next };
}

export async function acceptChallenge(id: string): Promise<Challenge> {
  await wait(300);
  return patch(id, { status: 'upcoming', canRespond: false });
}

export async function declineChallenge(id: string): Promise<void> {
  await wait(300);
  CHALLENGES = CHALLENGES.filter((c) => c.id !== id);
}

export async function reportResult(id: string, r: { outcome: 'win' | 'loss' | 'draw'; score?: string }): Promise<Challenge> {
  await wait(300);
  return patch(id, { status: 'completed', result: r, canReport: false, resultState: undefined });
}

export async function getExploreTeam(id: string, centre?: LatLng): Promise<RankedTeam | null> {
  const t = TEAMS.find((x) => x.id === id);
  return t ? { ...t, distanceKm: centre ? haversineKm(centre, t) : undefined } : null;
}
