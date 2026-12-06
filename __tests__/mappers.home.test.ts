import { homeFromApi, isAppSport, type ApiHome, type ApiMatch } from '@/api/mappers/home';
import { refCache } from '@/data/refCache';
import type { JoinTournament } from '@/services/tournaments.model';

const join = (id: string, sport: string, over: Partial<JoinTournament> = {}): JoinTournament => ({
  id, name: `${sport} cup`, sport, organiser: { name: 'Org', verified: true }, startDate: '2026-12-20', startTime: '07:00', reportMinutesBefore: 30,
  venue: { name: 'Maidaan Turf', area: 'Kakkanad', lat: 10, lng: 76 }, format: 'T10 · Knockout', entryMode: 'team', squadMin: 7, squadMax: 11,
  fee: 1500, feeUnit: 'team', slotsTotal: 16, slotsFilled: 3, prizePool: 20000, prizeSplit: [12000, 8000, 0], level: 'Open',
  registrationClosesAt: '2099-01-01T00:00:00Z', featured: false, rules: [], registeredPreview: [], ...over,
});
const live: ApiMatch = {
  id: 'm1', sport: 'cricket', status: 'live', score: { kind: 'cricket' }, statusText: '12.3 ov', startTime: '2026-12-06T10:00:00Z',
  events: [], lastUpdated: '2026-12-06T10:30:00Z', home: { id: 'th', name: 'Kakkanad Strikers', shortName: 'KS', color: '#071B49' },
  away: { id: 'ta', name: 'Kaloor Knights', shortName: 'KK', color: '#0A2A8F' }, tournament: { id: 'tr1', name: 'Monsoon Cup' }, venue: { name: 'Maidaan Turf', area: 'Kakkanad' },
};
const colors = { bg: '#000', fg: '#fff', accent: '#fff', accentFg: '#000' };
const api: ApiHome = {
  live: [live, { ...live, id: 'm2', sport: 'kabaddi' }],
  promos: [
    { id: 'p1', kind: 'product', brand: 'B', sponsored: true, title: 'T', subtitle: 'S', cta: 'Go', photo: 'cricket', colors },
    { id: 'p2', kind: 'product', brand: 'B', sponsored: true, title: 'T', subtitle: 'S', cta: 'Go', photo: 'cricket' } as never,
  ],
  upcomingTournaments: [join('j1', 'cricket'), join('j2', 'kabaddi')],
  stats: { minEntryFee: 300, activeTeams: 12 },
};

describe('homeFromApi', () => {
  const { feed, stats } = homeFromApi(api);

  it('keeps only app sports in upcoming tournaments, fee as entryFee', () => {
    expect(feed.upcomingTournaments.map((t) => t.id)).toEqual(['j1']);
    const t = feed.upcomingTournaments[0]!;
    expect(t.entryFee).toBe(1500);
    expect(t.groundId).toBe('venue:Maidaan Turf');
    expect(t.prizes).toEqual(['₹12,000', '₹8,000']);
    expect(t.status).toBe('registration-open');
    expect(t.participation).toBe('team');
  });

  it('maps live matches and caches their teams, tournament and venue', () => {
    expect(feed.live.map((m) => m.id)).toEqual(['m1']);
    expect(feed.live[0]!.homeTeamId).toBe('th');
    expect(refCache.teams.get('th')?.name).toBe('Kakkanad Strikers');
    expect(refCache.tournaments.get('tr1')?.name).toBe('Monsoon Cup');
    expect(refCache.grounds.get('venue:Maidaan Turf')?.area).toBe('Kakkanad');
  });

  it('drops promos without colors', () => {
    expect(feed.promos?.map((p) => p.id)).toEqual(['p1']);
  });

  it('has no highlights, grounds or near-you', () => {
    expect(feed.highlights).toEqual([]);
    expect(feed.grounds).toEqual([]);
    expect(feed.nearYou).toEqual([]);
    expect(stats.minEntryFee).toBe(300);
  });

  it('isAppSport', () => {
    expect(isAppSport('cricket')).toBe(true);
    expect(isAppSport('kabaddi')).toBe(false);
  });
});
