import { hourErrors } from './hours';
import type { Holds, IdType, Listing, ListingDetails, Paper } from './types';

export const HOLDS: Record<Holds, { label: string; hint: string; ask: string; added: string }> = {
  own: { label: 'I own it', hint: 'The land or building is mine or my family’s', ask: 'Add land tax receipt or title deed', added: 'Ownership paper added' },
  rent: { label: 'I rent it', hint: 'I have an agreement with the owner', ask: 'Add your rent agreement', added: 'Rent agreement added' },
  manage: { label: 'I look after it', hint: 'The owner asked me to run it', ask: 'Add a signed letter from the owner', added: 'Owner’s letter added' },
};
export const CERTIFICATE = { ask: 'Add the registration certificate', added: 'Certificate added' };
export const ID_NAMES: Record<IdType, string> = { aadhaar: 'Aadhaar', licence: 'Licence', voter: 'Voter ID' };

/** Photo slots, in order. The server keeps one photo for each label. */
export const SHOTS = [
  { label: 'whole', title: 'The whole ground', hint: 'Stand in a corner and fit it all in' },
  { label: 'surface', title: 'The playing surface', hint: 'Close up, in daylight' },
  { label: 'entrance', title: 'The entrance', hint: 'So players find it easily' },
  { label: 'extra', title: 'Parking or changing rooms', hint: 'Only if you have them' },
] as const;
export type Shot = (typeof SHOTS)[number]['label'];

/** Where the size sliders start. Nothing is sent until the owner moves one. */
export const SIZE_START: Record<ListingDetails['kind'], [number, number]> = { Ground: [100, 70], Turf: [40, 20], Court: [13, 6] };

export const EMPTY_LISTING: ListingDetails = {
  kind: 'Turf', listedBy: 'person', organisation: '', ownerName: '', holds: null, idType: 'aadhaar', contactPhone: '', showPhone: false, hideAddress: true,
  name: '', address: '', area: '', city: '', lat: null, lng: null, sports: [], setting: null, facilities: [], lengthM: null, widthM: null,
  pricePerHour: null, eveningPrice: null, fullDayPrice: null, opensAt: 6, eveningFrom: 17, closesAt: 22, openDays: [0, 1, 2, 3, 4, 5, 6],
};

/** A saved listing back in the form. */
export const detailsOfListing = (l: Listing): ListingDetails => ({
  kind: l.kind === 'Ground' || l.kind === 'Court' ? l.kind : 'Turf', listedBy: l.listedBy ?? 'person', organisation: l.organisation, ownerName: l.ownerName, holds: l.holds, idType: l.idType,
  contactPhone: l.contactPhone, showPhone: !!l.publicPhone, hideAddress: l.addressHidden, name: l.name, address: l.address, area: l.area, city: l.city, lat: l.lat, lng: l.lng,
  sports: l.sports, setting: l.setting, facilities: l.facilities, lengthM: l.lengthM, widthM: l.widthM, pricePerHour: l.pricePerHour, eveningPrice: l.eveningPrice,
  fullDayPrice: l.fullDayPrice, opensAt: l.opensAt, eveningFrom: l.eveningFrom ?? 17, closesAt: l.closesAt, openDays: l.openDays,
});

/** What goes to the server: an evening hour means nothing without an evening price. */
export const listingBody = (d: ListingDetails): ListingDetails => ({
  ...d,
  eveningFrom: d.eveningPrice === null ? null : d.eveningFrom,
  organisation: d.listedBy === 'organisation' ? d.organisation.trim() : '',
  holds: d.listedBy === 'person' ? d.holds : null,
});

/** The wizard's numbered pages. Page 0 is the start. */
export const STEPS = ['About you', 'The place', 'Photos', 'Times and price', 'Check and send'] as const;
export type ListingErrors = Partial<Record<keyof ListingDetails | 'location' | 'whole' | Paper, string>>;

/** What is missing on page `step` (1–4). */
export function listingErrors(step: number, d: ListingDetails, has: { papers: readonly Paper[]; whole: boolean }): ListingErrors {
  const e: ListingErrors = {};
  if (step === 1) {
    if (d.listedBy === 'organisation' && !d.organisation.trim()) e.organisation = 'Enter the club or organisation’s name.';
    if (!d.ownerName.trim()) e.ownerName = 'Enter the name on the photo ID.';
    if (!/^\+?\d{10,15}$/.test(d.contactPhone)) e.contactPhone = 'Enter a phone number with at least 10 digits.';
    if (d.listedBy === 'person' && !d.holds) e.holds = 'Choose one.';
    else if (!has.papers.includes('proof')) e.proof = 'Add a photo of this paper.';
    if (!d.idType) e.idType = 'Choose one.';
    else if (!has.papers.includes('id')) e.id = 'Add a photo of your ID.';
  } else if (step === 2) {
    if (!d.name.trim()) e.name = 'Enter the name players will see.';
    if (!d.address.trim()) e.address = 'Enter the street address.';
    if (!d.area.trim()) e.area = 'Enter the area.';
    if (!d.city.trim()) e.city = 'Enter the town or city.';
    if (d.lat === null || d.lng === null) e.location = 'Add the map location.';
    if (!d.sports.length) e.sports = 'Choose at least one sport.';
    if (!d.setting) e.setting = 'Choose indoor or outdoor.';
  } else if (step === 3) {
    if (!has.whole) e.whole = 'Add a photo of the whole ground.';
  } else if (step === 4) {
    if (!d.pricePerHour) e.pricePerHour = 'Enter the price for one hour.';
    if (d.opensAt === null || d.closesAt === null) e.closesAt = 'Set both the opening and closing hour.';
    if (!d.openDays.length) e.openDays = 'Keep at least one day open.';
    Object.assign(e, hourErrors(listingBody(d)));
  }
  return e;
}

const PAGE: Record<number, (keyof ListingErrors | 'photo' | 'lat' | 'lng')[]> = {
  1: ['organisation', 'ownerName', 'contactPhone', 'holds', 'idType', 'proof', 'id', 'listedBy'],
  2: ['name', 'address', 'area', 'city', 'lat', 'lng', 'sports', 'setting', 'facilities', 'lengthM', 'widthM'],
  3: ['photo'],
  4: ['pricePerHour', 'eveningPrice', 'fullDayPrice', 'opensAt', 'eveningFrom', 'closesAt', 'openDays'],
};
/** The page that has the field the server refused. */
export const pageOf = (fields: Record<string, string>) => [1, 2, 3, 4].find((p) => PAGE[p]!.some((f) => f in fields)) ?? null;

/** The status page: what happened, in plain words, and the one thing to do next. */
export function listingStatus(l: Pick<Listing, 'status' | 'name' | 'reviewNote' | 'publicPhone'>): { tag: string; title: string; text: string; action: 'fix' | 'open' | null; bars: ('done' | 'fix' | 'off')[] } {
  switch (l.status) {
    case 'draft':
      return { tag: 'Not sent yet', title: 'Not sent yet', text: 'Finish the details and send it. Nobody else can see it.', action: 'fix', bars: ['off', 'off', 'off'] };
    case 'pending':
      return { tag: 'Being checked', title: 'We’re checking it', text: 'Mera Maidaan looks at your ID and papers, then tells you here. Players can’t see the place yet.', action: null, bars: ['done', 'done', 'off'] };
    case 'rejected':
      return { tag: 'Needs a fix', title: 'Something to fix', text: l.reviewNote, action: 'fix', bars: ['done', 'fix', 'off'] };
    case 'active':
      return { tag: 'Listed', title: 'It’s listed', text: `Players can find ${l.name} in Explore Venues.${l.publicPhone ? ' They can call you to ask for a time.' : ' Your number is hidden, so they can’t contact you until booking opens in the app.'}`, action: 'open', bars: ['done', 'done', 'done'] };
    case 'suspended':
      return { tag: 'Taken down', title: 'Taken down for now', text: l.reviewNote || 'Mera Maidaan has hidden this place from players.', action: null, bars: ['done', 'done', 'fix'] };
  }
}
