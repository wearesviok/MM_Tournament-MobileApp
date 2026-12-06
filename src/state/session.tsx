import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setAuthLostHandler } from '@/api/client';
import { USE_MOCKS } from '@/api/config';
import type { Area } from '@/data/types';
import * as auth from '@/services/auth';
import { resetTournamentSession } from '@/services/tournaments';
import type { ProfileSport, SessionUser } from '@/services/auth.model';
import { meFailureKeepsSession } from './sessionRules';

/** English only for now. Add 'ml' (and src/i18n/ml.ts) later. */
export type Lang = 'en';

/** Signed-in user (mock in design preview, backend user in API mode). */
export type MockUser = SessionUser;

type Persisted = {
  hasOnboarded: boolean;
  mode: 'guest' | 'registered';
  user: MockUser | null;
  lang: Lang;
  area: Area;
};

type Session = Persisted & {
  hydrated: boolean;
  isGuest: boolean;
  finishOnboarding: (mode: 'guest' | 'registered') => void;
  signInMock: (user?: Partial<MockUser>) => void;
  /** OTP verified: the player is signed in; onboarding counts as done only when the profile is complete. */
  signIn: (user: SessionUser, profileComplete: boolean) => void;
  /** Onboarding finished as a registered player: store the profile and open Home on next launch. */
  completeProfile: (user: MockUser) => void;
  /** Replace the player's sports + levels (mock: local; API: PUT /me/interests). */
  updateSkills: (skills: ProfileSport[]) => Promise<void>;
  signOut: () => Promise<void>;
  /** Forget everything (as on a fresh install): next launch shows the splash + onboarding again. */
  resetOnboarding: () => Promise<void>;
  setArea: (area: Area) => void;
};

const STORAGE_KEY = 'mm.session.v1';

const DEFAULTS: Persisted = {
  hasOnboarded: false,
  mode: 'guest',
  user: null,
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

/** What goes to AsyncStorage. In API mode the user + mode come from the token store and GET /me, never from storage. */
function toStored(p: Persisted): Partial<Persisted> {
  if (USE_MOCKS) return p;
  return { hasOnboarded: p.hasOnboarded, lang: p.lang, area: p.area };
}

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    // Never block the app on storage: fall back to defaults after 1.5s or on error.
    const timeout = setTimeout(() => alive && setHydrated(true), 1500);
    AsyncStorage.getItem(STORAGE_KEY)
      .then(async (raw) => {
        const stored = raw ? (JSON.parse(raw) as Partial<Persisted>) : {};
        if (USE_MOCKS) {
          if (alive && raw) setState({ ...DEFAULTS, ...stored, lang: 'en' });
          return;
        }
        const { hasOnboarded, area } = stored;
        const signedIn = await auth.hasStoredSession().catch(() => false);
        if (!alive) return;
        setState({
          ...DEFAULTS,
          ...(hasOnboarded !== undefined && { hasOnboarded }),
          ...(area !== undefined && { area }),
          lang: 'en',
          mode: signedIn ? 'registered' : 'guest',
        });
        if (signedIn) {
          // Background: the player stays registered (user: null) while offline / on a 5xx or 429; a lost session drops to guest.
          auth
            .fetchMe()
            .then((user) => {
              if (user) {
                if (alive) setState((p) => ({ ...p, user }));
                return;
              }
              auth.logout().catch(() => {}); // no profile: drop the tokens too, so requests don't carry them as "guest"
              if (alive) setState((p) => ({ ...p, mode: 'guest', user: null }));
            })
            .catch((e) => {
              if (meFailureKeepsSession(e)) return;
              auth.logout().catch(() => {}); // 403/404 etc.: the stored tokens are no good, clear them
              if (alive) setState((p) => ({ ...p, mode: 'guest', user: null }));
            });
        }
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
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toStored(next))).catch(() => {});
      return next;
    });
  }, []);

  // A refresh that fails for good (revoked / expired refresh token): back to guest.
  useEffect(() => {
    setAuthLostHandler(() => {
      resetTournamentSession();
      setState((p) => ({ ...p, mode: 'guest', user: null }));
    });
    return () => setAuthLostHandler(() => {});
  }, []);

  const value = useMemo<Session>(
    () => ({
      ...state,
      hydrated,
      isGuest: state.mode !== 'registered',
      finishOnboarding: (mode) => update({ hasOnboarded: true, mode }),
      signInMock: (user) => update({ hasOnboarded: true, mode: 'registered', user: { ...DEMO_USER, ...user } }),
      signIn: (user, profileComplete) =>
        update({ mode: 'registered', user, ...(profileComplete && { hasOnboarded: true }) }),
      completeProfile: (user) => update({ hasOnboarded: true, mode: 'registered', user }),
      updateSkills: async (skills) => {
        if (USE_MOCKS) {
          if (state.user) update({ hasOnboarded: true, mode: 'registered', user: { ...state.user, skills } });
          return;
        }
        const user = await auth.updateSkills(skills);
        update({ user });
      },
      signOut: async () => {
        if (!USE_MOCKS) await auth.logout();
        resetTournamentSession();
        update({ mode: 'guest', user: null });
      },
      resetOnboarding: async () => {
        if (!USE_MOCKS) await auth.logout();
        resetTournamentSession();
        update({ hasOnboarded: false, mode: 'guest', user: null });
      },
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
