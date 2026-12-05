import { grounds } from '@/mocks/grounds';
import { sampleGroups } from '@/mocks/groups';
import { matches } from '@/mocks/matches';
import { coaches, highlights, players } from '@/mocks/people';
import { teamById } from '@/mocks/teams';
import { tournaments } from '@/mocks/tournaments';
import { OfflineError, type DataService } from './DataService';
import { previewScenario } from './previewScenario';
import type { Area, HomeFeed, HomePromo, HomeStats } from './types';

const LATENCY_MS = 450;

/** Simulates network latency and the preview scenario (empty/error/offline/loading). */
async function respond<T>(data: T, empty: T): Promise<T> {
  const scenario = previewScenario.get();
  if (scenario === 'loading') return new Promise<T>(() => {}); // never resolves: shows skeletons
  await new Promise((r) => setTimeout(r, LATENCY_MS + Math.random() * 250));
  if (scenario === 'offline') throw new OfflineError();
  if (scenario === 'error') throw new Error('Something went wrong on our side.');
  if (scenario === 'empty') return empty;
  return data;
}

/** Guest-safety filters, mirroring what phase-2 RLS/server must enforce. */
const publicHighlights = () => highlights.filter((h) => h.approved && h.visibility === 'public');
const publicPlayers = () => players.filter((p) => p.visibility === 'public');

export const mockDataService: DataService = {
  getHomeFeed(area: Area) {
    const upcoming = tournaments
      .filter((t) => t.status === 'registration-open')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const nearGrounds = [...grounds].sort((a, b) =>
      a.area === area ? -1 : b.area === area ? 1 : a.distanceKm - b.distanceKm,
    );
    const nearIds = new Set(nearGrounds.slice(0, 4).map((g) => g.id));
    const feed: HomeFeed = {
      live: previewScenario.get() === 'nolive' ? [] : matches.filter((m) => m.status === 'live'),
      upcomingTournaments: upcoming.slice(0, 6),
      nearYou: tournaments
        .filter((t) => t.status !== 'completed' && (t.area === area || nearIds.has(t.groundId)))
        .slice(0, 4),
      highlights: publicHighlights().sort((a, b) => b.views - a.views).slice(0, 8),
      grounds: nearGrounds.slice(0, 6),
      // No ads/promo endpoint yet: DEV-only sample promos (fictional in-app store "Maidaan Gear").
      promos: __DEV__
        ? ([
            {
              id: 'pr-kpl', kind: 'event', brand: 'MAIDAAN SPORTS CLUB', sponsored: false, title: 'Kakkanad Premier League T10', subtitle: 'Maidaan Turf, Kakkanad · 16 teams',
              cta: 'Register', photo: 'trophy', date: { day: '5–6', month: 'DEC' }, fact: '₹50,000 prize pool', tournamentId: 'kpl-t10', isSample: true,
              colors: { bg: '#111114', fg: '#FFFFFF', accent: '#F5B700', accentFg: '#111114' },
            },
            {
              id: 'pr-gear-pickle', kind: 'product', brand: 'MAIDAAN GEAR', sponsored: true, title: 'Pickleball Starter Kit', subtitle: '2 paddles + 4 outdoor balls', cta: 'Shop now',
              photo: 'pickleball', price: '₹1,999', was: '₹2,899', badge: '31% OFF', isSample: true,
              colors: { bg: '#FF6B2C', fg: '#FFFFFF', accent: '#1B1B1B', accentFg: '#FFFFFF', badgeBg: '#FFE14D', badgeFg: '#1B1B1B' },
            },
            {
              id: 'pr-turf', kind: 'offer', brand: 'MAIDAAN TURFS', sponsored: true, title: 'Book a turf near you', subtitle: '₹200 off your first booking', cta: 'Book now',
              photo: 'football', code: 'MAIDAAN200', isSample: true,
              colors: { bg: '#14532D', fg: '#FFFFFF', accent: '#A3E635', accentFg: '#14532D' },
            },
            {
              id: 'pr-gear-racket', kind: 'product', brand: 'SMASHPRO', sponsored: true, title: 'Carbon Racket X9', subtitle: 'Free string + grip this week', cta: 'Shop now',
              photo: 'badminton', price: '₹2,499', was: '₹4,199', badge: '40% OFF', isSample: true,
              colors: { bg: '#0F766E', fg: '#FFFFFF', accent: '#FACC15', accentFg: '#111827', badgeBg: '#FACC15', badgeFg: '#111827' },
            },
          ] satisfies HomePromo[])
        : [],
    };
    return respond(feed, { live: [], upcomingTournaments: [], nearYou: [], highlights: [], grounds: [] });
  },

  listTournaments(q = {}) {
    const s = q.search?.trim().toLowerCase();
    const list = tournaments.filter(
      (t) =>
        (!q.sport || t.sport === q.sport) &&
        (!q.area || t.area === q.area) &&
        (!s || t.name.toLowerCase().includes(s) || t.area.toLowerCase().includes(s)),
    );
    return respond(list, []);
  },

  getTournament: (id) => respond(tournaments.find((t) => t.id === id) ?? null, null),

  listMatches(q = {}) {
    const list = matches.filter(
      (m) =>
        (!q.sport || m.sport === q.sport) &&
        (!q.status || m.status === q.status) &&
        (!q.tournamentId || m.tournamentId === q.tournamentId),
    );
    return respond(list, []);
  },

  getMatch: (id) => respond(matches.find((m) => m.id === id) ?? null, null),

  listGrounds(area) {
    const list = [...grounds].sort((a, b) => (a.area === area ? -1 : b.area === area ? 1 : a.distanceKm - b.distanceKm));
    return respond(list, []);
  },

  getGround: (id) => respond(grounds.find((g) => g.id === id) ?? null, null),

  listHighlights(sport) {
    return respond(publicHighlights().filter((h) => !sport || h.sport === sport), []);
  },

  listCoaches: () => respond(coaches, []),

  getHomeStats(area) {
    const fees = tournaments.filter((t) => t.status === 'registration-open' && t.entryFee > 0).map((t) => t.entryFee);
    const now = new Date();
    const thisMonth = tournaments.filter((t) => {
      const d = new Date(t.startDate);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const stats: HomeStats = {
      minEntryFee: fees.length ? Math.min(...fees) : undefined,
      // No endpoint for these yet: DEV-only sample counts, flagged and tagged in the UI.
      ...(__DEV__
        ? { activeTeams: 25 + (area.length % 7), playersNearby: 140 + area.length * 3, tournamentsThisMonth: thisMonth, unreadNotifications: 2, isSample: true }
        : {}),
    };
    return respond(stats, {});
  },

  listGroups(area) {
    // No endpoint yet. Sample data is DEV-only and flagged `isSample`; production returns [].
    const list = __DEV__ ? [...sampleGroups].sort((a, b) => (a.area === area ? -1 : b.area === area ? 1 : 0)) : [];
    return respond(list, []);
  },

  getPlayer: (id) => respond(publicPlayers().find((p) => p.id === id) ?? null, null),

  getTeam: (id) => teamById(id),
};

/** Synchronous lookup used by cards (static reference data). */
export const groundById = (id: string) => grounds.find((g) => g.id === id);
export const tournamentById = (id: string) => tournaments.find((t) => t.id === id);
