import { countdownText, nextRouteAfterVerify } from '@/state/onboarding';
import type { SessionUser } from '@/services/auth.model';

const user: SessionUser = { mmId: 'MM-0000-0001', id: 'u1', name: 'Arun', role: 'athlete', verified: false, sports: [] };

describe('onboarding helpers', () => {
  it('sends a returning player with a complete profile straight to Done', () => {
    expect(nextRouteAfterVerify({ ok: true, user, isNewUser: false, profileComplete: true })).toBe('/onboarding/done');
  });

  it('sends an incomplete profile to About you', () => {
    expect(nextRouteAfterVerify({ ok: true, user, isNewUser: false, profileComplete: false })).toBe('/onboarding/about');
  });

  it('writes the resend countdown as minutes and seconds', () => {
    expect([60, 59, 5, 0].map(countdownText)).toEqual(['1:00', '0:59', '0:05', '0:00']);
  });
});
