import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_LINK } from '@/config/rewards';
import { DEMO_USER } from '@/mocks/demoUser';
import { daysFromNow } from '@/mocks/time';
import type { SessionUser } from '@/services/auth.model';
import { isSamplePlayer } from '@/services/organise';

/** A friend who joined with the player's code. `playedOn` is null until the result of their first match is confirmed. */
export type Referral = { id: string; name: string; playedOn: string | null };

/** The player's own code: first name (A–Z, 8 at most) and the last four digits of their MM ID. TODO(api): the server hands these out, so no two are the same. */
export function inviteCode(user: Pick<SessionUser, 'name' | 'mmId'>): string {
  const first = (user.name.trim().split(/\s+/)[0] ?? '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  return `${first.length < 2 ? 'MM' : first}${user.mmId.replace(/\D/g, '').slice(-4)}`;
}

/** What someone types, as a code: capitals and digits only. */
export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
export const isInviteCode = (code: string) => /^[A-Z]{2,8}\d{4}$/.test(code);

export const inviteMessage = (code: string) =>
  `Hey! I play on Mera Maidaan: tournaments, challenges and grounds near us. Join with my code ${code} and let's play.${APP_LINK ? `\n${APP_LINK}` : ''}`;

/** Who the code belongs to, when we can tell. TODO(api): only the sample player's code is known until the accounts server has codes. */
export const inviterOf = (code: string): string | null => (code === inviteCode(DEMO_USER) ? DEMO_USER.name : null);

const SAMPLE = (): Referral[] => [
  { id: 'rahul', name: 'Rahul P.', playedOn: daysFromNow(-8) },
  { id: 'meera', name: 'Meera K.', playedOn: daysFromNow(-15) },
  { id: 'abhijith', name: 'Abhijith S.', playedOn: null },
];
/** Friends who joined with this player's code. Null: not known yet, because the accounts server doesn't keep them (only the sample player has a list). */
export const listReferrals = (): Referral[] | null => (isSamplePlayer() ? SAMPLE() : null);

const KEY = 'mm.invitedBy.v1';
/** The code a new player typed, kept on this phone until the accounts server can take it. */
export const saveInvitedBy = (code: string | null) => (code ? AsyncStorage.setItem(KEY, code) : AsyncStorage.removeItem(KEY)).catch(() => {});
