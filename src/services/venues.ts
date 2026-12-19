import * as ImagePicker from 'expo-image-picker';
import { tournamentApi } from '@/api/client';
import { apiConfig } from '@/api/config';
import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { sampleVenues } from '@/mocks/venues';
import type { AdminVenue, Listing, ListingDetails, Paper, Venue, VenueDetails, VenuePage } from '@/venues/types';
import { uploadPart } from './uploadPart';

const id = encodeURIComponent;

/** SAMPLE DATA on this branch. Every listed venue, nearest to `at` first. */
export const listVenues = (at: { lat: number; lng: number }) => Promise.resolve<Venue[]>(sampleVenues(at));
/** SAMPLE DATA on this branch. One listed venue, for its own page. */
export const getVenue = async (venueId: string, at: { lat: number; lng: number }): Promise<VenuePage> => {
  const v = sampleVenues(at).find((x) => x.id === venueId);
  if (!v) throw new ApiError(404, 'NOT_FOUND', 'This venue is no longer listed.');
  return v;
};
/** Sends a venue that isn't listed. It stays hidden until MM Admin approves it. */
export const sendVenue = (v: VenueDetails & { runsIt: boolean }) => tournamentApi.post<Venue>('/venues', v); // the server ignores the admin-only details
/** Returns the new photo's id. With a `label`, the photo takes the place of the venue's earlier one with that label. */
export async function addVenuePhoto(venueId: string, uri: string, label?: string): Promise<string | undefined> {
  const form = new FormData();
  form.append('photo', await uploadPart(uri));
  if (label) form.append('label', label);
  const photos = await tournamentApi.post<{ id: string }[]>(`/venues/${id(venueId)}/photos`, form);
  return photos.at(-1)?.id; // oldest first
}
export const removeVenuePhoto = (photoId: string) => tournamentApi.delete<void>(`/venue-photos/${id(photoId)}`);

/* Listing your own ground: save it, add photos and papers, then send it to MM Admin. */
export const myListings = () => tournamentApi.get<Listing[]>('/my-venues');
export const myListing = (venueId: string) => tournamentApi.get<Listing>(`/my-venues/${id(venueId)}`);
/** A new draft, or changes to one that hasn't been sent or was sent back. */
export const saveListing = (d: ListingDetails, venueId: string | null) => {
  const body = { ...d, holds: d.holds ?? '' };
  return venueId ? tournamentApi.patch<Listing>(`/my-venues/${id(venueId)}`, body) : tournamentApi.post<Listing>('/my-venues', body);
};
/** Private: only MM Admin can open it. */
export async function addPaper(venueId: string, kind: Paper, uri: string) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('photo', await uploadPart(uri));
  await tournamentApi.post(`/my-venues/${id(venueId)}/papers`, form);
}
export const submitListing = (venueId: string) => tournamentApi.post<Listing>(`/my-venues/${id(venueId)}/submit`);
export const deleteListing = (venueId: string) => tournamentApi.delete<void>(`/my-venues/${id(venueId)}`);

/* MM Admin: the server answers 403 to everyone else. */
export const adminVenues = () => tournamentApi.get<AdminVenue[]>('/admin/venues');
export const editVenue = (venueId: string, b: Partial<VenueDetails> & { verified?: boolean; featured?: boolean }) => tournamentApi.patch<AdminVenue>(`/admin/venues/${id(venueId)}`, b);
export const reviewVenue = (venueId: string, action: 'approve' | 'reject' | 'suspend' | 'activate', note = '') => tournamentApi.post<AdminVenue>(`/admin/venues/${id(venueId)}/review`, { action, note });

/** A private paper as a data: address. It is never kept on the phone. */
export const openPaper = (venueId: string, kind: Paper) => tournamentApi.get<{ image: string }>(`/admin/venues/${id(venueId)}/papers/${kind}`).then((p) => p.image);

/** The server gives photo paths ("/v1/venue-photos/…"). */
export const photoUri = (path: string) => apiConfig.apiBaseUrl.replace(/\/v1\/?$/, '') + path;

/** Opens the gallery for up to `max` photos. [] when the player cancels. */
export async function pickVenuePhotos(max: number): Promise<string[]> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max, quality: 0.7 });
  // The web preview ignores selectionLimit.
  return res.canceled ? [] : res.assets.slice(0, max).map((a) => a.uri);
}

export function venueErrorText(e: unknown): string {
  if (e instanceof OfflineError) return 'Can’t reach Mera Maidaan. Check your connection and try again.';
  if (e instanceof ApiError) {
    if (e.status === 401) return 'Sign in again to continue.';
    if (e.status === 403) return 'This page is for MM Admins. Sign in with an admin account.';
    return Object.values(e.fields ?? {})[0] ?? e.message;
  }
  return 'Something went wrong. Please try again.';
}
