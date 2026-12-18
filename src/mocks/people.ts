import { activeSports, isActiveSport, type Coach, type PublicPlayer } from '@/data/types';

const ALL_COACHES: Coach[] = [
  { id: 'c1', name: 'Hill Palace Cricket Academy', kind: 'academy', sports: ['cricket'], area: 'Thrippunithura', rating: 4.8, verified: true, experienceYears: 14, ageGroups: ['U-11', 'U-14', 'U-17', 'U-19'] },
  { id: 'c2', name: 'Kochi Football Academy', kind: 'academy', sports: ['football'], area: 'Kaloor', rating: 4.7, verified: true, experienceYears: 9, ageGroups: ['U-11', 'U-14', 'U-17'] },
  { id: 'c3', name: 'Smash Courts Coaching', kind: 'academy', sports: ['badminton'], area: 'Edappally', rating: 4.6, verified: true, experienceYears: 7, ageGroups: ['U-11', 'U-14', 'U-17', 'Open'] },
  { id: 'c4', name: 'Coach Biju Mathew', kind: 'coach', sports: ['football'], area: 'Fort Kochi', rating: 4.9, verified: true, experienceYears: 18, ageGroups: ['U-14', 'U-17'] },
  { id: 'c5', name: 'Coach Lakshmi Varma', kind: 'coach', sports: ['badminton', 'pickleball'], area: 'Panampilly Nagar', rating: 4.8, verified: true, experienceYears: 11, ageGroups: ['U-14', 'Open'] },
  { id: 'c6', name: 'Coach Shaji Abraham', kind: 'coach', sports: ['cricket'], area: 'Kakkanad', rating: 4.5, verified: false, experienceYears: 6, ageGroups: ['U-11', 'U-14'] },
];

/** Public player profiles (already privacy-reduced). */
const ALL_PLAYERS: PublicPlayer[] = [
  { id: 'MM-482913', displayName: 'Arun Thomas', isMinor: false, showPhoto: true, visibility: 'public', area: 'Kakkanad', sports: [{ sport: 'cricket', position: 'Opening batter' }], verified: true, stats: { matches: 64, tournaments: 11, awards: 6 }, teamId: 't-kak-strikers', photo: require('../../assets/images/account-player.webp') as number, performance: { runs: 212, strikeRate: 152 } },
  { id: 'MM-110457', displayName: 'Arjun M.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Edappally', sports: [{ sport: 'badminton', position: 'Singles' }], verified: true, stats: { matches: 38, tournaments: 7, awards: 3 }, teamId: 'p-arjun-m', performance: { wins: 5, winRate: 83 } },
  { id: 'MM-773021', displayName: 'Diya S.', isMinor: true, showPhoto: true, visibility: 'public', area: 'Palarivattom', sports: [{ sport: 'badminton', position: 'Singles' }], verified: true, stats: { matches: 29, tournaments: 5, awards: 2 }, teamId: 'p-diya-s', performance: { wins: 4, winRate: 80 } },
  { id: 'MM-559184', displayName: 'Aaron J.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Vyttila', sports: [{ sport: 'football', position: 'Attacking midfielder' }], verified: true, stats: { matches: 41, tournaments: 6, awards: 4 }, teamId: 't-u17-vyttila', performance: { goals: 5, assists: 3 } },
  { id: 'MM-204876', displayName: 'Anjali Menon', isMinor: false, showPhoto: true, visibility: 'public', area: 'Edappally', sports: [{ sport: 'badminton', position: 'Singles' }, { sport: 'pickleball', position: 'Doubles' }], verified: true, stats: { matches: 87, tournaments: 19, awards: 9 }, teamId: 'p-anjali-menon', performance: { wins: 12, winRate: 86 } },
  { id: 'MM-660392', displayName: 'Sanju Varghese', isMinor: false, showPhoto: true, visibility: 'public', area: 'Edappally', sports: [{ sport: 'cricket', position: 'Captain · Middle order' }], verified: true, stats: { matches: 52, tournaments: 9, awards: 5 }, teamId: 't-edp-eagles', performance: { runs: 187, strikeRate: 141 } },
  { id: 'MM-318745', displayName: 'Fahad K.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Aluva', sports: [{ sport: 'football', position: 'Striker' }], verified: false, stats: { matches: 22, tournaments: 3, awards: 1 }, teamId: 't-u17-aluva', performance: { goals: 5, assists: 1 } },
  { id: 'MM-905113', displayName: 'Rejo Thomas', isMinor: false, showPhoto: true, visibility: 'public', area: 'Panampilly Nagar', sports: [{ sport: 'pickleball', position: 'Doubles · Right side' }], verified: true, stats: { matches: 33, tournaments: 8, awards: 2 }, teamId: 'd-thomas-nair', performance: { wins: 4, winRate: 67 } },
  { id: 'MM-482914', displayName: 'Jithin S.', isMinor: false, showPhoto: false, visibility: 'public', area: 'Kakkanad', sports: [{ sport: 'cricket', position: 'Fast bowler' }], verified: true, stats: { matches: 46, tournaments: 8, awards: 3 }, teamId: 't-kak-strikers', performance: { wickets: 9, runs: 22 } },
  { id: 'MM-482915', displayName: 'Akhil R.', isMinor: false, showPhoto: false, visibility: 'public', area: 'Kakkanad', sports: [{ sport: 'cricket', position: 'Wicket-keeper' }], verified: true, stats: { matches: 39, tournaments: 7, awards: 1 }, teamId: 't-kak-strikers', performance: { runs: 96, strikeRate: 128 } },
  { id: 'MM-318746', displayName: 'Joel P.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Aluva', sports: [{ sport: 'football', position: 'Goalkeeper' }], verified: true, stats: { matches: 24, tournaments: 4, awards: 2 }, teamId: 't-u17-aluva', performance: { saves: 21 } },
  { id: 'MM-559185', displayName: 'Kevin T.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Vyttila', sports: [{ sport: 'football', position: 'Centre-back' }], verified: false, stats: { matches: 19, tournaments: 3, awards: 0 }, teamId: 't-u17-vyttila', performance: { goals: 2, assists: 1 } },
  { id: 'MM-447120', displayName: 'Nihal Shaji', isMinor: false, showPhoto: false, visibility: 'public', area: 'Marine Drive', sports: [{ sport: 'football', position: 'Winger' }], verified: true, stats: { matches: 31, tournaments: 5, awards: 1 }, teamId: 't-marine-utd', performance: { goals: 1, assists: 1 } },
  { id: 'MM-336018', displayName: 'Siby Varghese', isMinor: false, showPhoto: false, visibility: 'public', area: 'Panampilly Nagar', sports: [{ sport: 'pickleball', position: 'Doubles · Left side' }], verified: true, stats: { matches: 27, tournaments: 6, awards: 1 }, teamId: 'd-varghese-pillai', performance: { wins: 3, winRate: 60 } },
  // Private profile: never returned to guests.
  { id: 'MM-000777', displayName: 'Private player', isMinor: false, showPhoto: false, visibility: 'private', area: 'Kaloor', sports: [{ sport: 'football' }], verified: false, stats: { matches: 0, tournaments: 0, awards: 0 } },
];

/** Only the sports the app runs today (CORE_SPORTS). */
export const coaches: Coach[] = ALL_COACHES.map((c) => ({ ...c, sports: activeSports(c.sports) })).filter((c) => c.sports.length > 0);
export const players: PublicPlayer[] = ALL_PLAYERS.map((p) => ({ ...p, sports: p.sports.filter((x) => isActiveSport(x.sport)) })).filter((p) => p.sports.length > 0);
