import type { Area } from '@/data/types';
import { AREA_CENTRES, haversineKm, type LatLng } from '@/services/tournaments';
import type { VenuePage } from '@/venues/types';
import { grounds } from './grounds';

/** The sample grounds in the shape of Explore Venues. Details a ground doesn't have are left out, as for a real venue. */
export const sampleVenues = (at: LatLng): VenuePage[] =>
  grounds
    .map((g, i): VenuePage => {
      const place = AREA_CENTRES[g.area as Area];
      return {
        id: g.id,
        name: g.name,
        area: g.area,
        city: 'Kochi',
        address: g.landmark,
        addressHidden: false,
        ...place,
        sports: g.sports,
        setting: g.sports.includes('badminton') ? 'indoor' : 'outdoor',
        facilities: g.floodlit ? ['Floodlights', 'Parking'] : ['Parking'],
        pricePerHour: g.pricePerHour,
        maxPlayers: null,
        rating: g.rating,
        verified: i % 3 !== 2,
        featured: i < 2,
        createdAt: new Date(Date.now() - (i + 1) * 9 * 86400000).toISOString(),
        photos: [],
        distanceKm: haversineKm(at, place),
        lengthM: null,
        widthM: null,
        openDays: [0, 1, 2, 3, 4, 5, 6],
        description: '',
        surface: g.surface,
        boundaryM: null,
        seating: null,
        eveningPrice: null,
        fullDayPrice: null,
        opensAt: 6,
        eveningFrom: null,
        closesAt: 22,
        publicPhone: '',
      };
    })
    .sort((a, b) => a.distanceKm! - b.distanceKm!);
