import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { CORE_SPORTS, type Sport } from './types';

export type SportCategory = 'team' | 'racket' | 'indoor';
/** A MaterialCommunityIcons glyph, or 'pickleball' (drawn in SportIcon). */
export type CatalogIcon = ComponentProps<typeof MaterialCommunityIcons>['name'] | 'pickleball';
export type CatalogSport = { id: string; name: string; icon: CatalogIcon; categories: SportCategory[] };

const s = (id: string, name: string, icon: CatalogIcon, ...categories: SportCategory[]): CatalogSport => ({ id, name, icon, categories });

/**
 * All sports a player can add to their profile (onboarding "Pick your sports").
 * Phase 2: from the API. Ids that match the app's `Sport` union also drive
 * Home filters and the Passport.
 */
export const SPORTS_CATALOG: CatalogSport[] = [
  s('cricket', 'Cricket', 'cricket', 'team'),
  s('football', 'Football', 'soccer', 'team'),
  s('badminton', 'Badminton', 'badminton', 'racket', 'indoor'),
  s('kabaddi', 'Kabaddi', 'kabaddi', 'team', 'indoor'),
  s('basketball', 'Basketball', 'basketball', 'team'),
  s('volleyball', 'Volleyball', 'volleyball', 'team'),
  s('hockey', 'Hockey', 'hockey-sticks', 'team'),
  s('tennis', 'Tennis', 'tennis', 'racket'),
  s('athletics', 'Athletics', 'run'),
  s('pickleball', 'Pickleball', 'pickleball', 'racket'),
  s('table-tennis', 'Table Tennis', 'table-tennis', 'racket', 'indoor'),
  s('throwball', 'Throwball', 'volleyball', 'team'),
  s('swimming', 'Swimming', 'swim'),
  s('cycling', 'Cycling', 'bike'),
  s('chess', 'Chess', 'chess-knight', 'indoor'),
  s('carrom', 'Carrom', 'circle-double', 'indoor'),
  s('kho-kho', 'Kho Kho', 'run-fast', 'team'),
  s('futsal', 'Futsal', 'soccer', 'team', 'indoor'),
  s('handball', 'Handball', 'handball', 'team'),
  s('rugby', 'Rugby', 'rugby', 'team'),
  s('baseball', 'Baseball', 'baseball-bat', 'team'),
  s('softball', 'Softball', 'baseball', 'team'),
  s('beach-volleyball', 'Beach Volley', 'volleyball', 'team'),
  s('water-polo', 'Water Polo', 'water-polo', 'team'),
  s('ultimate-frisbee', 'Frisbee', 'disc', 'team'),
  s('polo', 'Polo', 'polo', 'team'),
  s('rowing', 'Rowing', 'rowing', 'team'),
  s('squash', 'Squash', 'racquetball', 'racket', 'indoor'),
  s('padel', 'Padel', 'tennis-ball', 'racket'),
  s('boxing', 'Boxing', 'boxing-glove', 'indoor'),
  s('wrestling', 'Wrestling', 'human-handsup', 'indoor'),
  s('judo', 'Judo', 'karate', 'indoor'),
  s('karate', 'Karate', 'karate', 'indoor'),
  s('taekwondo', 'Taekwondo', 'mixed-martial-arts', 'indoor'),
  s('kalaripayattu', 'Kalaripayattu', 'sword-cross'),
  s('fencing', 'Fencing', 'fencing', 'indoor'),
  s('archery', 'Archery', 'bow-arrow'),
  s('shooting', 'Shooting', 'target'),
  s('golf', 'Golf', 'golf'),
  s('billiards', 'Billiards', 'billiards', 'indoor'),
  s('bowling', 'Bowling', 'bowling', 'indoor'),
  s('darts', 'Darts', 'bullseye-arrow', 'indoor'),
  s('gymnastics', 'Gymnastics', 'gymnastics', 'indoor'),
  s('weightlifting', 'Weightlifting', 'weight-lifter', 'indoor'),
  s('powerlifting', 'Powerlifting', 'dumbbell', 'indoor'),
  s('crossfit', 'CrossFit', 'kettlebell', 'indoor'),
  s('yoga', 'Yoga', 'yoga', 'indoor'),
  s('running', 'Running', 'shoe-sneaker'),
  s('trekking', 'Trekking', 'image-filter-hdr'),
  s('climbing', 'Climbing', 'carabiner', 'indoor'),
  s('skating', 'Skating', 'roller-skate'),
  s('skateboarding', 'Skateboarding', 'skateboarding'),
  s('surfing', 'Surfing', 'surfing'),
  s('kayaking', 'Kayaking', 'kayaking'),
  s('sailing', 'Sailing', 'sail-boat'),
];

if (__DEV__ && SPORTS_CATALOG.length !== 55) console.warn(`SPORTS_CATALOG has ${SPORTS_CATALOG.length} sports, expected 55`);

export const catalogById = (id: string) => SPORTS_CATALOG.find((x) => x.id === id);

/** The splash icon strip: the app's sports, in order. */
export const SPLASH_STRIP: readonly string[] = CORE_SPORTS;
/** Sports a player can pick today (onboarding): the catalog entries for CORE_SPORTS, in that order. */
export const ACTIVE_CATALOG: CatalogSport[] = CORE_SPORTS.map((id) => SPORTS_CATALOG.find((x) => x.id === id)!);

/** Catalog ids that are also first-class app sports (Home filters, Passport): the switched-on ones. */
const APP_SPORTS: readonly Sport[] = CORE_SPORTS;
export const asAppSport = (id: string): Sport | undefined => ((APP_SPORTS as readonly string[]).includes(id) ? (id as Sport) : undefined);
