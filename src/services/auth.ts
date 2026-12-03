import type { SkillLevel } from '@/components/ui/SkillLevel';

/**
 * Auth + profile service used by onboarding. DESIGN PHASE: every call is a
 * typed stub with a short fake delay. Swap the bodies for the real backend in
 * phase 2; the screens only depend on these signatures.
 */

export type Gender = 'male' | 'female' | 'other';
export type Dob = { dd: string; mm: string; yyyy: string };
export type ProfileSport = { sport: string; level: SkillLevel };
export type OnboardingProfile = { phone?: string; name: string; dob: Dob; gender: Gender; sports: ProfileSport[] };
export type SocialResult = { name?: string };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** TODO(auth): call the OTP provider (e.g. MSG91 / Firebase) for +91{phone}. */
export async function sendOtp(phone: string): Promise<void> {
  void phone;
  await wait(400);
}

/**
 * TODO(auth): verify with the backend. Mock: any 4 digits pass except "0000",
 * which fails so the wrong-code state can be previewed.
 */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  void phone;
  await wait(500);
  return /^\d{4}$/.test(code) && code !== '0000';
}

/** TODO(auth): expo-auth-session Google provider; return the account's display name. */
export async function signInWithGoogle(): Promise<SocialResult> {
  await wait(400);
  return {};
}

/** TODO(auth): expo-apple-authentication (iOS); return the full name when Apple shares it. */
export async function signInWithApple(): Promise<SocialResult> {
  await wait(400);
  return {};
}

/** TODO(api): POST the new player's profile; return the server player id. */
export async function saveProfile(profile: OnboardingProfile): Promise<{ id: string }> {
  void profile;
  await wait(500);
  return { id: `MM-${String(Math.floor(100000 + Math.random() * 900000))}` };
}
