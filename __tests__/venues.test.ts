/// <reference types="jest" />
import { changedDetails, cleanPhone, daysLabel, EMPTY_VENUE, filterCount, hourLabel, kmLabel, matchVenues, NO_FILTERS, parseCoords, priceBlocks, recentVenues, venueErrors } from '@/venues/rules';
import { sportNames } from '@/venues/config';
import type { Venue } from '@/venues/types';

const venue = (over: Partial<Venue>): Venue => ({
  id: 'grd_1', name: 'Maidaan Turf', area: 'Kakkanad', city: 'Kochi', address: 'Seaport Road', addressHidden: false, lat: 10, lng: 76, sports: ['football'], setting: 'outdoor', facilities: ['Parking', 'Floodlights'],
  pricePerHour: 1200, maxPlayers: 14, rating: null, verified: true, featured: false, createdAt: '2026-12-18T10:00:00Z', photos: [], distanceKm: 2, ...over,
});
const turf = venue({});
const hall = venue({ id: 'grd_2', name: 'Shuttle Hall', area: 'Kaloor', sports: ['badminton', 'volleyball'], setting: 'indoor', facilities: ['Parking'], pricePerHour: 450, maxPlayers: 8, verified: false, distanceKm: 7 });
const blank = venue({ id: 'grd_3', name: 'New Ground', sports: ['cricket'], setting: null, facilities: [], pricePerHour: null, maxPlayers: null, verified: false, distanceKm: null });
const all = [turf, hall, blank];
const ids = (f: Partial<typeof NO_FILTERS>, q = '') => matchVenues(all, { ...NO_FILTERS, ...f }, q).map((v) => v.id.slice(-1)).join('');

describe('venue filters', () => {
  it('shows everything with no filters', () => expect(ids({})).toBe('123'));
  it('matches any chosen sport, and every chosen facility', () => {
    expect(ids({ sports: ['football', 'volleyball'] })).toBe('12');
    expect(ids({ facilities: ['Parking'] })).toBe('12');
    expect(ids({ facilities: ['Parking', 'Floodlights'] })).toBe('1');
  });
  it('leaves out venues that have not told us their price, size or distance', () => {
    expect(ids({ maxPrice: 3000 })).toBe('12');
    expect(ids({ maxPrice: 450 })).toBe('2');
    expect(ids({ minPlayers: 10 })).toBe('1');
    expect(ids({ withinKm: 2 })).toBe('1');
  });
  it('filters by setting and verified', () => {
    expect(ids({ setting: 'indoor' })).toBe('2');
    expect(ids({ verifiedOnly: true })).toBe('1');
  });
  it('searches name and place, in any order', () => {
    expect(ids({}, ' kaloor SHUTTLE ')).toBe('2');
    expect(ids({}, 'nowhere')).toBe('');
  });
  it('counts the filters that are on, without sports', () => {
    expect(filterCount(NO_FILTERS)).toBe(0);
    expect(filterCount({ ...NO_FILTERS, sports: ['cricket'], withinKm: 5, facilities: ['Parking', 'Toilets'], verifiedOnly: true })).toBe(4);
  });
});

describe('venue list helpers', () => {
  it('lists only the newest venues of the last month as recent', () => {
    const now = Date.parse('2026-12-19T00:00:00Z');
    const old = venue({ id: 'old', createdAt: '2026-10-01T00:00:00Z' });
    const newer = venue({ id: 'newer', createdAt: '2026-12-18T12:00:00Z' });
    expect(recentVenues([old, turf, newer], now).map((v) => v.id)).toEqual(['newer', 'grd_1']);
  });
  it('names only sports the app has', () => expect(sportNames(['kabaddi', 'volleyball', 'cricket'])).toEqual(['Cricket', 'Volleyball']));
  it('writes distances', () => expect([kmLabel(2), kmLabel(null)]).toEqual(['2.0 km', '']));
});

describe('sending a venue', () => {
  it('reads coordinates copied from a map, and nothing else', () => {
    expect(parseCoords(' 10.0159, 76.3419 ')).toEqual({ lat: 10.0159, lng: 76.3419 });
    expect([parseCoords('95, 10'), parseCoords('Kakkanad'), parseCoords('')]).toEqual([null, null, null]);
  });
  it('cleans phone numbers', () => expect([cleanPhone('+91 98000-00001'), cleanPhone('98000 00001')]).toEqual(['+919800000001', '9800000001']));
  it('says what is missing', () => {
    expect(Object.keys(venueErrors(EMPTY_VENUE, 0)).sort()).toEqual(['address', 'area', 'city', 'contactPhone', 'location', 'name', 'photos', 'setting', 'sports']);
    expect(venueErrors({ ...EMPTY_VENUE, name: 'A', address: 'B', area: 'C', city: 'D', lat: 0, lng: 0, sports: ['cricket'], setting: 'indoor', contactPhone: '9800000001' }, 1)).toEqual({});
  });
  it('sends only what an admin changed', () => {
    const before = { ...EMPTY_VENUE, name: 'A', sports: ['cricket'] };
    expect(changedDetails(before, { ...before, sports: ['cricket'], pricePerHour: 900 })).toEqual({ pricePerHour: 900 });
  });
});

describe('the venue page', () => {
  const v = { pricePerHour: 1500, eveningPrice: 2200, opensAt: 6, eveningFrom: 17, closesAt: 22 };
  it('writes hours', () => expect([0, 6, 12, 17, 24].map(hourLabel)).toEqual(['12 am', '6 am', '12 pm', '5 pm', '12 am']));
  it('splits the day at the evening price', () => {
    expect(priceBlocks(v)?.map((b) => [b.from, b.to, b.price])).toEqual([[6, 17, 1500], [17, 22, 2200]]);
    expect(priceBlocks({ ...v, eveningPrice: null, eveningFrom: null })).toEqual([{ from: 6, to: 22, price: 1500, evening: false }]);
  });
  it('shows no bar until the venue told us its price and hours', () => {
    expect(priceBlocks({ ...v, closesAt: null })).toBeNull();
    expect(priceBlocks({ ...v, pricePerHour: null })).toBeNull();
  });
  it('refuses hours that make no sense', () => {
    const errs = (over: object) => venueErrors({ ...EMPTY_VENUE, ...v, ...over }, 1);
    expect(errs({})).not.toHaveProperty('eveningFrom');
    expect(errs({ closesAt: 5 })).toHaveProperty('closesAt');
    expect(errs({ closesAt: null })).toHaveProperty('closesAt');
    expect(errs({ eveningFrom: 22 })).toHaveProperty('eveningFrom');
    expect(errs({ eveningPrice: null })).toHaveProperty('eveningFrom');
    expect(errs({ publicPhone: '12' })).toHaveProperty('publicPhone');
  });
});

describe('open days', () => {
  it('writes them short', () => expect([[], [5, 0, 1, 2, 3, 4], [0, 2], [5, 6], [0, 1, 2, 3, 4, 5, 6]].map(daysLabel)).toEqual(['', 'Mon to Sat', 'Mon, Wed', 'Sat, Sun', 'Every day']));
});
