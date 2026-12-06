import { isValidIndianMobile, nextRouteAfterVerify } from '@/state/onboarding';
import type { SessionUser } from '@/services/auth.model';

const user: SessionUser = { id: 'u1', name: 'Arun', role: 'athlete', verified: false, sports: [] };

describe('onboarding helpers', () => {
  it('sends a returning player with a complete profile straight to Done', () => {
    expect(nextRouteAfterVerify({ ok: true, user, isNewUser: false, profileComplete: true })).toBe('/onboarding/done');
  });

  it('sends an incomplete profile to About you', () => {
    expect(nextRouteAfterVerify({ ok: true, user, isNewUser: false, profileComplete: false })).toBe('/onboarding/about');
  });

  it('still rejects numbers not starting 6-9', () => {
    expect(isValidIndianMobile('5123456789')).toBe(false);
  });
});
