/**
 * Match formats each sport supports. Player and Open challenges only offer (and the services only
 * accept) what is listed here. Add a format here to switch it on everywhere.
 */
export type PlayerFormat = { id: string; label: string; rules: string; /** Each side adds one partner after the challenge is accepted. */ partner?: boolean };
export const PLAYER_FORMATS: Record<string, PlayerFormat[]> = {
  badminton: [
    { id: 'singles', label: 'Singles', rules: 'Best of 3 games to 21' },
    { id: 'doubles', label: 'Doubles', rules: 'Best of 3 games to 21', partner: true },
  ],
  pickleball: [
    { id: 'singles', label: 'Singles', rules: 'Best of 3 games to 11' },
    { id: 'doubles', label: 'Doubles', rules: 'Best of 3 games to 11', partner: true },
  ],
  football: [
    { id: '1v1', label: '1v1', rules: 'Two halves of 5 minutes, small goals' },
    { id: 'penalty', label: 'Penalty shootout', rules: '5 penalties each, then sudden death' },
  ],
  cricket: [
    { id: 'batting', label: 'Batting challenge', rules: '12 balls each, most runs wins' },
    { id: 'bowling', label: 'Bowling challenge', rules: '12 balls each, fewest runs given away wins' },
  ],
  volleyball: [{ id: 'beach-2v2', label: '2v2', rules: 'Best of 3 sets to 21', partner: true }],
};

/** `players`: how many a full game needs. `teams`: whole teams can enter too. */
export type OpenFormat = { id: string; label: string; players: number; teams: boolean };
export const OPEN_FORMATS: Record<string, OpenFormat[]> = {
  football: [
    { id: '5s', label: '5-a-side', players: 10, teams: true },
    { id: '7s', label: '7-a-side', players: 14, teams: true },
    { id: '11s', label: '11-a-side', players: 22, teams: true },
  ],
  cricket: [
    { id: 'box', label: 'Box cricket', players: 12, teams: true },
    { id: 't10', label: 'T10', players: 22, teams: true },
    { id: 't20', label: 'T20', players: 22, teams: true },
  ],
  badminton: [
    { id: 'singles', label: 'Singles', players: 8, teams: false },
    { id: 'doubles', label: 'Doubles', players: 16, teams: true },
  ],
  volleyball: [
    { id: '6s', label: '6-a-side', players: 12, teams: true },
    { id: 'beach', label: 'Beach 2v2', players: 8, teams: true },
  ],
  pickleball: [
    { id: 'singles', label: 'Singles', players: 8, teams: false },
    { id: 'doubles', label: 'Doubles', players: 16, teams: true },
  ],
};

export const playerFormatsOf = (sport: string) => PLAYER_FORMATS[sport] ?? [];
export const playerFormat = (sport: string, id: string) => playerFormatsOf(sport).find((f) => f.id === id);
export const openFormatsOf = (sport: string) => OPEN_FORMATS[sport] ?? [];
export const openFormat = (sport: string, id: string) => openFormatsOf(sport).find((f) => f.id === id);
export const PLAYER_CHALLENGE_SPORTS = Object.keys(PLAYER_FORMATS);
export const OPEN_CHALLENGE_SPORTS = Object.keys(OPEN_FORMATS);
