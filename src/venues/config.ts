import type Ionicons from '@expo/vector-icons/Ionicons';
import type { CoreSport } from '@/data/types';

type Icon = keyof typeof Ionicons.glyphMap;

/** Real court markings seen from above, drawn in a 64 × 44 box. */
export const COURT: Record<'all' | CoreSport, string> = {
  all: 'M6 5h23v15H6zM35 5h23v15H35zM6 26h23v15H6zM35 26h23v15H35z',
  cricket: 'M32 3C50 3 61 11 61 22S50 41 32 41S3 33 3 22S14 3 32 3zM32 11C42 11 49 15 49 22S42 33 32 33S15 29 15 22S22 11 32 11zM22 19.5h20v5H22z',
  football: 'M3 4h58v36H3zM32 4v36M32 15a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM3 12h9v20H3M61 12h-9v20h9',
  badminton: 'M4 6h56v32H4zM4 9.5h56M4 34.5h56M32 6v32M24 9.5v25M40 9.5v25M4 22h20M40 22h20',
  volleyball: 'M4 7h56v30H4zM32 4v36M22.5 7v30M41.5 7v30',
  pickleball: 'M4 7h56v30H4zM32 4v36M22 7v30M42 7v30M4 22h18M42 22h18',
};

/** Playing-area sizes fixed by the sport's own rules. Football grounds vary, so they have none. */
export const COURT_SIZE: Partial<Record<CoreSport, string>> = { badminton: '13.4 m × 6.1 m', volleyball: '18 m × 9 m', pickleball: '13.4 m × 6.1 m' };

/** The sport buttons, in the order people look for them. */
export const VENUE_SPORTS: { id: CoreSport; label: string }[] = [
  { id: 'cricket', label: 'Cricket' },
  { id: 'football', label: 'Football' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'volleyball', label: 'Volleyball' },
  { id: 'pickleball', label: 'Pickleball' },
];
/** Names of the sports the app offers; others a ground may have are left out. */
export const sportNames = (ids: readonly string[]) => VENUE_SPORTS.filter((s) => ids.includes(s.id)).map((s) => s.label);
export const mainSport = (ids: readonly string[]): CoreSport => VENUE_SPORTS.find((s) => ids.includes(s.id))?.id ?? 'football';

/** Same names as the server's list (apps/sports/venues.py). */
export const VENUE_FACILITIES: { id: string; icon: Icon }[] = [
  { id: 'Floodlights', icon: 'bulb-outline' },
  { id: 'Parking', icon: 'car-outline' },
  { id: 'Changing rooms', icon: 'shirt-outline' },
  { id: 'Toilets', icon: 'home-outline' },
  { id: 'Drinking water', icon: 'water-outline' },
  { id: 'Seating', icon: 'people-outline' },
  { id: 'Café', icon: 'cafe-outline' },
  { id: 'First aid', icon: 'medkit-outline' },
];
