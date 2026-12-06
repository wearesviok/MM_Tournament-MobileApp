import type { SkillLevel } from '@/components/ui/SkillLevel';
import type { Role, Sport } from '@/data/types';

export type Gender = 'male' | 'female' | 'other';
export type Dob = { dd: string; mm: string; yyyy: string };
export type ProfileSport = { sport: string; level: SkillLevel };
export type OnboardingProfile = { phone?: string; name: string; dob: Dob; gender: Gender; sports: ProfileSport[] };
export type SocialResult = { name?: string };

/** The signed-in player as the app holds it (mock or API). */
export type SessionUser = {
  id: string; // MM-XXXXXX in mock mode, backend id in API mode
  name: string;
  role: Role;
  verified: boolean;
  sports: { sport: Sport; position?: string }[];
  /** Profile photo URL, when the user has one (shown in the dock). */
  photo?: string;
  /** From onboarding (About you + Pick your sports). */
  phone?: string;
  dob?: Dob;
  gender?: Gender;
  skills?: ProfileSport[];
};

export type VerifyOutcome =
  | { ok: true; user: SessionUser; isNewUser: boolean; profileComplete: boolean }
  | { ok: false; code: string; message: string };
