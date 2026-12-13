/**
 * Team challenge sports: the app's five sports (CORE_SPORTS order). Add a sport here (plus its
 * ranking data, and to CORE_SPORTS) to switch it on: the Top teams filter, ranking and challenge
 * flow all read this list. `unit` is what a "team" is in that sport (used in copy).
 * Cycling (ride time, lower wins) is switched off for now; its sample formats and rankings stay
 * in teamChallenges.ts.
 */
export const TEAM_CHALLENGE_SPORTS = [
  { id: 'football', unit: 'team', score: 'goals', matchMins: 90 },
  { id: 'cricket', unit: 'team', score: 'runs', matchMins: 180 },
  { id: 'badminton', unit: 'doubles pair or club', score: 'sets', matchMins: 60 },
  { id: 'volleyball', unit: 'team', score: 'sets', matchMins: 90 },
  { id: 'pickleball', unit: 'doubles pair or club', score: 'sets', matchMins: 60 },
] as const;
/** "time" = ride time (cycling, lower wins), kept for when cycling is switched back on. */
export type ScoreUnit = (typeof TEAM_CHALLENGE_SPORTS)[number]['score'] | 'time';
const sportCfg = (id: string) => TEAM_CHALLENGE_SPORTS.find((s) => s.id === id);
/** "runs" for cricket, "goals" for football, "sets" for volleyball / badminton / pickleball. */
export const scoreUnit = (id: string): ScoreUnit => sportCfg(id)?.score ?? 'runs';
/** How long a match lasts: after start + this, the result is due. */
export const matchMins = (id: string) => sportCfg(id)?.matchMins ?? 120;
export const lowerWins = (id: string) => !!(sportCfg(id) as { lowerWins?: boolean } | undefined)?.lowerWins;

export type TeamChallengeSport = (typeof TEAM_CHALLENGE_SPORTS)[number]['id'];
export const TEAM_CHALLENGE_SPORT_IDS: readonly string[] = TEAM_CHALLENGE_SPORTS.map((s) => s.id);
export const isTeamChallengeSport = (id?: string): id is TeamChallengeSport => !!id && TEAM_CHALLENGE_SPORT_IDS.includes(id);
export const teamUnit = (id: string) => TEAM_CHALLENGE_SPORTS.find((s) => s.id === id)?.unit ?? 'team';

/** The player's interest sport (first one that's in phase one), else the first phase-one sport. */
export const interestSport = (sports: (string | undefined)[]): TeamChallengeSport | undefined => sports.find(isTeamChallengeSport);

/** Filter order: the interest sport first, then the rest in config order. */
export const sportFilterOrder = (interest?: string) =>
  isTeamChallengeSport(interest) ? [interest, ...TEAM_CHALLENGE_SPORT_IDS.filter((s) => s !== interest)] : [...TEAM_CHALLENGE_SPORT_IDS];
