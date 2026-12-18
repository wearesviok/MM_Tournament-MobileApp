import { COUNTRIES, countryByIso, INDIA, searchCountries } from '@/data/countries';
import { displayPhone, formatNational, isValidMobile, parseTyped, toE164 } from '@/services/phone';

const US = countryByIso('US')!;
const GB = countryByIso('GB')!;

describe('countries', () => {
  it('has unique ISO codes and sane dial codes', () => {
    expect(new Set(COUNTRIES.map((c) => c.iso)).size).toBe(COUNTRIES.length);
    expect(COUNTRIES.length).toBeGreaterThan(190);
    for (const c of COUNTRIES) expect(c.dial).toMatch(/^[1-9]\d{0,2}$/);
  });

  it('lists India first and searches by name, ISO code or dial code', () => {
    expect(COUNTRIES[0]).toBe(INDIA);
    expect(INDIA).toMatchObject({ iso: 'IN', dial: '91' });
    expect(searchCountries('united k').map((c) => c.iso)).toEqual(['GB']);
    expect(searchCountries('+971').map((c) => c.iso)).toEqual(['AE']);
    expect(searchCountries('us')[0]!.iso).toBe('US');
    expect(searchCountries('  ')).toBe(COUNTRIES);
    expect(searchCountries('zzz')).toEqual([]);
  });
});

describe('phone', () => {
  it('builds E.164', () => {
    expect(toE164(INDIA, '9876543210')).toBe('+919876543210');
    expect(toE164(GB, '07911123456')).toBe('+447911123456');
  });

  it('validates Indian mobiles exactly and others by length', () => {
    expect(isValidMobile(INDIA, '9876543210')).toBe(true);
    expect(isValidMobile(INDIA, '5123456789')).toBe(false);
    expect(isValidMobile(INDIA, '987654321')).toBe(false);
    expect(isValidMobile(US, '4155552671')).toBe(true);
    expect(isValidMobile(US, '415')).toBe(false);
    expect(isValidMobile(US, '1'.repeat(15))).toBe(false);
  });

  it('takes pasted and autofilled numbers with a country code', () => {
    expect(parseTyped('98765 43210', INDIA)).toEqual({ country: INDIA, digits: '9876543210' });
    expect(parseTyped('+91 98765 43210', INDIA)).toEqual({ country: INDIA, digits: '9876543210' });
    expect(parseTyped('919876543210', INDIA)).toEqual({ country: INDIA, digits: '9876543210' });
    expect(parseTyped('09876543210', INDIA)).toEqual({ country: INDIA, digits: '9876543210' });
    expect(parseTyped('+447911123456', INDIA)).toEqual({ country: GB, digits: '7911123456' });
    expect(parseTyped('+1 415 555 2671', GB)).toEqual({ country: US, digits: '4155552671' });
    expect(parseTyped('98765432109999', INDIA).digits).toBe('9876543210');
  });

  it('shows stored numbers', () => {
    expect(formatNational(INDIA, '9876543210')).toBe('98765 43210');
    expect(displayPhone('9876543210')).toBe('+91 98765 43210');
    expect(displayPhone('+447911123456')).toBe('+44 7911123456');
  });
});
