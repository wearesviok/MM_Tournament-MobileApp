/** Clubs the player adds themself (academy, college, sports club). Shown as "Added by you": no club has confirmed them. */
export type Club = { id: string; name: string; sport: string; from: number; /** null = still a member. */ to: number | null };
export type ClubForm = { name: string; sport: string; from: string; to: string };
export type ClubError = 'name' | 'sport' | 'from' | 'to';

export const CLUB_NAME_MAX = 60;
export function checkClub(f: ClubForm, year: number): ClubError | null {
  const name = f.name.trim();
  if (name.length < 2 || name.length > CLUB_NAME_MAX) return 'name';
  if (!f.sport) return 'sport';
  const y = (v: string) => (/^\d{4}$/.test(v) ? Number(v) : NaN);
  const from = y(f.from);
  if (!(from >= 1950 && from <= year)) return 'from';
  if (f.to !== '') {
    const to = y(f.to);
    if (!(to >= from && to <= year)) return 'to';
  }
  return null;
}
/** Current: longest-standing last joined first. Previous: the latest one left first. */
export const clubGroups = (list: Club[]) => ({
  current: list.filter((c) => c.to === null).sort((a, b) => b.from - a.from),
  previous: list.filter((c) => c.to !== null).sort((a, b) => b.to! - a.to! || b.from - a.from),
});
