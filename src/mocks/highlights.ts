import { activeOnly, type Highlight, type Sport, type VideoSource } from '@/data/types';
import { daysFromNow } from './time';

/**
 * Sample highlight videos (design preview). No real footage exists yet: every video plays a short moving picture
 * of the venue marked "SAMPLE VIDEO", and `durationSec` is the real length of that file.
 * Phase 2 replaces this file with GET /highlights.
 */
const SAMPLE: Partial<Record<Sport, { file: VideoSource; seconds: number }>> = {
  cricket: { file: require('../../assets/video/sample/cricket.mp4') as number, seconds: 14 },
  football: { file: require('../../assets/video/sample/football.mp4') as number, seconds: 12 },
  badminton: { file: require('../../assets/video/sample/badminton.mp4') as number, seconds: 10 },
  pickleball: { file: require('../../assets/video/sample/pickleball.mp4') as number, seconds: 9 },
};
export const sampleVideo = (sport: Sport) => SAMPLE[sport]?.file;

type Row = Omit<Highlight, 'publishedAt' | 'durationSec' | 'videoUrl' | 'status' | 'visibility'> & { day: number; status?: Highlight['status']; visibility?: Highlight['visibility'] };
const v = ({ day, ...row }: Row): Highlight => ({
  status: 'published',
  visibility: 'public',
  ...row,
  publishedAt: daysFromNow(day),
  videoUrl: SAMPLE[row.sport]?.file,
  durationSec: SAMPLE[row.sport]?.seconds ?? 0,
});

const T20 = 'tr-kochi-t20-premier';
const U17 = 'tr-u17-football-league';

const ALL: Highlight[] = [
  v({ id: 'h1', title: 'Curler into the top corner', description: 'Aaron J. cuts inside and finds the far corner to put Vyttila ahead.', sport: 'football', category: 'goals', tournamentId: U17, matchId: 'm-live-u17-league', teamIds: ['t-u17-vyttila', 't-u17-aluva'], playerIds: ['MM-559184'], views: 12400, likes: 1830, day: 0, tag: 'goal-of-the-week' }),
  v({ id: 'h2', title: '71 off 44 under lights', description: 'The opening batter sets up 168/6 in the quarter-final.', sport: 'cricket', category: 'batting', tournamentId: T20, matchId: 'm-live-t20-qf', teamIds: ['t-kak-strikers', 't-edp-eagles'], playerIds: ['MM-482913'], views: 9800, likes: 1204, day: 0, tag: 'best-performance' }),
  v({ id: 'h3', title: 'A 24-shot rally', sport: 'badminton', category: 'rallies', tournamentId: 'tr-u17-badminton', matchId: 'm-live-u17-badminton-sf', teamIds: ['p-arjun-m', 'p-rohan-k'], playerIds: ['MM-110457'], views: 6100, likes: 902, day: 0 }),
  v({ id: 'h4', title: 'Erne at the kitchen line', sport: 'pickleball', category: 'rallies', tournamentId: 'tr-panampilly-pickleball', matchId: 'm-live-pickle-pool', teamIds: ['d-thomas-nair', 'd-varghese-pillai'], playerIds: ['MM-905113'], views: 3300, likes: 410, day: 0 }),
  v({ id: 'h8', title: 'Jump smash seals a 2–1 comeback', sport: 'badminton', category: 'winning', tournamentId: 'tr-u17-badminton', matchId: 'm-res-7', teamIds: ['p-diya-s', 'p-meera-j'], playerIds: ['MM-773021'], views: 5400, likes: 860, day: 0, tag: 'best-performance' }),
  v({ id: 'h11', title: 'ATP around the post', sport: 'pickleball', category: 'rallies', tournamentId: 'tr-panampilly-pickleball', matchId: 'm-live-pickle-pool', teamIds: ['d-varghese-pillai', 'd-thomas-nair'], playerIds: ['MM-336018'], views: 2800, likes: 377, day: 0 }),
  v({ id: 'h13', title: 'Near-post header from the corner', sport: 'football', category: 'goals', tournamentId: U17, matchId: 'm-live-u17-league', teamIds: ['t-u17-vyttila', 't-u17-aluva'], playerIds: ['MM-559185'], views: 3900, likes: 468, day: 0 }),
  v({ id: 'h14', title: 'Kaloor Knights v Vyttila Warriors: all the key moments', description: 'An eight-run finish in the first quarter-final.', sport: 'cricket', category: 'match', tournamentId: T20, matchId: 'm-res-1', teamIds: ['t-klr-knights', 't-vyt-warriors'], playerIds: [], views: 18600, likes: 2240, day: -1 }),
  v({ id: 'h10', title: 'Solo run past four defenders', sport: 'football', category: 'goals', matchId: 'm-res-5', teamIds: ['t-marine-utd', 't-blue-waves'], playerIds: ['MM-447120'], views: 7300, likes: 990, day: -1 }),
  v({ id: 'h15', title: 'Road to the quarter-finals', description: 'Eight days, 24 group games, eight teams left.', sport: 'cricket', category: 'tournament', tournamentId: T20, teamIds: [], playerIds: [], views: 8200, likes: 640, day: -2 }),
  v({ id: 'h6', title: 'Yorker that broke the stump', sport: 'cricket', category: 'bowling', tournamentId: T20, matchId: 'm-res-10', teamIds: ['t-kak-strikers', 't-alv-royals'], playerIds: ['MM-482914'], views: 15200, likes: 2410, day: -2 }),
  v({ id: 'h7', title: 'Diving save keeps it 0–0', sport: 'football', category: 'saves', tournamentId: U17, matchId: 'm-res-4', teamIds: ['t-u17-aluva', 't-u17-vyttila'], playerIds: ['MM-318746'], views: 4100, likes: 530, day: -2 }),
  v({ id: 'h16', title: 'The stand at Vyttila after the last ball', sport: 'cricket', category: 'fans', tournamentId: T20, matchId: 'm-res-1', teamIds: ['t-klr-knights', 't-vyt-warriors'], playerIds: [], views: 2600, likes: 355, day: -1 }),
  v({ id: 'h9', title: 'Six over the banyan tree', sport: 'cricket', category: 'batting', tournamentId: T20, matchId: 'm-t20-g14', teamIds: ['t-edp-eagles', 't-kmb-riders'], playerIds: ['MM-660392'], views: 11000, likes: 1520, day: -4 }),
  v({ id: 'h12', title: 'Direct-hit run-out from the deep', sport: 'cricket', category: 'winning', tournamentId: T20, matchId: 'm-t20-g1', teamIds: ['t-kak-strikers', 't-mar-blasters'], playerIds: ['MM-482915'], views: 6900, likes: 744, day: -7 }),
  v({ id: 'h17', title: 'Aluva Royals lift the veterans trophy', sport: 'cricket', category: 'winning', tournamentId: 'tr-veterans-cricket', matchId: 'm-res-3', teamIds: ['t-alv-royals', 't-plv-panthers'], playerIds: [], views: 5800, likes: 690, day: -17 }),
  v({ id: 'h5', title: 'Hat-trick on the opening day', sport: 'football', category: 'goals', tournamentId: U17, matchId: 'm-u17-l2', teamIds: ['t-u17-aluva', 't-u17-palluruthy'], playerIds: ['MM-318745'], views: 8700, likes: 1190, day: -30 }),
  // Never returned to the app's visitors: one waiting for approval, one private, one taken down.
  v({ id: 'h-pending', title: 'Training drill (awaiting review)', sport: 'football', category: 'goals', teamIds: ['t-u17-vyttila'], playerIds: ['MM-559185'], views: 0, likes: 0, day: 0, status: 'pending' }),
  v({ id: 'h-private', title: 'Private physio session', sport: 'cricket', category: 'batting', teamIds: ['t-kak-strikers'], playerIds: ['MM-482913'], views: 0, likes: 0, day: -1, visibility: 'private' }),
  v({ id: 'h-unpublished', title: 'Old edit', sport: 'cricket', category: 'match', tournamentId: T20, matchId: 'm-res-1', teamIds: ['t-klr-knights', 't-vyt-warriors'], playerIds: [], views: 40, likes: 1, day: -1, status: 'unpublished' }),
];

/** Only the sports the app runs today (CORE_SPORTS). */
export const highlights: Highlight[] = activeOnly(ALL);
