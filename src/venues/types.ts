/** A venue as the tournament server lists it. Null or empty means the venue hasn't told us: leave it out, never guess. */
export type Venue = {
  id: string;
  name: string;
  area: string;
  city: string;
  address: string;
  /** The owner keeps the exact address private: `address` is empty and lat/lng are rough. */
  addressHidden: boolean;
  lat: number;
  lng: number;
  sports: string[];
  setting: 'indoor' | 'outdoor' | null;
  facilities: string[];
  pricePerHour: number | null;
  maxPlayers: number | null;
  rating: number | null;
  verified: boolean;
  featured: boolean;
  createdAt: string;
  photos: { id: string; url: string; label?: string }[];
  distanceKm: number | null;
};

/** What the venue's own page shows on top of the list. */
export type VenuePage = Venue & {
  /** Playing area, in metres. */
  lengthM: number | null;
  widthM: number | null;
  /** 0 is Monday. Empty: not told. */
  openDays: number[];
  description: string;
  surface: string;
  /** Cricket boundary, in metres. */
  boundaryM: number | null;
  seating: number | null;
  eveningPrice: number | null;
  fullDayPrice: number | null;
  /** Hours of the day: opening 0–23, closing 1–24. */
  opensAt: number | null;
  eveningFrom: number | null;
  closesAt: number | null;
  /** A number players may call. Empty: none. */
  publicPhone: string;
};

export type VenueStatus = 'draft' | 'pending' | 'rejected' | 'active' | 'suspended';

export type Paper = 'id' | 'proof';
export type Holds = 'own' | 'rent' | 'manage';
export type IdType = 'aadhaar' | 'licence' | 'voter';

/** A ground its owner listed, as they see it. The exact address is always in it. */
export type Listing = VenuePage & {
  kind: string;
  status: VenueStatus;
  reviewNote: string;
  sentAt: string | null;
  reviewedAt: string | null;
  contactPhone: string;
  /** Null for a venue a player sent about somebody else's ground. */
  listedBy: 'person' | 'organisation' | null;
  organisation: string;
  ownerName: string;
  holds: Holds | null;
  idType: IdType | null;
  /** Private papers the server has. Only MM Admin can open them. */
  papers: Paper[];
};

/** What MM Admin sees on top of the public details. */
export type AdminVenue = Listing & { runsIt: boolean; submittedBy: string | null };

/** What an owner writes about their own ground. */
export type ListingDetails = Pick<Listing, 'name' | 'address' | 'area' | 'city' | 'sports' | 'setting' | 'facilities' | 'pricePerHour' | 'eveningPrice' | 'fullDayPrice' | 'opensAt' | 'eveningFrom' | 'closesAt' | 'openDays' | 'lengthM' | 'widthM' | 'contactPhone' | 'organisation' | 'ownerName' | 'holds' | 'idType'> & {
  kind: 'Ground' | 'Turf' | 'Court';
  listedBy: 'person' | 'organisation';
  lat: number | null;
  lng: number | null;
  showPhone: boolean;
  hideAddress: boolean;
};

/** The details a sender or an admin writes. */
export type VenueDetails = Pick<Venue, 'name' | 'address' | 'area' | 'city' | 'sports' | 'setting' | 'facilities' | 'pricePerHour' | 'maxPlayers'> &
  Pick<VenuePage, 'description' | 'surface' | 'boundaryM' | 'seating' | 'eveningPrice' | 'fullDayPrice' | 'opensAt' | 'eveningFrom' | 'closesAt' | 'publicPhone' | 'lengthM' | 'widthM' | 'openDays'> & {
  lat: number | null;
  lng: number | null;
  contactPhone: string;
  hideAddress: boolean;
};
