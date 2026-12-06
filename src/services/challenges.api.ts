import { tournamentApi } from '@/api/client';
import { challengesFromApi, challengeFromApi, type ApiChallenge } from '@/api/mappers/challenges';
import type { Challenge, ExploreTeam, NewChallenge, OpponentState, RankedTeam } from './challenges.model';
import { haversineKm, type LatLng, type MyTeam } from './tournaments.model';

/** Challenges service against the tournament backend. */

const byDate = (a: Challenge, b: Challenge) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

function mapped(c: ApiChallenge): Challenge {
  const out = challengeFromApi(c);
  if (!out) throw new Error(`Challenge ${c.id} is ${c.status}`);
  return out;
}

/** Open challenges plus all of mine, de-duplicated by id. */
export async function listChallenges(): Promise<Challenge[]> {
  const lists = await Promise.all([
    tournamentApi.get<ApiChallenge[]>('/challenges', { query: { status: 'open' } }),
    tournamentApi.get<ApiChallenge[]>('/me/challenges', { query: { status: 'active' } }),
    tournamentApi.get<ApiChallenge[]>('/me/challenges', { query: { status: 'completed' } }),
  ]);
  const seen = new Map<string, Challenge>();
  for (const c of challengesFromApi(lists.flat())) seen.set(c.id, c);
  return [...seen.values()];
}

/** Completed, newest first. */
export async function myHistory(limit?: number): Promise<Challenge[]> {
  const list = limit
    ? await tournamentApi.get<ApiChallenge[]>('/me/challenges/recent', { query: { limit } })
    : await tournamentApi.get<ApiChallenge[]>('/me/challenges', { query: { status: 'completed' } });
  return challengesFromApi(list).sort((a, b) => byDate(b, a));
}

/** Active: pending, upcoming and disputed (shown as upcoming), soonest first. */
export async function myActive(): Promise<Challenge[]> {
  const list = await tournamentApi.get<ApiChallenge[]>('/me/challenges', { query: { status: 'active' } });
  return challengesFromApi(list).sort(byDate);
}

/** Blocking is out of scope for the API: every opponent counts as existing and not blocking. */
export async function opponentStates(): Promise<Record<string, OpponentState>> {
  return {};
}

export async function teamDirectory(centre?: LatLng): Promise<RankedTeam[]> {
  const list = await tournamentApi.get<(ExploreTeam & { distanceKm?: number })[]>('/teams/recommended', {
    query: { lat: centre?.lat, lng: centre?.lng },
  });
  return list.map((t) => ({ ...t, distanceKm: typeof t.distanceKm === 'number' ? t.distanceKm : centre ? haversineKm(centre, t) : undefined }));
}

export async function myTeams(sport?: string): Promise<MyTeam[]> {
  return tournamentApi.get<MyTeam[]>('/me/teams', { query: { sport } });
}

export async function createChallenge(input: NewChallenge): Promise<Challenge> {
  const body = {
    sport: input.sport,
    format: input.format,
    level: input.level,
    date: input.date,
    time: input.time,
    venue: input.venue,
    asTeamId: input.asTeamId,
    opponent: { kind: input.opponent.kind, id: input.opponent.id },
    note: input.note,
    rematchOf: input.rematchOf,
  };
  return mapped(await tournamentApi.post<ApiChallenge>('/challenges', body));
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  return (await listChallenges()).find((c) => c.id === id) ?? null;
}

export async function acceptChallenge(id: string): Promise<Challenge> {
  return mapped(await tournamentApi.post<ApiChallenge>(`/challenges/${encodeURIComponent(id)}/accept`));
}

export async function declineChallenge(id: string): Promise<void> {
  await tournamentApi.post(`/challenges/${encodeURIComponent(id)}/decline`);
}

export async function reportResult(id: string, r: { outcome: 'win' | 'loss' | 'draw'; score?: string }): Promise<Challenge> {
  const body = r.score?.trim() ? { outcome: r.outcome, score: r.score.trim() } : { outcome: r.outcome };
  return mapped(await tournamentApi.post<ApiChallenge>(`/challenges/${encodeURIComponent(id)}/result`, body));
}

export async function getExploreTeam(id: string, centre?: LatLng): Promise<RankedTeam | null> {
  return (await teamDirectory(centre)).find((t) => t.id === id) ?? null;
}
