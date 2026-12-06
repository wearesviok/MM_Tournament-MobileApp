import type { DataFeatures } from './DataService';

/**
 * Home sections that need an API the backend doesn't have yet (spec §5.4). In API mode they are not
 * rendered at all, not even an empty state. Live, promos, upcoming tournaments, the action cards,
 * Explore sports (static catalogue) and the corporate banner always show.
 */
export type HomeSections = { clubs: boolean; highlights: boolean; grounds: boolean; nearYou: boolean };

export function homeSections(f: DataFeatures): HomeSections {
  return { clubs: f.groups, highlights: f.highlights, grounds: f.grounds, nearYou: f.grounds };
}
