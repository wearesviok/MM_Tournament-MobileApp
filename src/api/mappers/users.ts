import { asAppSport, catalogById } from '@/data/sportsCatalog';
import type { Dob, SessionUser } from '@/services/auth.model';
import type { Me, PublicUser } from '../types';

/** A searchable doubles partner. Never carries a phone number. (Moves to tournaments.model in Task 5.) */
export type Partner = { id: string; name: string; initials: string; detail: string };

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
    name: me.fullName ?? '',
    role: 'athlete',
    verified: false,
    phone: me.phone.replace(/^\+91/, ''),
    dob: isoToDob(me.dateOfBirth),
    gender: me.gender ?? undefined,
    skills: me.sports.filter((s) => s.level !== null).map((s) => ({ sport: s.sport, level: s.level! })),
    sports: me.sports.flatMap((s) => {
      const sport = asAppSport(s.sport);
      return sport ? [{ sport }] : [];
    }),
  };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function publicUserToPartner(u: PublicUser): Partner {
  const first = u.sports.find((s) => s.level !== null);
  const detail = first ? `${catalogById(first.sport)?.name ?? cap(first.sport)} · ${cap(first.level!)}` : 'Mera Maidaan player';
  return { id: u.id, name: u.displayName, initials: u.initials, detail };
}
