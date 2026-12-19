import { dobToIso, isoToDob, meToSessionUser } from '@/api/mappers/users';
import type { Me } from '@/api/types';

const me: Me = {
  id: 'u1',
  mmId: 'MM-4827-1936',
  phone: '+919800000001',
  fullName: 'Arun Thomas',
  dateOfBirth: '2001-04-09',
  gender: 'male',
  avatarUrl: null,
  location: null,
  isProfileComplete: true,
  hasSelectedInterests: true,
  isMinor: false,
  sports: [
    { sport: 'cricket', level: 'advanced' },
    { sport: 'kabaddi', level: null },
  ],
};

describe('user mappers', () => {
  it('maps Me to SessionUser', () => {
    const u = meToSessionUser(me);
    expect(u.id).toBe('u1');
    expect(u.mmId).toBe('MM-4827-1936');
    expect(u.name).toBe('Arun Thomas');
    expect(u.role).toBe('athlete');
    expect(u.verified).toBe(false);
    expect(u.phone).toBe('9800000001');
    expect(u.dob).toEqual({ dd: '09', mm: '04', yyyy: '2001' });
    expect(u.gender).toBe('male');
    expect(u.skills).toEqual([{ sport: 'cricket', level: 'advanced' }]);
    expect(u.sports).toEqual([{ sport: 'cricket' }]);
  });

  it('keeps the country code of numbers outside India', () => {
    expect(meToSessionUser({ ...me, phone: '+447911123456' }).phone).toBe('+447911123456');
  });

  it('handles null profile fields', () => {
    const u = meToSessionUser({ ...me, fullName: null, dateOfBirth: null, gender: null });
    expect(u.name).toBe('');
    expect(u.dob).toBeUndefined();
    expect(u.gender).toBeUndefined();
  });

  it('round-trips dob', () => {
    expect(dobToIso(isoToDob('1999-12-31')!)).toBe('1999-12-31');
    expect(isoToDob(null)).toBeUndefined();
  });
});
