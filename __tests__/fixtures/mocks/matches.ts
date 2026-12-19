import type { Match } from '@/data/types';
import { daysFromNow, minutesAgo } from './time';
import { activeOnly } from '@/data/types';
import { sampleVideo } from './highlights';
import { teamById } from './teams';

/** 4 live matches. */
const live: Match[] = [
  {
    id: 'm-live-t20-qf',
    tournamentId: 'tr-kochi-t20-premier',
    sport: 'cricket',
    status: 'live',
    homeTeamId: 't-kak-strikers',
    awayTeamId: 't-edp-eagles',
    score: {
      kind: 'cricket',
      home: { runs: 168, wickets: 6, overs: '20.0' },
      away: { runs: 142, wickets: 4, overs: '17.3' },
      target: 169,
      maxOvers: 20,
    },
    live: { activeSide: 'away', keyStatus: 'Need 27 runs from 15 balls', secondaryStatus: 'RRR 10.8', statPercentHome: 58, thisOver: ['1', '4', 'W', '0', '6', '1'] },
    statusText: '17.3 ov · needs 27 off 15',
    groundId: 'g-vyttila-cricket',
    startTime: daysFromNow(0, 15, 30),
    stage: 'Quarter-final 2',
    lastUpdated: minutesAgo(0.3),
    events: [
      { id: 'e1', minute: '17.3', type: 'boundary', side: 'away', text: 'FOUR! Sanju V. drives through extra cover.' },
      { id: 'e2', minute: '16.5', type: 'wicket', side: 'home', text: 'WICKET! Rahul P. c Akhil b Jithin, 38 (29).' },
      { id: 'e3', minute: '15.0', type: 'milestone', side: 'away', text: 'Eagles 120/3 after 15 overs.' },
      { id: 'e4', minute: '12.2', type: 'boundary', side: 'away', text: 'SIX! Rahul P. over deep mid-wicket.' },
      { id: 'e5', minute: '20.0', type: 'info', side: 'home', text: 'Strikers finish on 168/6. Arun T. 71 (44).' },
    ],
    lineups: {
      home: [
        { name: 'Arun T.', role: 'C · Bat', playerId: 'MM-482913' }, { name: 'Jithin S.', role: 'Bowl', playerId: 'MM-482914' }, { name: 'Akhil R.', role: 'WK', playerId: 'MM-482915' },
        { name: 'Nikhil G.', role: 'Bat' }, { name: 'Vishnu P.', role: 'All-rounder' }, { name: 'Sreejith K.', role: 'Bowl' },
      ],
      away: [
        { name: 'Sanju V.', role: 'C · Bat', playerId: 'MM-660392' }, { name: 'Rahul P.', role: 'Bat' }, { name: 'Abhinav M.', role: 'WK' },
        { name: 'Basil J.', role: 'Bowl' }, { name: 'Ajmal H.', role: 'All-rounder' }, { name: 'Gokul D.', role: 'Bowl' },
      ],
    },
  },
  {
    id: 'm-live-u17-league',
    tournamentId: 'tr-u17-football-league',
    sport: 'football',
    status: 'live',
    homeTeamId: 't-u17-vyttila',
    awayTeamId: 't-u17-aluva',
    score: { kind: 'goals', home: 2, away: 1 },
    statusText: "67' · 2nd half",
    live: { activeSide: 'home', clock: "67'", keyStatus: '2nd half', statPercentHome: 54 },
    groundId: 'g-kaloor-stadium',
    startTime: daysFromNow(0, 16, 0),
    stage: 'Matchday 6',
    lastUpdated: minutesAgo(0.5),
    events: [
      { id: 'f1', minute: "64'", type: 'goal', side: 'home', player: 'Aaron J.', text: 'GOAL! Aaron J. curls it into the top corner.' },
      { id: 'f2', minute: "51'", type: 'card', side: 'away', player: 'Nihal S.', text: 'Yellow card: Nihal S.' },
      { id: 'f3', minute: "38'", type: 'goal', side: 'away', player: 'Fahad K.', text: 'GOAL! Fahad K. taps in from close range.' },
      { id: 'f4', minute: "12'", type: 'goal', side: 'home', player: 'Kevin T.', text: 'GOAL! Kevin T. header from a corner.' },
    ],
    lineups: {
      home: [{ name: 'Aaron J.', number: 10, playerId: 'MM-559184' }, { name: 'Kevin T.', number: 5, playerId: 'MM-559185' }, { name: 'Sidharth R.', number: 1 }, { name: 'Adithya M.', number: 7 }],
      away: [{ name: 'Fahad K.', number: 9, playerId: 'MM-318745' }, { name: 'Nihal S.', number: 4 }, { name: 'Joel P.', number: 1, playerId: 'MM-318746' }, { name: 'Ameen A.', number: 11 }],
    },
  },
  {
    id: 'm-live-u17-badminton-sf',
    tournamentId: 'tr-u17-badminton',
    sport: 'badminton',
    status: 'live',
    homeTeamId: 'p-arjun-m',
    awayTeamId: 'p-rohan-k',
    score: { kind: 'sets', home: [21, 14], away: [18, 11] },
    statusText: 'Game 2 · Arjun M. leads 14–11',
    live: { activeSide: 'home', keyStatus: 'Game 2', secondaryStatus: 'Arjun M. leads' },
    groundId: 'g-palarivattom-hoops',
    startTime: daysFromNow(0, 17, 0),
    stage: 'Semi-final',
    lastUpdated: minutesAgo(0.2),
    events: [
      { id: 'b1', minute: 'G2', type: 'point', side: 'home', text: 'Arjun M. wins a 24-shot rally.' },
      { id: 'b2', minute: 'G1', type: 'info', side: 'home', text: 'Arjun M. takes Game 1, 21–18.' },
    ],
    lineups: { home: [{ name: 'Arjun M.', playerId: 'MM-110457' }], away: [{ name: 'Rohan K.' }] },
  },
  {
    id: 'm-live-pickle-pool',
    tournamentId: 'tr-panampilly-pickleball',
    sport: 'pickleball',
    status: 'live',
    homeTeamId: 'd-thomas-nair',
    awayTeamId: 'd-varghese-pillai',
    score: { kind: 'sets', home: [11, 6], away: [8, 7] },
    statusText: 'Game 2 · Varghese / Pillai lead 7–6',
    live: { activeSide: 'away', keyStatus: 'Game 2', secondaryStatus: 'V/P lead 7–6' },
    groundId: 'g-panampilly-pickle',
    startTime: daysFromNow(0, 17, 30),
    stage: 'Pool A',
    lastUpdated: minutesAgo(1),
    events: [{ id: 'p1', minute: 'G1', type: 'info', side: 'home', text: 'Thomas / Nair take Game 1, 11–8.' }],
    lineups: { home: [{ name: 'Rejo Thomas', playerId: 'MM-905113' }, { name: 'Vivek Nair' }], away: [{ name: 'Siby Varghese', playerId: 'MM-336018' }, { name: 'Anand Pillai' }] },
  },
];

/** 10 completed results. */
const results: Match[] = [
  r('m-res-1', 'cricket', 'tr-kochi-t20-premier', 't-klr-knights', 't-vyt-warriors', { kind: 'cricket', home: { runs: 187, wickets: 5, overs: '20.0' }, away: { runs: 179, wickets: 8, overs: '20.0' } }, 'Kaloor Knights won by 8 runs', 'g-vyttila-cricket', -1, 'Quarter-final 1'),
  r('m-res-2', 'cricket', 'tr-kochi-t20-premier', 't-fkc-mariners', 't-trp-tuskers', { kind: 'cricket', home: { runs: 132, wickets: 9, overs: '20.0' }, away: { runs: 133, wickets: 3, overs: '16.4' } }, 'Thrippunithura Tuskers won by 7 wickets', 'g-vyttila-cricket', -2, 'Group B'),
  r('m-res-3', 'cricket', 'tr-veterans-cricket', 't-alv-royals', 't-plv-panthers', { kind: 'cricket', home: { runs: 121, wickets: 4, overs: '12.0' }, away: { runs: 98, wickets: 9, overs: '12.0' } }, 'Aluva Royals won by 23 runs', 'g-thrippunithura-hill', -18, 'Final'),
  r('m-res-4', 'football', 'tr-u17-football-league', 't-u17-aluva', 't-u17-vyttila', { kind: 'goals', home: 0, away: 0 }, 'Draw · 0–0', 'g-kaloor-stadium', -3, 'Matchday 5'),
  r('m-res-5', 'football', undefined, 't-blue-waves', 't-marine-utd', { kind: 'goals', home: 3, away: 2 }, 'Kochi Blue Waves FC won 3–2', 'g-kakkanad-turf', -1, 'Friendly'),
  r('m-res-6', 'football', undefined, 't-harbour-fc', 't-panampilly-fc', { kind: 'goals', home: 1, away: 4 }, 'Panampilly Pirates FC won 4–1', 'g-fortkochi-parade', -4, 'Friendly'),
  r('m-res-7', 'badminton', 'tr-u17-badminton', 'p-diya-s', 'p-meera-j', { kind: 'sets', home: [21, 19, 21], away: [17, 21, 15] }, 'Diya S. won 2–1', 'g-palarivattom-hoops', 0, 'Quarter-final'),
  r('m-res-8', 'badminton', undefined, 'p-anjali-menon', 'p-fathima-r', { kind: 'sets', home: [21, 21], away: [12, 16] }, 'Anjali Menon won 2–0', 'g-edappally-smash', -6, 'Club ladder'),
  r('m-res-9', 'pickleball', 'tr-panampilly-pickleball', 'd-kurian-das', 'd-joseph-iyer', { kind: 'sets', home: [11, 9, 11], away: [7, 11, 5] }, 'Kurian / Das won 2–1', 'g-panampilly-pickle', 0, 'Pool B'),
  r('m-res-10', 'cricket', 'tr-kochi-t20-premier', 't-kak-strikers', 't-alv-royals', { kind: 'cricket', home: { runs: 204, wickets: 3, overs: '20.0' }, away: { runs: 151, wickets: 10, overs: '18.2' } }, 'Kakkanad Strikers won by 53 runs', 'g-vyttila-cricket', -3, 'Group A'),
];

/** Group games of the Kochi T20 Premier Cup not listed above: [day, hour, group, batting first, score, chasing, score]. */
const T20_GROUPS: [number, number, string, string, [number, number], string, [number, number, string]][] = [
  [-8, 9, 'A', 't-kak-strikers', [176, 5], 't-mar-blasters', [128, 9, '20.0']],
  [-8, 14, 'A', 't-info-titans', [141, 8], 't-alv-royals', [144, 4, '18.1']],
  [-6, 9, 'A', 't-info-titans', [133, 9], 't-kak-strikers', [136, 2, '15.5']],
  [-6, 14, 'A', 't-alv-royals', [169, 6], 't-mar-blasters', [140, 8, '20.0']],
  [-4, 9, 'A', 't-info-titans', [152, 7], 't-mar-blasters', [139, 9, '20.0']],
  [-8, 18, 'B', 't-trp-tuskers', [171, 6], 't-cht-xi', [134, 8, '20.0']],
  [-7, 9, 'B', 't-vyp-kings', [138, 8], 't-fkc-mariners', [139, 5, '18.4']],
  [-6, 18, 'B', 't-vyp-kings', [129, 9], 't-trp-tuskers', [132, 4, '17.2']],
  [-5, 9, 'B', 't-fkc-mariners', [162, 5], 't-cht-xi', [138, 9, '20.0']],
  [-4, 14, 'B', 't-cht-xi', [126, 8], 't-vyp-kings', [127, 6, '19.1']],
  [-7, 14, 'C', 't-klr-knights', [181, 4], 't-kmb-riders', [139, 9, '20.0']],
  [-7, 18, 'C', 't-klm-chargers', [147, 7], 't-edp-eagles', [148, 5, '18.5']],
  [-5, 14, 'C', 't-klm-chargers', [131, 9], 't-klr-knights', [134, 3, '16.2']],
  [-5, 18, 'C', 't-edp-eagles', [166, 6], 't-kmb-riders', [141, 8, '20.0']],
  [-4, 18, 'C', 't-edp-eagles', [149, 8], 't-klr-knights', [150, 6, '19.3']],
  [-3, 9, 'C', 't-klm-chargers', [158, 6], 't-kmb-riders', [144, 9, '20.0']],
  [-7, 20, 'D', 't-plv-panthers', [164, 5], 't-mrd-lions', [131, 8, '20.0']],
  [-6, 20, 'D', 't-chr-stars', [136, 9], 't-vyt-warriors', [139, 4, '17.5']],
  [-5, 20, 'D', 't-plv-panthers', [172, 6], 't-chr-stars', [145, 8, '20.0']],
  [-4, 20, 'D', 't-mrd-lions', [142, 8], 't-vyt-warriors', [143, 6, '19.2']],
  [-3, 19, 'D', 't-vyt-warriors', [151, 7], 't-plv-panthers', [154, 5, '18.3']],
  [-2, 9, 'D', 't-chr-stars', [148, 6], 't-mrd-lions', [137, 9, '20.0']],
];
const t20Groups = T20_GROUPS.map(([day, hour, group, a, [ar, aw], b, [br, bw, overs]], i) => {
  const name = (id: string) => teamById(id).name;
  const result = ar > br ? `${name(a)} won by ${ar - br} runs` : `${name(b)} won by ${10 - bw} wickets`;
  const score: Match['score'] = { kind: 'cricket', home: { runs: ar, wickets: aw, overs: '20.0' }, away: { runs: br, wickets: bw, overs } };
  return r(`m-t20-g${i + 1}`, 'cricket', 'tr-kochi-t20-premier', a, b, score, result, 'g-vyttila-cricket', day, `Group ${group}`, hour);
});

/** U-17 league results not listed above: [matchday, hour, home, goals, away, goals]. One matchday a week. */
const U17_LEAGUE: [number, number, string, number, string, number][] = [
  [1, 8, 't-u17-vyttila', 2, 't-u17-kaloor', 1],
  [1, 10, 't-u17-aluva', 3, 't-u17-palluruthy', 1],
  [1, 16, 't-u17-edappally', 0, 't-u17-tripunithura', 0],
  [2, 8, 't-u17-vyttila', 1, 't-u17-edappally', 1],
  [2, 10, 't-u17-aluva', 2, 't-u17-tripunithura', 0],
  [2, 16, 't-u17-kaloor', 2, 't-u17-palluruthy', 2],
  [3, 8, 't-u17-vyttila', 3, 't-u17-palluruthy', 0],
  [3, 10, 't-u17-aluva', 1, 't-u17-edappally', 2],
  [3, 16, 't-u17-kaloor', 1, 't-u17-tripunithura', 0],
  [4, 8, 't-u17-vyttila', 2, 't-u17-tripunithura', 1],
  [4, 10, 't-u17-aluva', 1, 't-u17-kaloor', 0],
  [4, 16, 't-u17-edappally', 1, 't-u17-palluruthy', 0],
  [5, 8, 't-u17-kaloor', 1, 't-u17-edappally', 1],
  [5, 10, 't-u17-palluruthy', 1, 't-u17-tripunithura', 2],
];
const u17League = U17_LEAGUE.map(([md, hour, a, ag, b, bg], i) => {
  const result = ag === bg ? `Draw · ${ag}–${bg}` : ag > bg ? `${teamById(a).name} won ${ag}–${bg}` : `${teamById(b).name} won ${bg}–${ag}`;
  return r(`m-u17-l${i + 1}`, 'football', 'tr-u17-football-league', a, b, { kind: 'goals', home: ag, away: bg }, result, 'g-kaloor-stadium', (md - 5) * 7 - 3, `Matchday ${md}`, hour);
});

/** A fixture still to be played. */
const fixture = (
  id: string,
  sport: Match['sport'],
  tournamentId: string,
  home: string,
  away: string,
  groundId: string,
  day: number,
  hour: number,
  stage: string,
  statusText: string,
  placeholder?: Match['placeholder'],
): Match => ({
  id,
  sport,
  tournamentId,
  status: 'scheduled',
  homeTeamId: home,
  awayTeamId: away,
  score: sport === 'cricket' ? { kind: 'cricket' } : { kind: 'goals', home: 0, away: 0 },
  statusText,
  groundId,
  startTime: daysFromNow(day, hour, 0),
  stage,
  events: [],
  lastUpdated: minutesAgo(30),
  placeholder,
});
const T20 = ['cricket', 'tr-kochi-t20-premier'] as const;
const U17 = ['football', 'tr-u17-football-league'] as const;

/** Upcoming fixtures. */
const scheduled: Match[] = [
  fixture('m-sch-1', ...T20, 't-trp-tuskers', 't-alv-royals', 'g-vyttila-cricket', 0, 19, 'Quarter-final 3', 'Starts 7:00 PM'),
  fixture('m-sch-3', ...T20, 't-plv-panthers', 't-fkc-mariners', 'g-vyttila-cricket', 1, 10, 'Quarter-final 4', 'Tomorrow 10:00 AM'),
  fixture('m-sch-4', ...T20, 't-klr-knights', '', 'g-vyttila-cricket', 2, 10, 'Semi-final 1', '10:00 AM', { away: 'Winner of QF 2' }),
  fixture('m-sch-5', ...T20, '', '', 'g-vyttila-cricket', 2, 17, 'Semi-final 2', '5:00 PM', { home: 'Winner of QF 3', away: 'Winner of QF 4' }),
  fixture('m-sch-6', ...T20, '', '', 'g-vyttila-cricket', 4, 17, 'Final', '5:00 PM', { home: 'Winner of SF 1', away: 'Winner of SF 2' }),
  fixture('m-sch-7', ...U17, 't-u17-kaloor', 't-u17-edappally', 'g-kaloor-stadium', 1, 8, 'Matchday 6', 'Tomorrow 8:00 AM'),
  fixture('m-sch-8', ...U17, 't-u17-palluruthy', 't-u17-tripunithura', 'g-kaloor-stadium', 1, 10, 'Matchday 6', 'Tomorrow 10:00 AM'),
  {
    id: 'm-sch-2',
    tournamentId: 'tr-u17-badminton',
    sport: 'badminton',
    status: 'scheduled',
    homeTeamId: 'p-diya-s',
    awayTeamId: 'p-arjun-m',
    score: { kind: 'sets', home: [], away: [] },
    statusText: 'Tomorrow 10:00 AM',
    groundId: 'g-palarivattom-hoops',
    startTime: daysFromNow(1, 10, 0),
    stage: 'Final (if Arjun M. wins)',
    events: [],
    lastUpdated: minutesAgo(30),
  },
];

function r(
  id: string,
  sport: Match['sport'],
  tournamentId: string | undefined,
  homeTeamId: string,
  awayTeamId: string,
  score: Match['score'],
  result: string,
  groundId: string,
  dayOffset: number,
  stage: string,
  hour = 16,
): Match {
  return {
    id,
    sport,
    tournamentId,
    status: 'completed',
    homeTeamId,
    awayTeamId,
    score,
    statusText: 'FT',
    result,
    groundId,
    startTime: daysFromNow(dayOffset, hour, 0),
    stage,
    events: [{ id: `${id}-res`, minute: 'FT', type: 'info', text: result }],
    lastUpdated: daysFromNow(dayOffset, hour + 3, 0),
  };
}

const PLAYER_OF_MATCH: Record<string, string> = {
  'm-res-10': 'MM-482914',
  'm-t20-g1': 'MM-482913',
  'm-t20-g14': 'MM-660392',
  'm-res-4': 'MM-318746',
  'm-res-7': 'MM-773021',
  'm-u17-l2': 'MM-318745',
  'm-u17-l7': 'MM-559184',
};

/** Only the sports the app runs today (CORE_SPORTS). */
export const matches: Match[] = activeOnly([...live, ...results, ...t20Groups, ...u17League, ...scheduled]).map((m) => ({
  ...m,
  playerOfMatchId: PLAYER_OF_MATCH[m.id],
  // Sample live video for every live game. Without a link the app shows the scorecard only.
  liveStreamUrl: m.status === 'live' ? sampleVideo(m.sport) : undefined,
}));
