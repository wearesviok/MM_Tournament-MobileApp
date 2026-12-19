jest.mock('@/api/client', () => {
  const asSaved = { post: jest.fn() };
  return { usersApi: { post: jest.fn(), put: jest.fn(), get: jest.fn() }, usersApiAs: jest.fn(() => asSaved) };
});
jest.mock('@/api/tokens', () => ({
  memoryTokenStore: (t: unknown) => ({ load: async () => t }),
  tokenStore: { save: jest.fn(async () => {}), clear: jest.fn(async () => {}), load: jest.fn(async () => null), peekAccess: jest.fn(() => null) },
  savedTokenStore: { save: jest.fn(async () => {}), clear: jest.fn(async () => {}), load: jest.fn(async () => null), peekAccess: jest.fn(() => null) },
}));

import { usersApi, usersApiAs } from '@/api/client';
import { savedTokenStore, tokenStore } from '@/api/tokens';
import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { continueSavedLogin, forgetSavedLogin, logout, logoutKeepingLogin, otpChannel, otpResendAt, resendOtp, saveProfile, sendOtp, verifyOtp } from '@/services/auth';

const PHONE = '+919800000001';
const post = usersApi.post as jest.Mock;
const put = usersApi.put as jest.Mock;
const tokens = { accessToken: 'a', refreshToken: 'r', expiresInSec: 3600 };
const me = {
  id: 'u1', phone: PHONE, fullName: 'Arun', dateOfBirth: '2001-04-09', gender: 'male', avatarUrl: null, location: null,
  isProfileComplete: true, hasSelectedInterests: true, isMinor: false, sports: [{ sport: 'table-tennis', level: 'beginner' }],
};

beforeEach(() => jest.clearAllMocks());

describe('auth', () => {
  it('send, verify, resend', async () => {
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 30 });
    await sendOtp(PHONE);
    expect(post).toHaveBeenCalledWith('/auth/otp/send', { phone: PHONE }, { auth: 'none' });

    post.mockResolvedValueOnce({ tokens, user: me, isNewUser: false });
    const out = await verifyOtp(PHONE, '123456');
    expect(post).toHaveBeenLastCalledWith('/auth/otp/verify', { requestId: 'otp_1', phone: PHONE, otp: '123456' }, { auth: 'none' });
    expect(tokenStore.save).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' });
    expect(out).toMatchObject({ ok: true, isNewUser: false, profileComplete: true });

    expect(otpChannel()).toBe('sms');
    post.mockResolvedValueOnce({ requestId: 'otp_2', expiresInSec: 300, resendAfterSec: 30, channel: 'whatsapp' });
    await resendOtp(PHONE);
    expect(post).toHaveBeenLastCalledWith('/auth/otp/resend', { requestId: 'otp_1' }, { auth: 'none' });
    expect(otpChannel()).toBe('whatsapp');
  });

  it('remembers when the next code may be asked for, from the server', async () => {
    const before = Date.now();
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 60 });
    await sendOtp(PHONE);
    expect(otpResendAt()).toBeGreaterThanOrEqual(before + 60_000);
    expect(otpResendAt()).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  const cooldown = (left?: number) => Object.assign(new ApiError(429, 'OTP_RESEND_COOLDOWN', 'wait'), { retryAfterSec: left });
  const verifiedWith = async (phone: string) => {
    post.mockResolvedValueOnce({ tokens, user: me, isNewUser: false });
    await verifyOtp(phone, '123456');
    return (post.mock.calls.at(-1)![1] as { requestId?: string }).requestId;
  };

  it('going back and asking again for the same number keeps the code already sent', async () => {
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 60 });
    await expect(sendOtp(PHONE)).resolves.toBe('sent');
    post.mockRejectedValueOnce(cooldown());
    await expect(sendOtp(PHONE)).resolves.toBe('already-sent');
    post.mockRejectedValueOnce(cooldown());
    await expect(resendOtp(PHONE)).rejects.toMatchObject({ code: 'OTP_RESEND_COOLDOWN' });
    expect(await verifiedWith(PHONE)).toBe('otp_1');
  });

  it('after a restart the code already sent can still be typed: the request is found by the phone number', async () => {
    const other = '+919800000002';
    const before = Date.now();
    post.mockRejectedValueOnce(cooldown(25));
    await expect(sendOtp(other)).resolves.toBe('already-sent');
    expect(otpResendAt()).toBeGreaterThanOrEqual(before + 25_000);
    expect(otpResendAt()).toBeLessThanOrEqual(Date.now() + 25_000);
    // Asking for a new one too early still says so, instead of claiming it was sent.
    post.mockRejectedValueOnce(cooldown());
    await expect(resendOtp(other)).rejects.toMatchObject({ code: 'OTP_RESEND_COOLDOWN' });
    expect(await verifiedWith(other)).toBeUndefined();
  });

  it('a request that already logged in is not used again', async () => {
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 60 });
    await sendOtp(PHONE);
    await verifiedWith(PHONE);
    post.mockRejectedValueOnce(cooldown());
    await sendOtp(PHONE);
    expect(await verifiedWith(PHONE)).toBeUndefined();
  });

  it('other send errors are passed on', async () => {
    post.mockRejectedValueOnce(new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'later'));
    await expect(sendOtp(PHONE)).rejects.toMatchObject({ code: 'RATE_LIMIT_EXCEEDED' });
  });

  it('a request the server no longer knows is replaced by a new one on resend', async () => {
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 60 });
    await sendOtp(PHONE);
    post.mockRejectedValueOnce(new ApiError(410, 'OTP_EXPIRED', 'gone'));
    post.mockResolvedValueOnce({ requestId: 'otp_2', expiresInSec: 300, resendAfterSec: 60 });
    await resendOtp(PHONE);
    expect(post).toHaveBeenLastCalledWith('/auth/otp/send', { phone: PHONE }, { auth: 'none' });
  });

  it('maps ApiError on verify without saving tokens', async () => {
    post.mockRejectedValueOnce(new ApiError(401, 'INVALID_OTP', 'Incorrect OTP. Try again'));
    const out = await verifyOtp(PHONE, '123456');
    expect(out).toEqual({ ok: false, code: 'INVALID_OTP', message: 'Incorrect OTP. Try again' });
    expect(tokenStore.save).not.toHaveBeenCalled();
  });

  it('saveProfile puts profile then interests', async () => {
    put.mockResolvedValueOnce(me).mockResolvedValueOnce({ interests: [], user: me });
    const u = await saveProfile({
      name: 'Arun', dob: { dd: '09', mm: '04', yyyy: '2001' }, gender: 'male', sports: [{ sport: 'table-tennis', level: 'beginner' }],
    });
    expect(put.mock.calls[0]).toEqual(['/me/profile', { fullName: 'Arun', dateOfBirth: '2001-04-09', gender: 'male' }]);
    expect(put.mock.calls[1]).toEqual(['/me/interests', { interests: [{ interestId: 'table-tennis', skillLevel: 'beginner' }] }]);
    expect(u.id).toBe('u1');
  });

  it('logout clears tokens even when post rejects', async () => {
    post.mockRejectedValueOnce(new Error('boom'));
    await logout();
    expect(tokenStore.clear).toHaveBeenCalled();
  });

  it('logout also revokes the refresh token a 401-refresh rotated in during the call', async () => {
    const load = tokenStore.load as jest.Mock;
    load.mockResolvedValueOnce({ accessToken: 'a1', refreshToken: 'r1' }).mockResolvedValueOnce({ accessToken: 'a2', refreshToken: 'r2' });
    post.mockResolvedValue(undefined);
    await logout();
    expect(post).toHaveBeenNthCalledWith(1, '/auth/logout', { refreshToken: 'r1' });
    expect(post).toHaveBeenNthCalledWith(2, '/auth/logout', { refreshToken: 'r2' });
    expect(tokenStore.clear).toHaveBeenCalled();
    post.mockReset();
  });

  it('lets OfflineError propagate from verify', async () => {
    post.mockRejectedValueOnce(new OfflineError());
    await expect(verifyOtp(PHONE, '123456')).rejects.toBeInstanceOf(OfflineError);
  });
});

describe('auth.api resend fallback', () => {
  it('falls back to send when no requestId', async () => {
    jest.resetModules();
    const fresh = require('@/services/auth');
    const { usersApi: u } = require('@/api/client');
    u.post.mockResolvedValueOnce({ requestId: 'otp_9', expiresInSec: 300, resendAfterSec: 30 });
    await fresh.resendOtp(PHONE);
    expect(u.post).toHaveBeenCalledWith('/auth/otp/send', { phone: PHONE }, { auth: 'none' });
  });
});

describe('saved login', () => {
  const get = usersApi.get as jest.Mock;
  const postAsSaved = usersApiAs(tokenStore).post as jest.Mock;
  const load = tokenStore.load as jest.Mock;
  const loadSaved = savedTokenStore.load as jest.Mock;
  const old = { accessToken: 'a', refreshToken: 'r' };
  const rotated = { accessToken: 'a2', refreshToken: 'r2' };

  it('save and log out keeps the login on the phone and does not end it on the server', async () => {
    load.mockResolvedValueOnce(old);
    await logoutKeepingLogin();
    expect(savedTokenStore.save).toHaveBeenCalledWith(old);
    expect(tokenStore.clear).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('a login saved earlier is ended when another replaces it', async () => {
    load.mockResolvedValueOnce(rotated);
    loadSaved.mockResolvedValueOnce(old);
    await logoutKeepingLogin();
    expect(postAsSaved).toHaveBeenCalledWith('/auth/logout', { refreshToken: 'r' });
    expect(savedTokenStore.save).toHaveBeenCalledWith(rotated);
  });

  it('continues without a code', async () => {
    loadSaved.mockResolvedValueOnce(old);
    get.mockResolvedValueOnce(me);
    expect(await continueSavedLogin()).toMatchObject({ name: 'Arun' });
    expect(tokenStore.save).toHaveBeenCalledWith(old);
    expect(savedTokenStore.clear).toHaveBeenCalled();
    expect(tokenStore.clear).not.toHaveBeenCalled();
  });

  it('asks for a code when nothing is saved or the server ended the login', async () => {
    expect(await continueSavedLogin()).toBeNull();
    expect(get).not.toHaveBeenCalled();
    loadSaved.mockResolvedValueOnce(old);
    get.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'no'));
    expect(await continueSavedLogin()).toBeNull();
    expect(savedTokenStore.clear).toHaveBeenCalled();
    expect(tokenStore.clear).toHaveBeenCalled();
  });

  it('offline keeps the newest login for the next try and signs nobody in', async () => {
    loadSaved.mockResolvedValueOnce(old);
    get.mockRejectedValueOnce(new OfflineError());
    load.mockResolvedValueOnce(rotated);
    await expect(continueSavedLogin()).rejects.toBeInstanceOf(OfflineError);
    expect(savedTokenStore.save).toHaveBeenCalledWith(rotated);
    expect(savedTokenStore.clear).not.toHaveBeenCalled();
    expect(tokenStore.clear).toHaveBeenCalled();
  });

  it('removing it ends it on the server, also when that call fails', async () => {
    loadSaved.mockResolvedValueOnce(old);
    postAsSaved.mockRejectedValueOnce(new OfflineError());
    await expect(forgetSavedLogin()).resolves.toBeUndefined();
    expect(postAsSaved).toHaveBeenCalledWith('/auth/logout', { refreshToken: 'r' }); // as the saved player
    expect(savedTokenStore.clear).toHaveBeenCalled();
  });
});
