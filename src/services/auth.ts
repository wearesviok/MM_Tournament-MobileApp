import { usersApi, usersApiAs, type ApiClient } from '@/api/client';
import { isApiError } from '@/api/errors';
import { asAppSport } from '@/data/sportsCatalog';
import { DEMO_CODE, DEMO_PHONE, DEMO_TOKEN, DEMO_USER } from '@/mocks/demoUser';
import { meFailureKeepsSession } from '@/state/sessionRules';
import { dobToIso, meToSessionUser } from '@/api/mappers/users';
import { memoryTokenStore, savedTokenStore, tokenStore, type StoredTokens, type TokenStore } from '@/api/tokens';
import type { Me, OtpChannel, OtpSent, SaveInterestsBody, VerifyResponse } from '@/api/types';
import type { OnboardingProfile, ProfileSport, SessionUser, VerifyOutcome } from './auth.model';

export type { Dob, Gender, OnboardingProfile, ProfileSport, SessionUser, VerifyOutcome } from './auth.model';

/** The demo player, with the changes made since the app opened. */
let demo: SessionUser = DEMO_USER;
const isDemo = () => tokenStore.peekAccess() === DEMO_TOKEN;
const withSkills = (u: SessionUser, skills: ProfileSport[]): SessionUser => ({
  ...u,
  skills,
  sports: skills.flatMap((s) => {
    const sport = asAppSport(s.sport);
    return sport ? [{ sport, position: u.sports.find((x) => x.sport === sport)?.position }] : [];
  }),
});

/** The OTP request being verified (from the last send / resend). */
let requestId: string | null = null;
let sentTo: string | null = null;
/** Its code has logged someone in, so it can't be used again. */
let used = false;
/** The server's usual wait between codes, for when it doesn't say how long is left. */
const DEFAULT_WAIT_SEC = 60;
let channel: OtpChannel = 'sms';
let resendAt = 0;
/** Where the last code was sent, so the OTP page can say where to look. */
export const otpChannel = () => channel;
/** When another code may be asked for (epoch ms): the server sets the wait. */
export const otpResendAt = () => resendAt;
const sent = (phone: string, r: OtpSent) => {
  requestId = r.requestId;
  sentTo = phone;
  used = false;
  channel = r.channel ?? 'sms';
  resendAt = Date.now() + r.resendAfterSec * 1000;
};

const askForCode = async (phone: string) =>
  phone === DEMO_PHONE ? sent(phone, { requestId: 'demo', resendAfterSec: 30 } as OtpSent) : sent(phone, await usersApi.post<OtpSent>('/auth/otp/send', { phone }, { auth: 'none' }));

/**
 * All phone numbers here are E.164 (+919876543210). 'already-sent': the server sent this number a code less than a
 * minute ago and won't send another yet. That code still works, so the player can go on and type it, also when the app
 * was closed in between and no longer knows the request: the server then finds it by the phone number.
 */
export async function sendOtp(phone: string): Promise<'sent' | 'already-sent'> {
  try {
    await askForCode(phone);
    return 'sent';
  } catch (e) {
    if (!isApiError(e, 'OTP_RESEND_COOLDOWN')) throw e;
    if (sentTo !== phone || used) {
      requestId = null;
      sentTo = phone;
      used = false;
      channel = 'sms';
      resendAt = Date.now() + (e.retryAfterSec ?? DEFAULT_WAIT_SEC) * 1000;
    }
    return 'already-sent';
  }
}

export async function resendOtp(phone: string): Promise<void> {
  if (!requestId || sentTo !== phone || phone === DEMO_PHONE) return askForCode(phone);
  try {
    sent(phone, await usersApi.post<OtpSent>('/auth/otp/resend', { requestId }, { auth: 'none' }));
  } catch (e) {
    if (!isApiError(e, 'OTP_EXPIRED')) throw e;
    requestId = null; // the server no longer knows this request: start a new one
    await askForCode(phone);
  }
}

export async function verifyOtp(phone: string, code: string): Promise<VerifyOutcome> {
  if (phone === DEMO_PHONE) {
    if (code !== DEMO_CODE) return { ok: false, code: 'INVALID_OTP', message: 'Wrong code.' };
    await tokenStore.save({ accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN });
    used = true;
    return { ok: true, user: demo, isNewUser: false, profileComplete: true };
  }
  try {
    const r = await usersApi.post<VerifyResponse>(
      '/auth/otp/verify',
      { requestId: requestId ?? undefined, phone, otp: code }, // left out when unknown: the server refuses null
      { auth: 'none' },
    );
    await tokenStore.save({ accessToken: r.tokens.accessToken, refreshToken: r.tokens.refreshToken });
    used = true;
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
  if (isDemo()) return (demo = withSkills({ ...demo, name: p.name, dob: p.dob, gender: p.gender }, p.sports));
  await usersApi.put<Me>('/me/profile', { fullName: p.name, dateOfBirth: dobToIso(p.dob), gender: p.gender });
  const r = await usersApi.put<{ user: Me }>('/me/interests', interestsBody(p.sports));
  return meToSessionUser(r.user);
}

/** Change name, date of birth and gender. */
export async function updateProfile(p: Pick<OnboardingProfile, 'name' | 'dob' | 'gender'>): Promise<void> {
  if (isDemo()) {
    demo = { ...demo, name: p.name, dob: p.dob, gender: p.gender };
    return;
  }
  await usersApi.put<Me>('/me/profile', { fullName: p.name, dateOfBirth: dobToIso(p.dob), gender: p.gender });
}

export async function fetchMe(): Promise<SessionUser | null> {
  if (isDemo()) return demo;
  const me = await usersApi.get<Me>('/me');
  return me ? meToSessionUser(me) : null;
}

export async function updateSkills(skills: ProfileSport[]): Promise<SessionUser> {
  if (isDemo()) return (demo = withSkills(demo, skills));
  const r = await usersApi.put<{ user: Me }>('/me/interests', interestsBody(skills));
  return meToSessionUser(r.user);
}

export async function hasStoredSession(): Promise<boolean> {
  return (await tokenStore.load()) !== null;
}

/** Ends the login in `store` on the server. Best effort: never throws. */
async function endLogin(api: ApiClient, store: TokenStore): Promise<void> {
  try {
    const t = await store.load();
    if (t?.accessToken === DEMO_TOKEN) return; // no server knows this login
    try {
      await api.post('/auth/logout', t ? { refreshToken: t.refreshToken } : {});
    } catch {
      /* fall through: a rotated token below still gets revoked */
    }
    // An expired access token makes the call refresh first, which rotates the refresh token; the retried call
    // still carries the old one. Revoke the new one too so no live session is left on the server.
    const after = t ? await store.load() : null;
    if (t && after && after.refreshToken !== t.refreshToken) await api.post('/auth/logout', { refreshToken: after.refreshToken });
  } catch {
    /* ignore: local tokens are cleared regardless */
  }
}

export async function logout(): Promise<void> {
  await endLogin(usersApi, tokenStore);
  requestId = null;
  sentTo = null;
  await tokenStore.clear();
}

/** The server only ends a login for the player it belongs to, so the call is made as that player. */
const endSaved = (t: StoredTokens): Promise<void> => {
  const store = memoryTokenStore(t);
  return endLogin(usersApiAs(store), store);
};

/** Ends the login kept by logoutKeepingLogin(), on the server too. */
export async function forgetSavedLogin(): Promise<void> {
  const t = await savedTokenStore.load().catch(() => null);
  await savedTokenStore.clear().catch(() => {});
  if (t) await endSaved(t);
}

/** "Save and log out": signed out here, but the login stays in the phone's secure storage for continueSavedLogin(). */
export async function logoutKeepingLogin(): Promise<void> {
  const t = await tokenStore.load().catch(() => null);
  if (!t) return logout();
  const before = await savedTokenStore.load().catch(() => null);
  try {
    await savedTokenStore.save(t);
  } catch {
    return logout(); // can't be kept: next time takes a code
  }
  requestId = null;
  sentTo = null;
  await tokenStore.clear();
  if (before) await endSaved(before); // one saved login at a time
}

/** Back in with the saved login, without a code. Null when there is none or the server ended it. Throws when offline; it is then kept. */
export async function continueSavedLogin(): Promise<SessionUser | null> {
  const t = await savedTokenStore.load();
  if (!t) return null;
  await tokenStore.save(t);
  try {
    const user = await fetchMe();
    await savedTokenStore.clear();
    if (!user) await tokenStore.clear();
    return user;
  } catch (e) {
    // The refresh may have replaced the tokens before the failure: keep the newest.
    const latest = await tokenStore.load();
    await tokenStore.clear();
    if (!meFailureKeepsSession(e)) {
      await savedTokenStore.clear();
      return null;
    }
    if (latest) await savedTokenStore.save(latest);
    throw e;
  }
}
