import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Area, Role, Sport } from '@/data/types';
import { currentPhotoUri } from '@/services/photoFiles';
import type { Dob, Gender, ProfileSport } from '@/services/auth';
import { savedAfterLogout } from './savedLogin';

/** English only for now. Add 'ml' (and src/i18n/ml.ts) later. */
export type Lang = 'en';

/** Fake signed-in user (design preview). Phase 2: from the auth provider. */
export type MockUser = {
  id: string; // MM-XXXXXX
  name: string;
  role: Role;
  verified: boolean;
  sports: { sport: Sport; position?: string }[];
  /** Profile photo URL, when the user has one (shown in the dock). */
  photo?: string;
  /** Set when the player chose a built-in avatar (`photo` then holds its picture) or initials on a colour, or when `photo` has no background. */
  avatar?: { kind: 'art'; id: string } | { kind: 'initials'; color: string } | { kind: 'cutout'; /** The whole body: nothing is cut off by the circle. */ whole?: boolean };
  /** From onboarding (About you + Pick your sports). */
  phone?: string;
  dob?: Dob;
  gender?: Gender;
  skills?: ProfileSport[];
};

type Persisted = {
  hasOnboarded: boolean;
  mode: 'guest' | 'registered';
  user: MockUser | null;
  /** Player who logged out and chose to keep their login on this phone (one-tap log in). */
  saved: MockUser | null;
  lang: Lang;
  area: Area;
};

type Session = Persisted & {
  hydrated: boolean;
  isGuest: boolean;
  finishOnboarding: (mode: 'guest' | 'registered') => void;
  signInMock: (user?: Partial<MockUser>) => void;
  /** Onboarding finished as a registered player: store the profile and open Home on next launch. */
  completeProfile: (user: MockUser) => void;
  /** Back to the splash and onboarding. `save` keeps this login on the phone for next time. */
  logOut: (save: boolean) => void;
  /** One tap: back in as the saved player, with their profile. */
  logInSaved: () => void;
  forgetSaved: () => void;
  /** Forget everything (as on a fresh install): next launch shows the splash + onboarding again. */
  resetOnboarding: () => void;
  setArea: (area: Area) => void;
};

const STORAGE_KEY = 'mm.session.v1';

const DEFAULTS: Persisted = {
  hasOnboarded: false,
  mode: 'guest',
  user: null,
  saved: null,
  lang: 'en',
  area: 'Kakkanad',
};

export const DEMO_USER: MockUser = {
  id: 'MM-482913',
  name: 'Arun Thomas',
  role: 'athlete',
  verified: true,
  sports: [
    { sport: 'cricket', position: 'Opening batter' },
    { sport: 'football', position: 'Right winger' },
  ],
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    // Never block the app on storage: fall back to defaults after 1.5s or on error.
    const timeout = setTimeout(() => alive && setHydrated(true), 1500);
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const saved = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Persisted>), lang: 'en' as const };
        if (saved.user?.photo) saved.user = { ...saved.user, photo: currentPhotoUri(saved.user.photo) };
        if (saved.saved?.photo) saved.saved = { ...saved.saved, photo: currentPhotoUri(saved.saved.photo) };
        setState(saved);
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeout);
        if (alive) setHydrated(true);
      });
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, []);

  const update = useCallback((patch: Partial<Persisted>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<Session>(
    () => ({
      ...state,
      hydrated,
      isGuest: state.mode !== 'registered',
      finishOnboarding: (mode) => update({ hasOnboarded: true, mode }),
      signInMock: (user) => update({ hasOnboarded: true, mode: 'registered', user: { ...DEMO_USER, ...user } }),
      completeProfile: (user) => update({ hasOnboarded: true, mode: 'registered', user }),
      logOut: (save) => update({ hasOnboarded: false, mode: 'guest', user: null, saved: savedAfterLogout(state.saved, state.user, save) }),
      logInSaved: () => state.saved && update({ hasOnboarded: true, mode: 'registered', user: state.saved }),
      forgetSaved: () => update({ saved: null }),
      resetOnboarding: () => update({ hasOnboarded: false, mode: 'guest', user: null, saved: null }),
      setArea: (area) => update({ area }),
    }),
    [state, hydrated, update],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}
