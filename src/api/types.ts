/** Wire types matching the real mm-users responses (camelCase JSON). */
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type Tokens = { accessToken: string; refreshToken: string; expiresInSec: number };
export type ApiTokens = Tokens;

/** Where mm-users sent the code. */
export type OtpChannel = 'sms' | 'whatsapp';
export type OtpSent = { requestId: string; expiresInSec: number; resendAfterSec: number; channel?: OtpChannel };

export type SportEntry = { sport: string; level: SkillLevel | null };

export type Me = {
  id: string;
  /** The short ID people see and share: MM-4827-1936. */
  mmId: string;
  phone: string;
  fullName: string | null;
  dateOfBirth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  avatarUrl: string | null;
  location: unknown | null;
  isProfileComplete: boolean;
  hasSelectedInterests: boolean;
  isMinor: boolean;
  sports: SportEntry[];
};

export type PublicUser = {
  id: string;
  mmId: string;
  displayName: string;
  initials: string;
  isMinor: boolean;
  verified: boolean;
  sports: SportEntry[];
};

export type VerifyResponse = { tokens: Tokens; user: Me; isNewUser: boolean };
export type RefreshResponse = { tokens: Tokens };

export type SaveInterestsBody = { interests: { interestId: string; skillLevel: SkillLevel | null }[] };
