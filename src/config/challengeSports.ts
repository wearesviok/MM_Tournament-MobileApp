/**
 * Team challenge sports — phase one. Add a sport here (plus its ranking data) to
 * switch it on: the Top teams filter, ranking and challenge flow all read this list.
 * `unit` is what a "team" is in that sport (used in copy).
 */
export const TEAM_CHALLENGE_SPORTS = [
  { id: 'cricket', unit: 'team', score: 'runs', matchMins: 180 },
  { id: 'football', unit: 'team', score: 'goals', matchMins: 90 },
  { id: 'volleyball', unit: 'team', score: 'sets', matchMins: 90 },
  { id: 'badminton', unit: 'doubles pair or club', score: 'sets', matchMins: 60 },
  { id: 'pickleball', unit: 'doubles pair or club', score: 'sets', matchMins: 60 },
  // Cycling: the score is the club's ride time in minutes, lower wins.
  { id: 'cycling', unit: 'cycling club', score: 'time', matchMins: 120, lowerWins: true },
] as const;
export type ScoreUnit = (typeof TEAM_CHALLENGE_SPORTS)[number]['score'];
const sportCfg = (id: string) => TEAM_CHALLENGE_SPORTS.find((s) => s.id === id);
/** "runs" for cricket, "goals" for football, "sets" for volleyball / badminton / pickleball, "time" for cycling. */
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
