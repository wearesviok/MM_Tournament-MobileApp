import { displayPhone } from '@/services/phone';
import type { Verification } from './model';
import type { DayKey } from './report';

/**
 * Personal information, sports profile and settings: typed models and rules. Pure (the server runs the same checks).
 * Private fields (date of birth, gender, mobile, email, guardian) are only in `GET /me/personal`: never in a public
 * response, a log or analytics.
 */

export type Gender = 'male' | 'female' | 'other';
export type Dob = { dd: string; mm: string; yyyy: string };
export type Guardian = { name: string; relation: string; phone: string; consent: boolean; consentOn?: DayKey };

export type PersonalInfo = {
  mmId: string;
  name: string;
  photo?: string;
  dob: Dob | null;
  gender: Gender | null;
  phone: string | null;
  email: string | null;
  state: string;
  district: string;
  city: string;
  bio: string;
  verification: Verification;
  /** When the player ID check passed. */
  playerCheckedOn?: DayKey;
  guardian: Guardian | null;
};

/**
 * How full the profile is, in whole percent: eight equal parts, each one the player can fill in the app today. The email
 * is not one of them until mm-users can save it, so that everyone can reach 100%.
 */
export function profileFilled(p: Pick<PersonalInfo, 'name' | 'dob' | 'gender' | 'phone' | 'city' | 'bio'>, has: { picture: boolean; sport: boolean }): number {
  const parts = [has.picture, !!p.name.trim(), !!p.dob, !!p.gender, !!p.phone, has.sport, !!p.city.trim(), !!p.bio.trim()];
  return Math.round((parts.filter(Boolean).length / parts.length) * 100);
}

export const PRIVATE_FIELDS = ['dob', 'gender', 'phone', 'email', 'guardian'] as const;

export function ageOn(dob: Dob | null, now: Date): number | null {
  if (!dob) return null;
  const y = Number(dob.yyyy);
  const m = Number(dob.mm);
  const d = Number(dob.dd);
  if (!y || !m || !d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
}
export const isMinor = (dob: Dob | null, now: Date) => {
  const a = ageOn(dob, now);
  return a !== null && a < 18;
};

/** Under 18: guardian details and consent are required before any tournament entry. */
export function guardianStatus(p: Pick<PersonalInfo, 'dob' | 'guardian'>, now: Date): 'not_needed' | 'needed' | 'done' {
  if (!isMinor(p.dob, now)) return 'not_needed';
  return p.guardian?.consent ? 'done' : 'needed';
}
export const canEnterTournaments = (p: Pick<PersonalInfo, 'dob' | 'guardian'>, now: Date) => guardianStatus(p, now) !== 'needed';

/** What anyone else may see: never a private field; under 18 first name only. */
export function publicView(p: PersonalInfo, now: Date) {
  const minor = isMinor(p.dob, now);
  return {
    mmId: p.mmId,
    name: minor ? (p.name.trim().split(/\s+/)[0] ?? '') : p.name,
    photo: minor ? undefined : p.photo,
    city: p.city,
    bio: p.bio,
  };
}

/**
 * The name and photo the share picture may carry. Under 18: first name, no photo, and null until a guardian consents.
 */
export type ShareIdentity = { name: string; photo?: string };
export function shareIdentity(p: PersonalInfo, now: Date): ShareIdentity | null {
  if (guardianStatus(p, now) === 'needed') return null;
  const { name, photo } = publicView(p, now);
  return { name, photo };
}

/** "94470 55120" → "+91 94470 55120"; numbers of other countries keep their code. */
export const phoneText = (phone: string | null) => (phone ? displayPhone(phone) : '');
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
export const validPhone = (p: string) => /^[6-9]\d{9}$/.test(p.replace(/\D/g, '').slice(-10)) && p.replace(/\D/g, '').length >= 10;

// ---------- My Sports ----------
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';
export type SportEntry = { sport: string; position?: string; level?: SkillLevel; format?: string };
export type DayPart = 'morning' | 'afternoon' | 'evening';
export type Availability = Partial<Record<0 | 1 | 2 | 3 | 4 | 5 | 6, DayPart[]>>; // 0 = Monday
export type Place = { area: string; km: number };
export type SportsProfile = { sports: SportEntry[]; availability: Availability; places: Place[] };

/** Primary first; making one primary moves it to the front. */
export const makePrimary = (list: SportEntry[], sport: string) => [...list.filter((s) => s.sport === sport), ...list.filter((s) => s.sport !== sport)];

// ---------- Settings & Privacy ----------
export type NotifyPrefs = { tournaments: boolean; matches: boolean; teams: boolean; challenges: boolean; results: boolean };
export type AccountSettings = {
  publicProfile: boolean;
  showRanking: boolean;
  notify: NotifyPrefs;
  blocked: { id: string; name: string }[];
};
/** Under-18 profiles are private by default. */
export const defaultSettings = (minor: boolean): AccountSettings => ({
  publicProfile: !minor,
  showRanking: !minor,
  notify: { tournaments: true, matches: true, teams: true, challenges: true, results: true },
  blocked: [],
});

/** Login is by mobile OTP only in this app: there is no password to change. */
export const LOGIN_METHODS: ('otp' | 'password')[] = ['otp'];
export const showChangePassword = (methods = LOGIN_METHODS) => methods.includes('password');
