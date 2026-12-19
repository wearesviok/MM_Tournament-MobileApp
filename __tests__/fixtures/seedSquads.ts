import { NAME_COLORS, type SquadSkill } from '@/config/squad';
import type { SquadLocation } from '@/squad/types';
import type { SquadServer } from '@/squad/server/server';
import { SEED_PHOTO } from './seedPhoto';

/**
 * DEV seed for the in-app Squad backend (Kochi-first sample players and squads). Everything goes through the real
 * endpoints (create → invite → accept), so the sample data obeys every rule. Stats come only from the verified
 * results recorded at the end; the pending ones are there to show they don't count.
 * Not used by the real backend.
 */
const hex = (id: string) => NAME_COLORS.find((c) => c.id === id)!.hex;
const K = (city: string, district = 'Ernakulam'): SquadLocation => ({ state: 'Kerala', district, city });
type P = { id: string; name: string; loc: SquadLocation; sports: [string, string, SquadSkill][]; availability?: 'available' | 'not_available' | 'open_to_invitations'; activeDaysAgo: number };

const PLAYERS: P[] = [
  { id: 'MM-482913', name: 'Arun Thomas', loc: K('Kakkanad'), sports: [['cricket', 'Batter', 'advanced'], ['football', 'Winger', 'intermediate'], ['volleyball', 'Opposite', 'beginner']], activeDaysAgo: 0 },
  { id: 'MM-660392', name: 'Sanju Varghese', loc: K('Edappally'), sports: [['cricket', 'All-rounder', 'advanced']], availability: 'available', activeDaysAgo: 1 },
  { id: 'MM-310001', name: 'Jithin Suresh', loc: K('Kakkanad'), sports: [['cricket', 'Bowler', 'advanced'], ['volleyball', 'Setter', 'intermediate'], ['badminton', 'Singles', 'beginner']], availability: 'available', activeDaysAgo: 0 },
  { id: 'MM-310002', name: 'Akhil Raj', loc: K('Kakkanad'), sports: [['cricket', 'Wicket-keeper', 'intermediate']], availability: 'open_to_invitations', activeDaysAgo: 2 },
  { id: 'MM-310003', name: 'Rahul Menon', loc: K('Kaloor'), sports: [['cricket', 'Batter', 'intermediate'], ['badminton', 'Doubles', 'beginner'], ['football', 'Winger', 'beginner']], availability: 'available', activeDaysAgo: 3 },
  { id: 'MM-310004', name: 'Vishnu S.', loc: K('Vyttila'), sports: [['cricket', 'Bowler', 'beginner'], ['football', 'Defender', 'beginner'], ['badminton', 'Doubles', 'beginner']], availability: 'not_available', activeDaysAgo: 9 },
  { id: 'MM-310005', name: 'Nihal Shaji', loc: K('Kochi'), sports: [['football', 'Forward', 'advanced']], availability: 'available', activeDaysAgo: 0 },
  { id: 'MM-310006', name: 'Fahad Kareem', loc: K('Aluva'), sports: [['football', 'Striker', 'advanced']], availability: 'open_to_invitations', activeDaysAgo: 1 },
  { id: 'MM-310007', name: 'Joel Paul', loc: K('Aluva'), sports: [['football', 'Goalkeeper', 'intermediate']], availability: 'available', activeDaysAgo: 4 },
  { id: 'MM-310008', name: 'Basil George', loc: K('Fort Kochi'), sports: [['football', 'Defender', 'intermediate'], ['volleyball', 'Libero', 'beginner']], availability: 'available', activeDaysAgo: 2 },
  { id: 'MM-310009', name: 'Midhun Das', loc: K('Edappally'), sports: [['football', 'Midfielder', 'professional']], availability: 'open_to_invitations', activeDaysAgo: 0 },
  { id: 'MM-310010', name: 'Aswin Kumar', loc: K('Thrissur', 'Thrissur'), sports: [['football', 'Winger', 'intermediate']], availability: 'available', activeDaysAgo: 5 },
  { id: 'MM-204876', name: 'Anjali Menon', loc: K('Edappally'), sports: [['badminton', 'Singles', 'advanced'], ['pickleball', 'Doubles', 'intermediate']], availability: 'available', activeDaysAgo: 0 },
  { id: 'MM-310011', name: 'Fathima Rahman', loc: K('Kaloor'), sports: [['badminton', 'Doubles', 'advanced']], availability: 'open_to_invitations', activeDaysAgo: 1 },
  { id: 'MM-310012', name: 'Meera Krishnan', loc: K('Thrippunithura'), sports: [['badminton', 'Mixed doubles', 'intermediate']], availability: 'available', activeDaysAgo: 6 },
  { id: 'MM-310013', name: 'Rohan Kurian', loc: K('Kozhikode', 'Kozhikode'), sports: [['badminton', 'Singles', 'professional']], availability: 'available', activeDaysAgo: 2 },
  { id: 'MM-310014', name: 'Abhijith Nair', loc: K('Kakkanad'), sports: [['volleyball', 'Outside hitter', 'advanced']], availability: 'available', activeDaysAgo: 0 },
  { id: 'MM-310015', name: 'Ben Mathew', loc: K('Vyttila'), sports: [['volleyball', 'Middle blocker', 'intermediate']], availability: 'open_to_invitations', activeDaysAgo: 3 },
  { id: 'MM-310016', name: 'Sreejith Pillai', loc: K('Kochi'), sports: [['volleyball', 'Opposite', 'advanced'], ['football', 'Defender', 'beginner']], availability: 'available', activeDaysAgo: 1 },
  { id: 'MM-310017', name: 'Divya Thomas', loc: K('Thiruvananthapuram', 'Thiruvananthapuram'), sports: [['volleyball', 'Setter', 'professional']], availability: 'available', activeDaysAgo: 8 },
  { id: 'MM-310018', name: 'Kevin Joseph', loc: K('Edappally'), sports: [['cricket', 'All-rounder', 'intermediate'], ['football', 'Midfielder', 'intermediate'], ['volleyball', 'Libero', 'beginner']], availability: 'available', activeDaysAgo: 1 },
  { id: 'MM-905113', name: 'Rejo Thomas', loc: K('Kochi'), sports: [['pickleball', 'Doubles', 'advanced']], availability: 'available', activeDaysAgo: 0 },
  { id: 'MM-310020', name: 'Siby Varghese', loc: K('Kakkanad'), sports: [['pickleball', 'Mixed doubles', 'intermediate'], ['badminton', 'Doubles', 'beginner']], availability: 'open_to_invitations', activeDaysAgo: 2 },
  { id: 'MM-310019', name: 'Private Player', loc: K('Kaloor'), sports: [['football', 'Defender', 'intermediate']], availability: 'available', activeDaysAgo: 2 },
  // The people who post the sample open challenges and walk in the sample fitness group.
  { id: 'MM-310021', name: 'Nikhil P.', loc: K('Vyttila'), sports: [['football', 'Midfielder', 'intermediate']], availability: 'available', activeDaysAgo: 1 },
  { id: 'MM-310022', name: 'Asha V.', loc: K('Kaloor'), sports: [['volleyball', 'Setter', 'beginner']], availability: 'available', activeDaysAgo: 2 },
  { id: 'MM-310023', name: 'Dev S.', loc: K('Kakkanad'), sports: [['cricket', 'All-rounder', 'intermediate']], availability: 'available', activeDaysAgo: 3 },
];

export async function seedSquads(server: SquadServer) {
  const s = server.store;
  for (const p of PLAYERS) {
    await server.syncUser({ id: p.id, name: p.name, location: p.loc, sports: p.sports.map(([sport, position, skill]) => ({ sport, position, skill })) });
    const u = s.users.get(p.id)!;
    u.location = p.loc;
    if (p.availability) u.availability = p.availability;
  }
  // Badges: most players on different name colours (Lime included), 3 with a built-in icon, 1 with a photo.
  PLAYERS.forEach((p, i) => (s.users.get(p.id)!.avatar.nameColor = NAME_COLORS[(i + 1) % NAME_COLORS.length]!.hex));
  await server.updateMyAvatar({ userId: 'MM-204876' }, { iconId: 'star' });
  await server.updateMyAvatar({ userId: 'MM-310001' }, { iconId: 'bolt' });
  await server.updateMyAvatar({ userId: 'MM-310005' }, { iconId: 'shield' });
  await server.updateMyAvatar({ userId: 'MM-660392' }, { photo: { uri: SEED_PHOTO, mimeType: 'image/jpeg', sizeBytes: 1600 } });
  s.users.get('MM-310019')!.privacy.profile = 'private';
  s.users.get('MM-310009')!.privacy.messages = 'friends';

  const as = (userId: string) => ({ userId });
  /** Invite + accept: members always join with consent, even in sample data. */
  const add = async (squadId: string, adminId: string, userId: string, position: string) => {
    const inv = await server.invitePlayer(as(adminId), squadId, { userId, position });
    await server.respondInvitation(as(userId), inv.id, true);
  };

  const strikers = await server.createSquad(as('MM-482913'), {
    name: 'Kakkanad Strikers',
    color: hex('navy'),
    sport: 'cricket',
    location: K('Kakkanad'),
    category: 'Open',
    description: 'Weekend tennis-ball and leather-ball cricket in Kakkanad. Nets on Wednesdays at InfoPark ground.',
    maxMembers: 15,
    position: 'Batter',
    requiredPositions: [{ position: 'Bowler', count: 4 }, { position: 'Wicket-keeper', count: 1 }],
  });
  await add(strikers.id, 'MM-482913', 'MM-310001', 'Bowler');
  await add(strikers.id, 'MM-482913', 'MM-310002', 'Wicket-keeper');
  await server.setMemberRole(as('MM-482913'), strikers.id, 'MM-310001', 'vice_captain');

  const eagles = await server.createSquad(as('MM-660392'), {
    name: 'Edappally Eagles',
    color: hex('red'),
    sport: 'cricket',
    location: K('Edappally'),
    category: 'Open',
    description: 'Competitive club cricket. T20 league regulars.',
    maxMembers: 12,
    position: 'All-rounder',
    requiresApproval: true,
    requiredPositions: [{ position: 'Batter', count: 3 }],
  });
  await add(eagles.id, 'MM-660392', 'MM-310003', 'Batter');
  await add(eagles.id, 'MM-660392', 'MM-310018', 'All-rounder');

  const waves = await server.createSquad(as('MM-310005'), {
    name: 'Kochi Blue Waves FC',
    color: hex('royal'),
    sport: 'football',
    location: K('Kochi'),
    category: 'Men',
    description: 'Sevens and elevens around Kochi. Training Tue/Thu 7 PM at Panampilly turf.',
    maxMembers: 16,
    position: 'Forward',
    requiredPositions: [{ position: 'Goalkeeper', count: 1 }, { position: 'Defender', count: 4 }],
  });
  for (const [id, pos] of [['MM-310008', 'Defender'], ['MM-310009', 'Midfielder'], ['MM-310016', 'Defender'], ['MM-482913', 'Winger']] as const) await add(waves.id, 'MM-310005', id, pos);

  const aluva = await server.createSquad(as('MM-310006'), {
    name: 'Aluva Juniors',
    color: hex('amber'),
    sport: 'football',
    location: K('Aluva'),
    category: 'Junior',
    description: 'Under-19 squad. Parents welcome at sessions.',
    maxMembers: 5,
    position: 'Striker',
    visibility: 'public',
    requiresApproval: false,
  });
  for (const [id, pos] of [['MM-310007', 'Goalkeeper'], ['MM-310010', 'Winger'], ['MM-310018', 'Midfielder'], ['MM-310019', 'Defender']] as const) await add(aluva.id, 'MM-310006', id, pos);
  // Aluva Juniors is now full (5/5): recruitment is off and slots show 0.

  const smash = await server.createSquad(as('MM-204876'), {
    name: 'Smash Sisters',
    color: hex('pink'),
    sport: 'badminton',
    location: K('Edappally'),
    category: 'Women',
    description: 'Doubles practice and inter-club ties.',
    maxMembers: 6,
    position: 'Singles',
    visibility: 'private',
  });
  await add(smash.id, 'MM-204876', 'MM-310011', 'Doubles');
  await add(smash.id, 'MM-204876', 'MM-310012', 'Mixed doubles');

  const spikers = await server.createSquad(as('MM-310014'), {
    name: 'InfoPark Spikers',
    color: hex('teal'),
    sport: 'volleyball',
    location: K('Kakkanad'),
    category: 'Corporate',
    description: 'After-office volleyball at InfoPark Phase 1 court.',
    maxMembers: 10,
    position: 'Outside hitter',
    requiredPositions: [{ position: 'Setter', count: 1 }, { position: 'Libero', count: 1 }],
  });
  for (const [id, pos] of [['MM-310015', 'Middle blocker'], ['MM-310001', 'Setter'], ['MM-310016', 'Opposite']] as const) await add(spikers.id, 'MM-310014', id, pos);

  const picklers = await server.createSquad(as('MM-905113'), {
    name: 'Kochi Picklers',
    color: hex('amber'),
    sport: 'pickleball',
    location: K('Kochi'),
    category: 'Mixed',
    description: 'Doubles nights and the Panampilly ladder. Paddles to borrow for new players.',
    maxMembers: 8,
    position: 'Doubles',
    requiredPositions: [{ position: 'Mixed doubles', count: 2 }],
  });
  for (const [id, pos] of [['MM-310020', 'Mixed doubles'], ['MM-204876', 'Doubles']] as const) await add(picklers.id, 'MM-905113', id, pos);

  const thrissur = await server.createSquad(as('MM-310010'), {
    name: 'Thrissur Tuskers FC',
    color: hex('purple'),
    sport: 'football',
    location: K('Thrissur', 'Thrissur'),
    category: 'Open',
    maxMembers: 14,
    position: 'Winger',
    recruitment: 'open',
  });

  // A pending invitation for the demo user, and a join request on their squad, so My Squads has something to act on.
  await server.invitePlayer(as('MM-310014'), spikers.id, { userId: 'MM-482913', position: 'Opposite', message: 'We need one more hitter for the InfoPark league.' }).catch(() => {});
  await server.requestToJoin(as('MM-310004'), strikers.id, { position: 'Bowler' }).catch(() => {});
  // My Squads → Players for the demo user: 1 incoming request (Rahul), 1 sent (to Meera), and 4 connections:
  // Jithin (3 sports, 2 squads), Abhijith, Anjali (2 squads) and Rohan (no squad yet).
  await server.sendFriendRequest(as('MM-310003'), 'MM-482913');
  await server.sendFriendRequest(as('MM-482913'), 'MM-310012');
  for (const id of ['MM-310001', 'MM-310014', 'MM-204876', 'MM-310013']) {
    await server.sendFriendRequest(as(id), 'MM-482913');
    await server.respondFriendRequest(as('MM-482913'), id, true);
  }

  // Social: two followers (one followed back) and one more the demo user follows.
  await server.followPlayer(as('MM-310005'), 'MM-482913');
  await server.followPlayer(as('MM-310001'), 'MM-482913');
  await server.followPlayer(as('MM-482913'), 'MM-310001');
  await server.followPlayer(as('MM-482913'), 'MM-660392');

  // Verified results only count. Pending/disputed ones are recorded and ignored by every stat.
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  let n = 0;
  const res = (squadId: string, sport: string, opponent: string, outcome: 'won' | 'lost' | 'draw', score: string, lineup: string[], daysAgo: number, status: 'verified' | 'pending' | 'disputed' = 'verified', playerOfMatch?: string) =>
    server.recordMatchResult({ externalId: `seed-${++n}`, sport, squadId, opponent, outcome, score, lineup, playedAt: day(daysAgo), status, playerOfMatch });
  const S = ['MM-482913', 'MM-310001', 'MM-310002'];
  await res(strikers.id, 'cricket', 'Warriors CC', 'won', '142/6 – 118 all out', S, 30);
  await res(strikers.id, 'cricket', 'Fort Kochi CC', 'won', '160/4 – 157/9', S, 21, 'verified', 'MM-482913');
  await res(strikers.id, 'cricket', 'Edappally Eagles', 'lost', '120 all out – 121/3', S, 14);
  await res(strikers.id, 'cricket', 'InfoPark Techies XI', 'won', '178/5 – 150/8', S, 7);
  await res(strikers.id, 'cricket', 'Thrippunithura Tuskers', 'won', '133/7 – 99 all out', S, 2, 'pending');
  const E = ['MM-660392', 'MM-310003', 'MM-310018'];
  await res(eagles.id, 'cricket', 'Kakkanad Strikers', 'won', '121/3 – 120 all out', E, 14);
  await res(eagles.id, 'cricket', 'Kochi Knights', 'won', '150/2 – 149/7', E, 10);
  await res(eagles.id, 'cricket', 'Aluva Panthers', 'draw', '140/8 – 140/9', E, 5);
  const W = ['MM-310005', 'MM-310008', 'MM-310009', 'MM-310016', 'MM-482913'];
  await res(waves.id, 'football', 'Marine Drive United', 'won', '3–1', W, 20);
  await res(waves.id, 'football', 'Fort Kochi Harbour FC', 'won', '2–0', W, 13, 'verified', 'MM-482913');
  await res(waves.id, 'football', 'Edappally City FC', 'draw', '1–1', W, 6);
  await res(waves.id, 'football', 'Kaloor Stadium XI', 'won', '4–2', W.slice(0, 4), 3, 'disputed');
  const A = ['MM-310006', 'MM-310007', 'MM-310010', 'MM-310018', 'MM-310019'];
  await res(aluva.id, 'football', 'Vyttila Youth FC', 'won', '2–1', A, 18);
  await res(aluva.id, 'football', 'Kochi Blue Waves FC', 'lost', '0–2', A, 9);
  await res(spikers.id, 'volleyball', 'Kaloor Smashers', 'won', '3–1', ['MM-310014', 'MM-310015', 'MM-310001'], 12);
  await res(smash.id, 'badminton', 'Shuttle Queens', 'won', '2–0', ['MM-204876', 'MM-310011'], 8);
  await res(thrissur.id, 'football', 'Guruvayur FC', 'lost', '1–3', ['MM-310010'], 4);
  // Tier mix: Jithin is listed under cricket, but volleyball is the sport he played most in the last 90 days (gold);
  // his older cricket matches (100+ days) count for stats but not for the tier.
  const V = ['MM-310014', 'MM-310015', 'MM-310001'];
  await res(spikers.id, 'volleyball', 'Kadavanthra Blockers', 'won', '3–1', V, 25);
  await res(spikers.id, 'volleyball', 'Palarivattom VC', 'won', '3–0', V, 19);
  await res(spikers.id, 'volleyball', 'Tripunithura Smash', 'lost', '2–3', V, 11);
  await res(spikers.id, 'volleyball', 'Vyttila Volley', 'won', '3–2', V, 4);
  await res(strikers.id, 'cricket', 'Marine Drive XI', 'won', '150/6 – 132 all out', S, 100);
  await res(strikers.id, 'cricket', 'Aluva Panthers', 'won', '141/3 – 140/8', S, 110);
  const PB = ['MM-905113', 'MM-310020', 'MM-204876'];
  await res(picklers.id, 'pickleball', 'Panampilly Dinks', 'won', '11–7, 11–9', PB, 15);
  await res(picklers.id, 'pickleball', 'Kakkanad Kitchen Club', 'won', '11–5, 9–11, 11–8', PB, 8);
  await res(picklers.id, 'pickleball', 'Vyttila Volley Paddles', 'lost', '8–11, 10–12', PB.slice(0, 2), 3);
  // Rahul's badminton: an individual match (no squad): cricket gold, badminton silver, football grey.
  await server.recordMatchResult({ externalId: `seed-${++n}`, sport: 'badminton', squadId: null, opponent: 'Sanjay K.', outcome: 'won', score: '21–17, 21–19', lineup: ['MM-310003'], playedAt: day(16), status: 'verified' });

  // Spread "last active" so the recently-active tie-break is visible.
  for (const p of PLAYERS) s.users.get(p.id)!.lastActiveAt = Date.now() - p.activeDaysAgo * 86_400_000 - PLAYERS.indexOf(p) * 60_000;
}
