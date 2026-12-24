import { asAppSport } from '@/data/sportsCatalog';
import type { Dob, SessionUser } from '@/services/auth.model';
import type { Me } from '../types';

export function isoToDob(iso: string | null): Dob | undefined {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? { dd: m[3]!, mm: m[2]!, yyyy: m[1]! } : undefined;
}

export function dobToIso(d: Dob): string {
  return `${d.yyyy}-${d.mm.padStart(2, '0')}-${d.dd.padStart(2, '0')}`;
}

export function meToSessionUser(me: Me): SessionUser {
  return {
    id: me.id,
    mmId: me.mmId,
    name: me.fullName ?? '',
    role: 'athlete',
    verified: false,
    phone: me.phone.replace(/^\+91/, ''), // 10 digits for India; other countries keep their code
    dob: isoToDob(me.dateOfBirth),
    gender: me.gender ?? undefined,
    ...(me.avatarUrl && { photo: me.avatarUrl }),
    skills: me.sports.filter((s) => s.level !== null).map((s) => ({ sport: s.sport, level: s.level! })),
    sports: me.sports.flatMap((s) => {
      const sport = asAppSport(s.sport);
      return sport ? [{ sport }] : [];
    }),
  };
}
