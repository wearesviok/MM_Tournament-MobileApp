import type { SessionUser } from '@/services/auth.model';

/**
 * The sample player: the sample squads, organisations, chats and challenges belong to them. Logging in with DEMO_PHONE
 * and DEMO_CODE opens their account on this phone, without any server. Every other number uses the real login.
 */
export const DEMO_PHONE = '+919447055120';
export const DEMO_CODE = '123456';
/** Marks the demo login in the token store. It is never sent to a server. */
export const DEMO_TOKEN = 'demo';

export const DEMO_USER: SessionUser = {
  id: 'MM_482913',
  mmId: 'MM-4829-1300',
  name: 'Arun Thomas',
  role: 'athlete',
  verified: true,
  phone: '9447055120',
  dob: { dd: '14', mm: '06', yyyy: '1998' },
  gender: 'male',
  sports: [
    { sport: 'cricket', position: 'Opening batter' },
    { sport: 'football', position: 'Right winger' },
  ],
  skills: [
    { sport: 'cricket', level: 'advanced' },
    { sport: 'football', level: 'intermediate' },
  ],
};
