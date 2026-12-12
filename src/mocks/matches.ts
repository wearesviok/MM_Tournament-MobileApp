import type { Match } from '@/data/types';
import { daysFromNow, minutesAgo } from './time';
import { activeOnly } from '@/data/types';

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
        { name: 'Arun T.', role: 'C · Bat' }, { name: 'Jithin S.', role: 'Bowl' }, { name: 'Akhil R.', role: 'WK' },
        { name: 'Nikhil G.', role: 'Bat' }, { name: 'Vishnu P.', role: 'All-rounder' }, { name: 'Sreejith K.', role: 'Bowl' },
      ],
      away: [
        { name: 'Sanju V.', role: 'C · Bat' }, { name: 'Rahul P.', role: 'Bat' }, { name: 'Abhinav M.', role: 'WK' },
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
      home: [{ name: 'Aaron J.', number: 10 }, { name: 'Kevin T.', number: 5 }, { name: 'Sidharth R.', number: 1 }, { name: 'Adithya M.', number: 7 }],
      away: [{ name: 'Fahad K.', number: 9 }, { name: 'Nihal S.', number: 4 }, { name: 'Joel P.', number: 1 }, { name: 'Ameen A.', number: 11 }],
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
    lineups: { home: [{ name: 'Arjun M.' }], away: [{ name: 'Rohan K.' }] },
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
    lineups: { home: [{ name: 'Rejo Thomas' }, { name: 'Vivek Nair' }], away: [{ name: 'Siby Varghese' }, { name: 'Anand Pillai' }] },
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

/** Upcoming fixtures (today/tomorrow). */
const scheduled: Match[] = [
  {
    id: 'm-sch-1',
    tournamentId: 'tr-kochi-t20-premier',
    sport: 'cricket',
    status: 'scheduled',
    homeTeamId: 't-klr-knights',
    awayTeamId: 't-trp-tuskers',
    score: { kind: 'cricket' },
    statusText: 'Starts 7:00 PM',
    groundId: 'g-vyttila-cricket',
    startTime: daysFromNow(0, 19, 0),
    stage: 'Quarter-final 3',
    events: [],
    lastUpdated: minutesAgo(30),
  },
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
    startTime: daysFromNow(dayOffset, 16, 0),
    stage,
    events: [{ id: `${id}-res`, minute: 'FT', type: 'info', text: result }],
    lastUpdated: daysFromNow(dayOffset, 19, 0),
  };
}

/** Only the sports the app runs today (CORE_SPORTS). */
export const matches: Match[] = activeOnly([...live, ...results, ...scheduled]);
