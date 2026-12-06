/** Wire types from the backend contracts (camelCase JSON). */
export type ApiTokens = { accessToken: string; refreshToken: string; expiresInSec: number };

export type OtpSent = { requestId: string; expiresInSec?: number; resendAfterSec?: number };

export type PublicUser = {
  id: string;
  phone?: string;
  fullName?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  avatarUrl?: string | null;
};

export type Me = PublicUser & {
  profileComplete?: boolean;
  interests?: { interestId: string; skillLevel: string }[];
};

export type VerifyResponse = { tokens: ApiTokens; user: Me; isNewUser?: boolean };
