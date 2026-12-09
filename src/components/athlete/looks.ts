/**
 * Default athlete characters. A look is a small set of choices (not an
 * image): body, skin, hair and face. The costume is not part of the look; it
 * comes from the player's primary sport (see kits.ts).
 */
export type AthleteBody = 'male' | 'female';
export type AthleteHair = 'short' | 'fade' | 'curly' | 'spiky' | 'ponytail' | 'bun' | 'bob' | 'braid';
export type AthleteFace = 'smile' | 'grin' | 'focused' | 'cheeky' | 'cool';

export type AthleteLook = {
  id: string;
  name: string;
  body: AthleteBody;
  /** Index into SKIN_TONES. */
  skin: number;
  hair: AthleteHair;
  hairColor: string;
  face: AthleteFace;
  beard?: boolean;
};

export type SkinTone = { base: string; shade: string };

export const SKIN_TONES: readonly SkinTone[] = [
  { base: '#F7D7BE', shade: '#E2B396' },
  { base: '#EBB892', shade: '#CF936B' },
  { base: '#C98E62', shade: '#A86F45' },
  { base: '#9E6640', shade: '#7E4C2B' },
  { base: '#6B4128', shade: '#52301C' },
];

const BLACK = '#1C1512';
const DARK_BROWN = '#3A2417';
const BROWN = '#6B4426';

const ARJUN: AthleteLook = { id: 'arjun', name: 'Arjun', body: 'male', skin: 1, hair: 'short', hairColor: BLACK, face: 'smile' };
const MEERA: AthleteLook = { id: 'meera', name: 'Meera', body: 'female', skin: 1, hair: 'ponytail', hairColor: BLACK, face: 'smile' };

export const ATHLETES: readonly AthleteLook[] = [
  ARJUN,
  MEERA,
  { id: 'kabir', name: 'Kabir', body: 'male', skin: 2, hair: 'curly', hairColor: DARK_BROWN, face: 'grin' },
  { id: 'zara', name: 'Zara', body: 'female', skin: 2, hair: 'bun', hairColor: DARK_BROWN, face: 'focused' },
  { id: 'dev', name: 'Dev', body: 'male', skin: 3, hair: 'fade', hairColor: BLACK, face: 'focused', beard: true },
  { id: 'anya', name: 'Anya', body: 'female', skin: 0, hair: 'bob', hairColor: BROWN, face: 'grin' },
  { id: 'rohan', name: 'Rohan', body: 'male', skin: 4, hair: 'spiky', hairColor: BLACK, face: 'cool' },
  { id: 'isha', name: 'Isha', body: 'female', skin: 3, hair: 'braid', hairColor: BLACK, face: 'cheeky' },
];

export function isAthleteId(id: unknown): id is string {
  return typeof id === 'string' && ATHLETES.some((a) => a.id === id);
}

/** A look by id; when there is none, the default for the player's gender. */
export function athleteById(id: string | null | undefined, gender?: string | null): AthleteLook {
  return ATHLETES.find((a) => a.id === id) ?? (gender === 'female' ? MEERA : ARJUN);
}

/** Characters matching the player's gender first ('other' / unknown keeps the mixed order). */
export function athletesFor(gender: string | null | undefined): AthleteLook[] {
  if (gender !== 'male' && gender !== 'female') return [...ATHLETES];
  return [...ATHLETES.filter((a) => a.body === gender), ...ATHLETES.filter((a) => a.body !== gender)];
}

/** Skin tone for a look (falls back to a mid tone). */
export function skinTone(i: number): SkinTone {
  return SKIN_TONES[i] ?? { base: '#EBB892', shade: '#CF936B' };
}
