import { hourErrors } from './hours';
import { HOLDS, ID_NAMES } from './listing';
import type { AdminVenue, Venue, VenueDetails, VenuePage } from './types';

export type VenueFilters = {
  /** Any of these sports; empty means all. */
  sports: string[];
  /** Null means no limit. */
  withinKm: number | null;
  maxPrice: number | null;
  minPlayers: number | null;
  setting: 'indoor' | 'outdoor' | null;
  /** The venue must have every one of these. */
  facilities: string[];
  verifiedOnly: boolean;
};

export const NO_FILTERS: VenueFilters = { sports: [], withinKm: null, maxPrice: null, minPlayers: null, setting: null, facilities: [], verifiedOnly: false };

/** Slider ends. The last step (the first for players) means "any". */
export const KM_RANGE = { min: 1, max: 50, step: 1 };
export const PRICE_RANGE = { min: 300, max: 3000, step: 100 };
export const PLAYERS_RANGE = { min: 2, max: 60, step: 1 };

/** A venue that hasn't told us its price or size doesn't match a filter on it: we can't promise that it fits. */
export function matchVenues(venues: Venue[], f: VenueFilters, search = ''): Venue[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return venues.filter((v) => {
    const text = `${v.name} ${v.area} ${v.city} ${v.address}`.toLowerCase();
    return (
      words.every((w) => text.includes(w)) &&
      (!f.sports.length || f.sports.some((s) => v.sports.includes(s))) &&
      (f.withinKm === null || (v.distanceKm !== null && v.distanceKm <= f.withinKm)) &&
      (f.maxPrice === null || (v.pricePerHour !== null && v.pricePerHour <= f.maxPrice)) &&
      (f.minPlayers === null || (v.maxPlayers !== null && v.maxPlayers >= f.minPlayers)) &&
      (f.setting === null || v.setting === f.setting) &&
      f.facilities.every((x) => v.facilities.includes(x)) &&
      (!f.verifiedOnly || v.verified)
    );
  });
}

/** Filters set on the Filters page (the sport buttons show theirs already). */
export const filterCount = (f: VenueFilters) =>
  [f.withinKm, f.maxPrice, f.minPlayers, f.setting].filter((x) => x !== null).length + f.facilities.length + (f.verifiedOnly ? 1 : 0);

const RECENT_DAYS = 30;
/** The newest few venues of the last month. */
export const recentVenues = (venues: Venue[], now = Date.now(), n = 3) =>
  venues
    .filter((v) => now - Date.parse(v.createdAt) < RECENT_DAYS * 864e5)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, n);

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
export const kmLabel = (km: number | null) => (km === null ? '' : `${km.toFixed(1)} km`);

export const EMPTY_VENUE: VenueDetails = { name: '', address: '', area: '', city: '', lat: null, lng: null, sports: [], setting: null, facilities: [], pricePerHour: null, maxPlayers: null, contactPhone: '', description: '', surface: '', boundaryM: null, seating: null, eveningPrice: null, fullDayPrice: null, opensAt: null, eveningFrom: null, closesAt: null, publicPhone: '', lengthM: null, widthM: null, openDays: [], hideAddress: false };

/** 6 → "6 am", 12 → "12 pm", 24 → "12 am". */
export const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** [0,1,2,3,4,5] → "Mon to Sat"; [0,2] → "Mon, Wed"; all → "Every day"; none told → "". */
export function daysLabel(days: readonly number[]): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return 'Every day';
  const inRow = d.every((x, i) => !i || x === d[i - 1]! + 1);
  return inRow && d.length > 2 ? `${DAYS[d[0]!]} to ${DAYS[d.at(-1)!]}` : d.map((x) => DAYS[x]).join(', ');
}

/** The day as price blocks, for the bar on the venue's page. Null until the venue has told us its hours and price. */
export function priceBlocks(v: Pick<VenuePage, 'pricePerHour' | 'eveningPrice' | 'opensAt' | 'eveningFrom' | 'closesAt'>): { from: number; to: number; price: number; evening: boolean }[] | null {
  const { pricePerHour: day, eveningPrice: evening, opensAt: open, eveningFrom: turn, closesAt: close } = v;
  if (day === null || open === null || close === null) return null;
  if (evening === null || turn === null) return [{ from: open, to: close, price: day, evening: false }];
  return [
    { from: open, to: turn, price: day, evening: false },
    { from: turn, to: close, price: evening, evening: true },
  ];
}

/** "98000 00001" or "+91 98000-00001" → "+919800000001" style digits the server accepts. */
export const cleanPhone = (t: string) => t.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');

/** "10.0159, 76.3419", as Google Maps copies it. Null when it isn't a place. */
export function parseCoords(t: string): { lat: number; lng: number } | null {
  const m = t.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  const [lat, lng] = [Number(m?.[1]), Number(m?.[2])];
  return m && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export type VenueErrors = Partial<Record<keyof VenueDetails | 'location' | 'photos', string>>;

/** What is missing before a new venue can be sent. `photos` counts the ones chosen. */
export function venueErrors(v: VenueDetails, photos: number): VenueErrors {
  const e: VenueErrors = {};
  if (!v.name.trim()) e.name = 'Enter the venue’s name.';
  if (!v.address.trim()) e.address = 'Enter the street address.';
  if (!v.area.trim()) e.area = 'Enter the area.';
  if (!v.city.trim()) e.city = 'Enter the town or city.';
  if (v.lat === null || v.lng === null) e.location = 'Add the map location.';
  if (!v.sports.length) e.sports = 'Choose at least one sport.';
  if (!v.setting) e.setting = 'Choose indoor or outdoor.';
  if (!/^\+?\d{10,15}$/.test(v.contactPhone)) e.contactPhone = 'Enter a phone number with at least 10 digits.';
  Object.assign(e, hourErrors(v));
  if (v.publicPhone && !/^\+?\d{10,15}$/.test(v.publicPhone)) e.publicPhone = 'Enter a phone number with at least 10 digits.';
  if (!photos) e.photos = 'Add at least one photo of the playing area.';
  return e;
}

/** Only what the admin changed, so an older venue with gaps can still be edited bit by bit. */
export function changedDetails(before: VenueDetails, after: VenueDetails): Partial<VenueDetails> {
  return Object.fromEntries(Object.entries(after).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k as keyof VenueDetails])));
}

/** MM Admin's checklist for a venue that was sent: ✓ looks fine, ! look closer. */
export const venueChecks = (v: AdminVenue): { ok: boolean; text: string }[] => [
  { ok: v.photos.length > 0, text: v.photos.length ? `${v.photos.length} ${v.photos.length === 1 ? 'photo' : 'photos'}` : 'No photos' },
  ...(v.listedBy
    ? [
        { ok: !!v.ownerName, text: v.listedBy === 'organisation' ? `${v.organisation}. In charge: ${v.ownerName}` : `${v.ownerName}. ${v.holds ? HOLDS[v.holds].label : 'Link not given'}` },
        { ok: v.papers.includes('id'), text: v.papers.includes('id') ? `${v.idType ? ID_NAMES[v.idType] : 'Photo ID'} added. Check the name matches` : 'No photo ID' },
        { ok: v.papers.includes('proof'), text: v.papers.includes('proof') ? 'Ownership paper added' : 'No ownership paper' },
      ]
    : [{ ok: v.runsIt, text: v.runsIt ? 'Sender says they run it' : 'Run by someone else' }]),
  { ok: v.pricePerHour !== null, text: v.pricePerHour !== null ? `${rupees(v.pricePerHour)} / hour` : 'No price given' },
];
