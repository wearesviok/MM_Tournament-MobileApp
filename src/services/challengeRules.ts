import { canEnterTournaments, isMinor } from '@/account/details';
import { entryPersonal, type AccountUser } from './account';
import { matchStart } from './challengeLifecycle';
import { NotConnectedError } from './notConnected';

/**
 * Who may create, join or answer a challenge, and the shared date checks. The same rules run inside the
 * challenge services, never only in the screens.
 * TODO(api): the server must repeat every one of these checks; the phone is not trusted.
 */
export type Denied = { ok: false; code: 'verify' | 'guardian' | 'age' | 'skill' | 'duplicate' | 'full' | 'closed' | 'not_allowed' | 'changed' | 'invalid'; message: string; fields?: Record<string, string> };
export type Done<T> = { ok: true; row: T } | Denied;
export const deny = (code: Denied['code'], message: string, fields?: Record<string, string>): Denied => ({ ok: false, code, message, fields });

/** The server side does not exist yet, so nothing is sent and nobody is told it was. */
export const notAvailable = () => deny('not_allowed', new NotConnectedError().message);

export type Access = { verified: boolean; minor: boolean; guardianOk: boolean };
export async function accessOf(user: AccountUser): Promise<Access> {
  const p = await entryPersonal(user);
  const now = new Date();
  return { verified: !!user.verified, minor: isMinor(p.dob, now), guardianOk: canEnterTournaments(p, now) };
}
const GUARDIAN = deny('guardian', 'Players under 18 need guardian consent first. Add it in Guardian details.');
/** Joining or accepting: under 18 needs guardian consent. */
export const mayJoin = (a: Access): Denied | null => (a.guardianOk ? null : GUARDIAN);
/** Creating or sending: a verified player, and the guardian rule. */
export const mayCreate = (a: Access): Denied | null => (!a.verified ? deny('verify', 'Verify your player profile before you create a challenge.') : mayJoin(a));

const YMD = /^\d{4}-\d{2}-\d{2}$/;
export const isYmd = (s: string) => {
  if (!YMD.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const x = new Date(y!, m! - 1, d!);
  return x.getMonth() === m! - 1 && x.getDate() === d;
};
/** A start must be a real date and time, at least `minHours` ahead and within `maxDays`. */
export function startProblem(date: string, time: string, now = Date.now(), minHours = 1, maxDays = 90): string | null {
  if (!isYmd(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 'Choose a date and time.';
  const at = matchStart({ date, time });
  if (at < now + minHours * 3600000) return `Choose a time at least ${minHours} hour${minHours === 1 ? '' : 's'} from now.`;
  if (at > now + maxDays * 86400000) return `Choose a date within the next ${maxDays} days.`;
  return null;
}
