jest.mock('@/api/client', () => ({ usersApi: { post: jest.fn(), put: jest.fn(), get: jest.fn() } }));
jest.mock('@/api/tokens', () => ({
  tokenStore: { save: jest.fn(async () => {}), clear: jest.fn(async () => {}), load: jest.fn(async () => null), peekAccess: jest.fn(() => null) },
}));

import { usersApi } from '@/api/client';
import { tokenStore } from '@/api/tokens';
import { ApiError } from '@/api/errors';
import { OfflineError } from '@/data/DataService';
import { logout, otpChannel, resendOtp, saveProfile, sendOtp, verifyOtp } from '@/services/auth';

const post = usersApi.post as jest.Mock;
const put = usersApi.put as jest.Mock;
const tokens = { accessToken: 'a', refreshToken: 'r', expiresInSec: 3600 };
const me = {
  id: 'u1', phone: '+919800000001', fullName: 'Arun', dateOfBirth: '2001-04-09', gender: 'male', avatarUrl: null, location: null,
  isProfileComplete: true, hasSelectedInterests: true, isMinor: false, sports: [{ sport: 'table-tennis', level: 'beginner' }],
};

beforeEach(() => jest.clearAllMocks());

describe('auth', () => {
  it('send, verify, resend', async () => {
    post.mockResolvedValueOnce({ requestId: 'otp_1', expiresInSec: 300, resendAfterSec: 30 });
    await sendOtp('9800000001');
    expect(post).toHaveBeenCalledWith('/auth/otp/send', { phone: '+919800000001' }, { auth: 'none' });

    post.mockResolvedValueOnce({ tokens, user: me, isNewUser: false });
    const out = await verifyOtp('9800000001', '1234');
    expect(post).toHaveBeenLastCalledWith('/auth/otp/verify', { requestId: 'otp_1', phone: '+919800000001', otp: '1234' }, { auth: 'none' });
    expect(tokenStore.save).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' });
    expect(out).toMatchObject({ ok: true, isNewUser: false, profileComplete: true });

    expect(otpChannel()).toBe('sms');
    post.mockResolvedValueOnce({ requestId: 'otp_2', expiresInSec: 300, resendAfterSec: 30, channel: 'whatsapp' });
    await resendOtp('9800000001');
    expect(post).toHaveBeenLastCalledWith('/auth/otp/resend', { requestId: 'otp_1' }, { auth: 'none' });
    expect(otpChannel()).toBe('whatsapp');
  });

  it('maps ApiError on verify without saving tokens', async () => {
    post.mockRejectedValueOnce(new ApiError(401, 'OTP_INVALID', 'Incorrect OTP. Try again'));
    const out = await verifyOtp('9800000001', '1234');
    expect(out).toEqual({ ok: false, code: 'OTP_INVALID', message: 'Incorrect OTP. Try again' });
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
    await expect(verifyOtp('9800000001', '1234')).rejects.toBeInstanceOf(OfflineError);
  });
});

describe('auth.api resend fallback', () => {
  it('falls back to send when no requestId', async () => {
    jest.resetModules();
    const fresh = require('@/services/auth');
    const { usersApi: u } = require('@/api/client');
    u.post.mockResolvedValueOnce({ requestId: 'otp_9', expiresInSec: 300, resendAfterSec: 30 });
    await fresh.resendOtp('9800000001');
    expect(u.post).toHaveBeenCalledWith('/auth/otp/send', { phone: '+919800000001' }, { auth: 'none' });
  });
});
