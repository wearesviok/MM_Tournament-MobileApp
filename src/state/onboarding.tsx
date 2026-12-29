import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { INDIA, type Country } from '@/data/countries';
import type { Dob, Gender, ProfileSport, VerifyOutcome } from '@/services/auth.model';

export type OnboardingState = {
  country: Country; // of the mobile number
  phone: string; // digits only, without the country code
  name: string;
  dob: Dob;
  gender: Gender | null;
  sports: ProfileSport[];
  isGuest: boolean;
  /** Set when a guest was sent here to sign in: Done returns to this path. */
  returnTo?: string;
};

type Ctx = OnboardingState & {
  set: (patch: Partial<OnboardingState>) => void;
  toast: string | null;
  showToast: (msg: string) => void;
};

export const INITIAL: OnboardingState = { country: INDIA, phone: '', name: '', dob: { dd: '', mm: '', yyyy: '' }, gender: null, sports: [], isGuest: false };

const OnboardingCtx = createContext<Ctx | null>(null);

/** One store for the whole onboarding flow (Welcome → Done). Lives in the onboarding layout. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OnboardingState>(INITIAL);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((patch: Partial<OnboardingState>) => setState((p) => ({ ...p, ...patch })), []);
  const showToast = useCallback((msg: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(msg);
    timer.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const value = useMemo<Ctx>(() => ({ ...state, set, toast, showToast }), [state, set, toast, showToast]);
  return <OnboardingCtx.Provider value={value}>{children}</OnboardingCtx.Provider>;
}

export function useOnboarding(): Ctx {
  const c = useContext(OnboardingCtx);
  if (!c) throw new Error('useOnboarding must be used inside <OnboardingProvider>');
  return c;
}

/** Age in whole years for a valid DOB (year 1940–2020), else null. */
export function ageFromDob({ dd, mm, yyyy }: Dob, now = new Date()): number | null {
  if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return null;
  const d = Number(dd);
  const m = Number(mm);
  const y = Number(yyyy);
  if (y < 1940 || y > 2020 || m < 1 || m > 12 || d < 1) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d)) age -= 1;
  return age;
}

/** 60 → "1:00", 5 → "0:05". */
export const countdownText = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** After a successful OTP: a finished profile goes straight to Done, anything else to the invite code and then About you. */
export function nextRouteAfterVerify(o: Extract<VerifyOutcome, { ok: true }>): '/onboarding/done' | '/onboarding/invite' {
  return o.profileComplete ? '/onboarding/done' : '/onboarding/invite';
}
