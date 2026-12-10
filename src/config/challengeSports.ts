/**
 * Team challenge sports — phase one. Add a sport here (plus its ranking data) to
 * switch it on: the Top teams filter, ranking and challenge flow all read this list.
 * `unit` is what a "team" is in that sport (used in copy).
 */
export const TEAM_CHALLENGE_SPORTS = [
  { id: 'cricket', unit: 'team' },
  { id: 'football', unit: 'team' },
  { id: 'volleyball', unit: 'team' },
  { id: 'badminton', unit: 'doubles pair or club' },
  { id: 'pickleball', unit: 'doubles pair or club' },
  { id: 'cycling', unit: 'cycling club' },
] as const;

export type TeamChallengeSport = (typeof TEAM_CHALLENGE_SPORTS)[number]['id'];
export const TEAM_CHALLENGE_SPORT_IDS: readonly string[] = TEAM_CHALLENGE_SPORTS.map((s) => s.id);
export const isTeamChallengeSport = (id?: string): id is TeamChallengeSport => !!id && TEAM_CHALLENGE_SPORT_IDS.includes(id);
export const teamUnit = (id: string) => TEAM_CHALLENGE_SPORTS.find((s) => s.id === id)?.unit ?? 'team';

/** The player's interest sport (first one that's in phase one), else the first phase-one sport. */
export const interestSport = (sports: (string | undefined)[]): TeamChallengeSport | undefined => sports.find(isTeamChallengeSport);

/** Filter order: the interest sport first, then the rest in config order. */
export const sportFilterOrder = (interest?: string) =>
  isTeamChallengeSport(interest) ? [interest, ...TEAM_CHALLENGE_SPORT_IDS.filter((s) => s !== interest)] : [...TEAM_CHALLENGE_SPORT_IDS];
