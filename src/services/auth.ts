import { usersApi } from '@/api/client';
import { isApiError } from '@/api/errors';
import { dobToIso, meToSessionUser } from '@/api/mappers/users';
import { tokenStore } from '@/api/tokens';
import type { Me, OtpChannel, OtpSent, SaveInterestsBody, VerifyResponse } from '@/api/types';
import type { OnboardingProfile, ProfileSport, SessionUser, VerifyOutcome } from './auth.model';

export type { Dob, Gender, OnboardingProfile, ProfileSport, SessionUser, VerifyOutcome } from './auth.model';

/** The OTP request being verified (from the last send / resend). */
let requestId: string | null = null;
let channel: OtpChannel = 'sms';
/** Where the last code was sent, so the OTP page can say where to look. */
export const otpChannel = () => channel;
const sent = (r: OtpSent) => {
  requestId = r.requestId;
  channel = r.channel ?? 'sms';
};

const e164 = (phone10: string) => `+91${phone10}`;

export async function sendOtp(phone10: string): Promise<void> {
  const r = await usersApi.post<OtpSent>('/auth/otp/send', { phone: e164(phone10) }, { auth: 'none' });
  sent(r);
}

export async function resendOtp(phone10: string): Promise<void> {
  if (!requestId) return sendOtp(phone10);
  const r = await usersApi.post<OtpSent>('/auth/otp/resend', { requestId }, { auth: 'none' });
  sent(r);
}

export async function verifyOtp(phone10: string, code: string): Promise<VerifyOutcome> {
  try {
    const r = await usersApi.post<VerifyResponse>(
      '/auth/otp/verify',
      { requestId, phone: e164(phone10), otp: code },
      { auth: 'none' },
    );
    await tokenStore.save({ accessToken: r.tokens.accessToken, refreshToken: r.tokens.refreshToken });
    return {
      ok: true,
      user: meToSessionUser(r.user),
      isNewUser: r.isNewUser,
      profileComplete: r.user.isProfileComplete && r.user.hasSelectedInterests,
    };
  } catch (e) {
    if (isApiError(e)) return { ok: false, code: e.code, message: e.message };
    throw e; // OfflineError and anything unexpected
  }
}

const interestsBody = (skills: ProfileSport[]): SaveInterestsBody => ({
  interests: skills.map((s) => ({ interestId: s.sport, skillLevel: s.level })),
});

export async function saveProfile(p: OnboardingProfile): Promise<SessionUser> {
  await usersApi.put<Me>('/me/profile', { fullName: p.name, dateOfBirth: dobToIso(p.dob), gender: p.gender });
  const r = await usersApi.put<{ user: Me }>('/me/interests', interestsBody(p.sports));
  return meToSessionUser(r.user);
}

/** Change name, date of birth and gender. */
export async function updateProfile(p: Pick<OnboardingProfile, 'name' | 'dob' | 'gender'>): Promise<void> {
  await usersApi.put<Me>('/me/profile', { fullName: p.name, dateOfBirth: dobToIso(p.dob), gender: p.gender });
}

export async function fetchMe(): Promise<SessionUser | null> {
  const me = await usersApi.get<Me>('/me');
  return me ? meToSessionUser(me) : null;
}

export async function updateSkills(skills: ProfileSport[]): Promise<SessionUser> {
  const r = await usersApi.put<{ user: Me }>('/me/interests', interestsBody(skills));
  return meToSessionUser(r.user);
}

export async function hasStoredSession(): Promise<boolean> {
  return (await tokenStore.load()) !== null;
}

export async function logout(): Promise<void> {
  try {
    const t = await tokenStore.load();
    try {
      await usersApi.post('/auth/logout', t ? { refreshToken: t.refreshToken } : {});
    } catch {
      /* fall through: a rotated token below still gets revoked */
    }
    // An expired access token makes the call refresh first, which rotates the refresh token; the retried call
    // still carries the old one. Revoke the new one too so no live session is left on the server.
    const after = t ? await tokenStore.load() : null;
    if (t && after && after.refreshToken !== t.refreshToken) await usersApi.post('/auth/logout', { refreshToken: after.refreshToken });
  } catch {
    /* ignore: local tokens are cleared regardless */
  } finally {
    requestId = null;
    await tokenStore.clear();
  }
}
