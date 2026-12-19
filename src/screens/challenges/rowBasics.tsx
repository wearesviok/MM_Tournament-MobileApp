import { groundById, type TeamChallengeRow } from '@/services/teamChallenges';
import { Crest } from './Crest';

/** Small helpers shared by TeamChallengeList and ResultSheets (kept apart so the two don't import each other). */
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
/** "Sat 12 Dec" (withDay) or "12 Dec". */
export const shortDate = (iso: string, withDay = false) => {
  const d = parse(iso);
  return `${withDay ? `${DOW[d.getDay()]} ` : ''}${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/** Team / player crest in their own badge (logo, profile colour or default): see Crest. `onNavy` is kept for callers. */
export function TeamCrest({ id, name, initials, size = 40 }: { id: string; name: string; initials: string; size?: number; onNavy?: boolean }) {
  return <Crest id={id} name={name} initials={initials} size={size} label={`${name} (team)`} />;
}

/** The place: a ground for matches, free text for fitness / open ("With Anjali N."). */
export const placeOf = (r: Pick<TeamChallengeRow, 'place' | 'groundId'>) => r.place ?? groundById(r.groundId)?.name ?? 'Ground to be confirmed';
