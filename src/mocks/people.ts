import { activeOnly, activeSports, isActiveSport, type Coach, type Highlight, type PublicPlayer } from '@/data/types';
import { daysFromNow } from './time';

/**
 * 14 clips: 12 approved public ones, plus 2 that must NEVER reach guests
 * (one pending moderation, one private). The data service filters them out.
 */
const ALL_HIGHLIGHTS: Highlight[] = [
  { id: 'h1', title: 'Bicycle kick from the edge of the box', sport: 'football', athleteName: 'Aaron J.', teamName: 'Vyttila Youth FC', matchId: 'm-live-u17-league', durationSec: 18, views: 12400, likes: 1830, postedAt: daysFromNow(-1), tag: 'goal-of-the-week', approved: true, visibility: 'public' },
  { id: 'h2', title: '71 off 44 under lights', sport: 'cricket', athleteName: 'Arun Thomas', teamName: 'Kakkanad Strikers', matchId: 'm-live-t20-qf', durationSec: 42, views: 9800, likes: 1204, postedAt: daysFromNow(0), tag: 'best-performance', approved: true, visibility: 'public' },
  { id: 'h3', title: '24-shot rally, match point saved', sport: 'badminton', athleteName: 'Arjun M.', durationSec: 27, views: 6100, likes: 902, postedAt: daysFromNow(0), approved: true, visibility: 'public' },
  { id: 'h4', title: 'Erne at the kitchen line', sport: 'pickleball', athleteName: 'Rejo Thomas', teamName: 'Thomas / Nair', durationSec: 12, views: 3300, likes: 410, postedAt: daysFromNow(0), approved: true, visibility: 'public' },
  { id: 'h5', title: 'Hat-trick in 9 minutes', sport: 'football', athleteName: 'Fahad K.', teamName: 'Aluva Juniors', durationSec: 35, views: 8700, likes: 1190, postedAt: daysFromNow(-3), approved: true, visibility: 'public' },
  { id: 'h6', title: 'Yorker that broke the stump', sport: 'cricket', athleteName: 'Jithin S.', teamName: 'Kakkanad Strikers', durationSec: 9, views: 15200, likes: 2410, postedAt: daysFromNow(-2), approved: true, visibility: 'public' },
  { id: 'h7', title: 'Diving save at full stretch', sport: 'football', athleteName: 'Joel P.', teamName: 'Aluva Juniors', durationSec: 11, views: 4100, likes: 530, postedAt: daysFromNow(-4), approved: true, visibility: 'public' },
  { id: 'h8', title: 'Jump smash winner, 2–1 comeback', sport: 'badminton', athleteName: 'Diya S.', durationSec: 21, views: 5400, likes: 860, postedAt: daysFromNow(0), tag: 'best-performance', approved: true, visibility: 'public' },
  { id: 'h9', title: 'Six over the banyan tree', sport: 'cricket', athleteName: 'Sanju V.', teamName: 'Edappally Eagles', durationSec: 14, views: 11000, likes: 1520, postedAt: daysFromNow(-1), approved: true, visibility: 'public' },
  { id: 'h10', title: 'Solo run past four defenders', sport: 'football', athleteName: 'Nihal Shaji', teamName: 'Marine Drive United', durationSec: 24, views: 7300, likes: 990, postedAt: daysFromNow(-5), approved: true, visibility: 'public' },
  { id: 'h11', title: 'ATP around the post', sport: 'pickleball', athleteName: 'Siby Varghese', teamName: 'Varghese / Pillai', durationSec: 10, views: 2800, likes: 377, postedAt: daysFromNow(-2), approved: true, visibility: 'public' },
  { id: 'h12', title: 'Run-out from the deep, direct hit', sport: 'cricket', athleteName: 'Akhil R.', teamName: 'Kakkanad Strikers', durationSec: 16, views: 6900, likes: 744, postedAt: daysFromNow(-6), approved: true, visibility: 'public' },
  // Never shown to anyone but the owner/moderators:
  { id: 'h-pending', title: 'Training drill (awaiting review)', sport: 'football', athleteName: 'Kevin T.', durationSec: 30, views: 0, likes: 0, postedAt: daysFromNow(0), approved: false, visibility: 'public' },
  { id: 'h-private', title: 'Private physio session', sport: 'cricket', athleteName: 'Arun Thomas', durationSec: 60, views: 0, likes: 0, postedAt: daysFromNow(-1), approved: true, visibility: 'private' },
];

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
  { id: 'MM-482913', displayName: 'Arun Thomas', isMinor: false, showPhoto: true, visibility: 'public', area: 'Kakkanad', sports: [{ sport: 'cricket', position: 'Opening batter' }], verified: true, stats: { matches: 64, tournaments: 11, awards: 6 } },
  { id: 'MM-110457', displayName: 'Arjun M.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Edappally', sports: [{ sport: 'badminton', position: 'Singles' }], verified: true, stats: { matches: 38, tournaments: 7, awards: 3 } },
  { id: 'MM-773021', displayName: 'Diya S.', isMinor: true, showPhoto: true, visibility: 'public', area: 'Palarivattom', sports: [{ sport: 'badminton', position: 'Singles' }], verified: true, stats: { matches: 29, tournaments: 5, awards: 2 } },
  { id: 'MM-559184', displayName: 'Aaron J.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Vyttila', sports: [{ sport: 'football', position: 'Attacking midfielder' }], verified: true, stats: { matches: 41, tournaments: 6, awards: 4 } },
  { id: 'MM-204876', displayName: 'Anjali Menon', isMinor: false, showPhoto: true, visibility: 'public', area: 'Edappally', sports: [{ sport: 'badminton', position: 'Singles' }, { sport: 'pickleball', position: 'Doubles' }], verified: true, stats: { matches: 87, tournaments: 19, awards: 9 } },
  { id: 'MM-660392', displayName: 'Sanju Varghese', isMinor: false, showPhoto: true, visibility: 'public', area: 'Edappally', sports: [{ sport: 'cricket', position: 'Captain · Middle order' }], verified: true, stats: { matches: 52, tournaments: 9, awards: 5 } },
  { id: 'MM-318745', displayName: 'Fahad K.', isMinor: true, showPhoto: false, visibility: 'public', area: 'Aluva', sports: [{ sport: 'football', position: 'Striker' }], verified: false, stats: { matches: 22, tournaments: 3, awards: 1 } },
  { id: 'MM-905113', displayName: 'Rejo Thomas', isMinor: false, showPhoto: true, visibility: 'public', area: 'Panampilly Nagar', sports: [{ sport: 'pickleball', position: 'Doubles · Right side' }], verified: true, stats: { matches: 33, tournaments: 8, awards: 2 } },
  // Private profile: never returned to guests.
  { id: 'MM-000777', displayName: 'Private player', isMinor: false, showPhoto: false, visibility: 'private', area: 'Kaloor', sports: [{ sport: 'football' }], verified: false, stats: { matches: 0, tournaments: 0, awards: 0 } },
];

/** Only the sports the app runs today (CORE_SPORTS). */
export const highlights: Highlight[] = activeOnly(ALL_HIGHLIGHTS);
export const coaches: Coach[] = ALL_COACHES.map((c) => ({ ...c, sports: activeSports(c.sports) })).filter((c) => c.sports.length > 0);
export const players: PublicPlayer[] = ALL_PLAYERS.map((p) => ({ ...p, sports: p.sports.filter((x) => isActiveSport(x.sport)) })).filter((p) => p.sports.length > 0);
