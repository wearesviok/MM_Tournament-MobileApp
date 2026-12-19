/// <reference types="jest" />
import { EMPTY_LISTING, listingBody, listingErrors, listingStatus, pageOf } from '@/venues/listing';
import type { ListingDetails, Paper } from '@/venues/types';

const none = { papers: [] as Paper[], whole: false };
const all = { papers: ['id', 'proof'] as Paper[], whole: true };
const full: ListingDetails = { ...EMPTY_LISTING, ownerName: 'Arun', holds: 'own', contactPhone: '9800000001', name: 'A', address: 'B', area: 'C', city: 'D', lat: 0, lng: 0, sports: ['football'], setting: 'outdoor', pricePerHour: 900 };
const keys = (step: number, d: ListingDetails, has = all) => Object.keys(listingErrors(step, d, has)).sort();

describe('listing your own ground', () => {
  it('says what each page still needs', () => {
    expect(keys(1, EMPTY_LISTING, none)).toEqual(['contactPhone', 'holds', 'id', 'ownerName']);
    expect(keys(2, EMPTY_LISTING)).toEqual(['address', 'area', 'city', 'location', 'name', 'setting', 'sports']);
    expect(keys(3, EMPTY_LISTING, none)).toEqual(['whole']);
    expect(keys(4, EMPTY_LISTING)).toEqual(['pricePerHour']);
    expect([1, 2, 3, 4].flatMap((n) => keys(n, full))).toEqual([]);
  });
  it('asks a private person for proof, and a club for its name and certificate', () => {
    expect(keys(1, full, { ...none, papers: ['id'] })).toEqual(['proof']);
    expect(keys(1, { ...full, listedBy: 'organisation', holds: null }, none)).toEqual(['id', 'organisation', 'proof']);
  });
  it('only minds the evening hour when there is an evening price', () => {
    const early = { ...full, closesAt: 16 };
    expect(keys(4, early)).toEqual([]);
    expect(listingBody(early).eveningFrom).toBeNull();
    expect(keys(4, { ...early, eveningPrice: 1300 })).toEqual(['eveningFrom']);
    expect(keys(4, { ...full, closesAt: 5 })).toEqual(['closesAt']);
    expect(keys(4, { ...full, openDays: [] })).toEqual(['openDays']);
  });
  it('drops what no longer applies before sending', () => {
    expect(listingBody({ ...full, listedBy: 'organisation', organisation: ' Aluva FC ' })).toMatchObject({ organisation: 'Aluva FC', holds: null });
    expect(listingBody({ ...full, organisation: 'Old' }).organisation).toBe('');
  });
  it('opens the page with what the server refused', () => {
    expect([pageOf({ proof: 'x' }), pageOf({ lat: 'x' }), pageOf({ photo: 'x' }), pageOf({ closesAt: 'x' }), pageOf({ other: 'x' })]).toEqual([1, 2, 3, 4, null]);
  });
  it('shows why a listing came back, and never promises calls to a hidden number', () => {
    const l = { name: 'A', reviewNote: 'The paper is blurred', publicPhone: '' };
    expect(listingStatus({ ...l, status: 'rejected' })).toMatchObject({ text: 'The paper is blurred', action: 'fix' });
    expect(listingStatus({ ...l, status: 'active' }).text).toContain('hidden');
    expect(listingStatus({ ...l, status: 'active', publicPhone: '9800000001' }).text).toContain('call you');
  });
});
