import type { SkillLevel } from '@/components/ui/SkillLevel';
import type { Role, Sport } from '@/data/types';

export type Gender = 'male' | 'female' | 'other';
export type Dob = { dd: string; mm: string; yyyy: string };
export type ProfileSport = { sport: string; level: SkillLevel };
export type OnboardingProfile = { phone?: string; name: string; dob: Dob; gender: Gender; sports: ProfileSport[] };

/** The signed-in player as the app holds it. */
export type SessionUser = {
  id: string; // mm-users id: for the app and servers, never shown
  /** The short ID people see and share: MM-4827-1936. */
  mmId: string;
  name: string;
  role: Role;
  verified: boolean;
  sports: { sport: Sport; position?: string }[];
  /** Profile photo URL, when the user has one (shown in the dock). */
  photo?: string;
  /** Set when the player chose a built-in avatar (`photo` then holds its picture) or initials on a colour, or when `photo` has no background. */
  avatar?: { kind: 'art'; id: string } | { kind: 'initials'; color: string } | { kind: 'cutout'; /** The whole body: nothing is cut off by the circle. */ whole?: boolean };
  /** From onboarding (About you + Pick your sports). */
  phone?: string;
  dob?: Dob;
  gender?: Gender;
  skills?: ProfileSport[];
};

export type VerifyOutcome =
  | { ok: true; user: SessionUser; isNewUser: boolean; profileComplete: boolean }
  | { ok: false; code: string; message: string };
