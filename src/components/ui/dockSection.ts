/** Which dock button a page outside the tabs belongs to. */
export function dockSection(path: string): string | null {
  if (/^\/(profile|support)(\/|$)/.test(path)) return 'profile';
  if (/^\/(challenge|challenge-history|my-challenges)(\/|$)/.test(path)) return 'challenges';
  if (/^\/(organise|tournament)(\/|$)/.test(path)) return 'tournaments';
  return null;
}
