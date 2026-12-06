import type { SkillLevel } from '@/components/ui/SkillLevel';

/** Challenges (friendlies between teams / players): types shared by the mock, the API service and the screens. */

export type ChallengeStatus = 'open' | 'upcoming' | 'pending' | 'completed';
export type Side = { id: string; name: string; initials: string; color: string; kind: 'team' | 'player' };
export type Challenge = {
  id: string;
  title: string;
  sport: string;
  format: string;
  level: SkillLevel;
  status: ChallengeStatus;
  date: string; // yyyy-mm-dd
  time: string; // "17:30"
  venue: { name: string; area: string; lat: number; lng: number };
  /** Who issued it. */
  challenger: Side;
  /** Who it's against (open challenges have none yet). */
  opponent?: Side;
  /** True when the signed-in player's team is one of the two sides. */
  mine: boolean;
  /** Completed only, from the player's side. */
  result?: { outcome: 'win' | 'loss' | 'draw'; score?: string };
  /** Set on a challenge created as a rematch. */
  rematchOf?: string;
  /** API mode: which side the signed-in player is on (beats the MY_SIDE_IDS guess). */
  mySide?: 'challenger' | 'opponent';
  /** True when I am the invited side of a `pending` challenge. */
  canRespond?: boolean;
  /** True when it is `upcoming`, the date is today or past, and my side hasn't reported. */
  canReport?: boolean;
  /** Result reporting: my side reported and waits for the other, or the two reports disagree. */
  resultState?: 'awaiting-opponent' | 'disputed';
};

export type ExploreTeam = {
  id: string;
  name: string;
  initials: string;
  color: string;
  sport: string;
  level: SkillLevel;
  members: number;
  area: string;
  lat: number;
  lng: number;
  /** Phase 2: logo URL; mocks draw an initials badge. */
  logo?: string;
};
export type RankedTeam = ExploreTeam & { distanceKm?: number };

/** Opponent state used for rematch eligibility (exists / has blocked me). */
export type OpponentState = { exists: boolean; blockedMe: boolean };

export type NewChallenge = {
  sport: string;
  format: string;
  level: SkillLevel;
  date: string;
  time: string;
  venue: Challenge['venue'];
  asTeamId?: string;
  opponent: Side;
  note?: string;
  rematchOf?: string;
};

/** Venue suggestions for a new challenge (a static list in both modes). */
export const VENUE_MAP = {
  maidaan: { name: 'Maidaan Turf', area: 'Kakkanad', lat: 10.0125, lng: 76.3512 },
  infopark: { name: 'InfoPark Arena Turf', area: 'Kakkanad', lat: 10.0105, lng: 76.364 },
  shuttle: { name: 'Shuttle Hub', area: 'Kakkanad', lat: 10.023, lng: 76.33 },
  kaloor: { name: 'Kaloor Community Ground', area: 'Kaloor', lat: 9.997, lng: 76.299 },
  vyttila: { name: 'Vyttila Hub Ground', area: 'Vyttila', lat: 9.968, lng: 76.318 },
  edappally: { name: 'Edappally Smash Courts', area: 'Edappally', lat: 10.0273, lng: 76.3087 },
  palari: { name: 'Palarivattom Sports Complex', area: 'Palarivattom', lat: 10.001, lng: 76.306 },
  kabaddi: { name: 'Municipal Court', area: 'Kakkanad', lat: 10.019, lng: 76.346 },
};
export const VENUES = Object.values(VENUE_MAP);
