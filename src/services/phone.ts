import { countryByDial, INDIA, type Country } from '@/data/countries';

/** E.164 allows 15 digits, calling code included. */
const maxDigits = (c: Country) => (c === INDIA ? 10 : 15 - c.dial.length);

/** The number without its trunk "0" (07911 … in the UK is +44 7911 …). */
const noTrunk = (digits: string) => digits.replace(/^0+/, '');

export const toE164 = (c: Country, digits: string): string => `+${c.dial}${noTrunk(digits)}`;

/** India: 10 digits starting 6–9. Elsewhere only the length is checked here; mm-users checks the rest. */
export function isValidMobile(c: Country, digits: string): boolean {
  if (c === INDIA) return /^[6-9]\d{9}$/.test(digits);
  const n = noTrunk(digits).length;
  return n >= 6 && n <= maxDigits(c);
}

/** What the player typed, pasted or autofilled. A number with "+" brings its own country. */
export function parseTyped(text: string, country: Country): { country: Country; digits: string } {
  let digits = text.replace(/\D/g, '');
  let c = country;
  if (text.trim().startsWith('+')) {
    const found = countryByDial(digits, country);
    if (found) {
      c = found;
      digits = digits.slice(found.dial.length);
    }
  } else if (c === INDIA && digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (c === INDIA && digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return { country: c, digits: digits.slice(0, maxDigits(c)) };
}

/** Indian numbers as "98765 43210"; others as typed. */
export const formatNational = (c: Country, digits: string): string =>
  c === INDIA && digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;

/** A stored number for display: 10 digits for India, E.164 for other countries (see `meToSessionUser`). */
export function displayPhone(phone: string): string {
  const { country, digits } = parseTyped(phone, INDIA);
  return `+${country.dial} ${formatNational(country, digits)}`;
}
