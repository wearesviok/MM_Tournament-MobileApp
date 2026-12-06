import { dobToIso, isoToDob, meToSessionUser, publicUserToPartner } from '@/api/mappers/users';
import type { Me, PublicUser } from '@/api/types';

const me: Me = {
  id: 'u1',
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
    expect(u.name).toBe('Arun Thomas');
    expect(u.role).toBe('athlete');
    expect(u.verified).toBe(false);
    expect(u.phone).toBe('9800000001');
    expect(u.dob).toEqual({ dd: '09', mm: '04', yyyy: '2001' });
    expect(u.gender).toBe('male');
    expect(u.skills).toEqual([{ sport: 'cricket', level: 'advanced' }]);
    expect(u.sports).toEqual([{ sport: 'cricket' }]);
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

  it('publicUserToPartner has no phone key', () => {
    const pu: PublicUser = { id: 'p1', displayName: 'Riya S', initials: 'RS', isMinor: false, verified: false, sports: [{ sport: 'table-tennis', level: 'intermediate' }] };
    const p = publicUserToPartner(pu);
    expect(Object.keys(p).some((k) => k.toLowerCase().includes('phone'))).toBe(false);
    expect(p).toEqual({ id: 'p1', name: 'Riya S', initials: 'RS', detail: 'Table Tennis · Intermediate' });
    expect(publicUserToPartner({ ...pu, sports: [] }).detail).toBe('Mera Maidaan player');
  });
});
