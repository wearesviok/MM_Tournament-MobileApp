import { asAppSport } from '@/data/sportsCatalog';
import type { Sport } from '@/data/types';
import type { OnboardingProfile, ProfileSport, SessionUser, SocialResult, VerifyOutcome } from './auth.model';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const newId = () => `MM-${String(Math.floor(100000 + Math.random() * 900000))}`;

let stored: SessionUser | null = null;

export const socialSignInAvailable = true;

export async function sendOtp(phone10: string): Promise<void> {
  void phone10;
  await wait(400);
}

export async function resendOtp(phone10: string): Promise<void> {
  return sendOtp(phone10);
}

/** Mock: any 4 digits pass except "0000", which fails so the wrong-code state can be previewed. */
export async function verifyOtp(phone10: string, code: string): Promise<VerifyOutcome> {
  await wait(500);
  if (/^\d{4}$/.test(code) && code !== '0000') {
    const user: SessionUser = { id: newId(), name: '', role: 'athlete', verified: false, sports: [], phone: phone10 };
    stored = user;
    return { ok: true, user, isNewUser: true, profileComplete: false };
  }
  return { ok: false, code: 'OTP_INVALID', message: 'Incorrect OTP. Try again' };
}

export async function signInWithGoogle(): Promise<SocialResult> {
  await wait(400);
  return {};
}

export async function signInWithApple(): Promise<SocialResult> {
  await wait(400);
  return {};
}

export async function saveProfile(p: OnboardingProfile): Promise<SessionUser> {
  await wait(500);
  const user: SessionUser = {
    id: stored?.id ?? newId(),
    name: p.name,
    role: 'athlete',
    verified: false,
    sports: p.sports.map((x) => asAppSport(x.sport)).filter((x): x is Sport => !!x).map((sport) => ({ sport })),
    phone: p.phone,
    dob: p.dob,
    gender: p.gender,
    skills: p.sports,
  };
  stored = user;
  return user;
}

export async function fetchMe(): Promise<SessionUser | null> {
  return null;
}

export async function updateSkills(skills: ProfileSport[]): Promise<SessionUser> {
  await wait(300);
  const base: SessionUser = stored ?? { id: newId(), name: '', role: 'athlete', verified: false, sports: [] };
  stored = { ...base, skills };
  return stored;
}

export async function hasStoredSession(): Promise<boolean> {
  return false;
}

export async function logout(): Promise<void> {
  stored = null;
}
