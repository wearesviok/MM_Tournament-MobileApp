import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setAuthLostHandler } from '@/api/client';
import type { Area } from '@/data/types';
import * as auth from '@/services/auth';
import type { ProfileSport, SessionUser } from '@/services/auth.model';
import { loadLook, saveLook } from '@/services/look';
import { meFailureKeepsSession } from './sessionRules';
import { currentPhotoUri } from '@/services/photoFiles';
import { savedTokenStore } from '@/api/tokens';
import { savedAfterLogout, type SavedLogin } from './savedLogin';

/** English only for now. Add 'ml' (and src/i18n/ml.ts) later. */
export type Lang = 'en';

type State = {
  hasOnboarded: boolean;
  mode: 'guest' | 'registered';
  /** Null for guests, and while a signed-in player's profile is still loading (or the phone is offline). */
  user: SessionUser | null;
  /** Player who logged out and chose to keep their login on this phone. Who they are; the login itself is in secure storage. */
  saved: SavedLogin | null;
  lang: Lang;
  area: Area;
};

type Session = State & {
  hydrated: boolean;
  isGuest: boolean;
  finishOnboarding: (mode: 'guest' | 'registered') => void;
  /** OTP verified: the player is signed in; onboarding counts as done only when the profile is complete. */
  signIn: (user: SessionUser, profileComplete: boolean) => void;
  /** Onboarding finished as a registered player: open Home on next launch. */
  completeProfile: (user: SessionUser) => void;
  /** Replace the player's sports + levels (PUT /me/interests). */
  updateSkills: (skills: ProfileSport[]) => Promise<void>;
  /** Sign out, back to the splash and onboarding. `save` keeps the login on this phone for next time; else the server ends it. */
  logOut: (save: boolean) => void;
  /** One tap: back in as the saved player. False when their login has ended and a code is needed. Throws when offline. */
  logInSaved: () => Promise<boolean>;
  forgetSaved: () => void;
  /** Sign out on the server and forget everything: next launch shows the splash + onboarding again. */
  resetOnboarding: () => Promise<void>;
  setArea: (area: Area) => void;
};

const STORAGE_KEY = 'mm.session.v1';

const DEFAULTS: State = {
  hasOnboarded: false,
  mode: 'guest',
  user: null,
  saved: null,
  lang: 'en',
  area: 'Kakkanad',
};

/** Only these are kept in AsyncStorage: who is signed in comes from the token store and GET /me. */
type Stored = Partial<Pick<State, 'hasOnboarded' | 'saved' | 'lang' | 'area'>>;
const toStored = (s: State): Stored => ({ hasOnboarded: s.hasOnboarded, saved: s.saved, lang: s.lang, area: s.area });

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    // Never block the app on storage: fall back to defaults after 1.5s or on error.
    const timeout = setTimeout(() => alive && setHydrated(true), 1500);
    const toGuest = () => {
      auth.logout().catch(() => {}); // the stored tokens are no good: clear them
      if (alive) setState((p) => ({ ...p, mode: 'guest', user: null }));
    };
    (async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      let stored: Stored = {};
      try {
        stored = raw ? (JSON.parse(raw) as Stored) : {};
      } catch {
        /* unreadable: start fresh */
      }
      const signedIn = await auth.hasStoredSession().catch(() => false);
      // The Welcome back card opens the account in one tap, so it is shown only while its login is still on this phone.
      if (stored.saved && !(await savedTokenStore.load().catch(() => null))) delete stored.saved;
      if (!alive) return;
      setState({
        ...DEFAULTS,
        ...(stored.hasOnboarded !== undefined && { hasOnboarded: stored.hasOnboarded }),
        ...(stored.area !== undefined && { area: stored.area }),
        ...(stored.saved && { saved: { ...stored.saved, ...(stored.saved.photo && { photo: currentPhotoUri(stored.saved.photo) }) } }),
        mode: signedIn ? 'registered' : 'guest',
      });
      clearTimeout(timeout);
      setHydrated(true);
      if (!signedIn) return;
      // Background: the player stays signed in (user: null) while offline / on a 5xx or 429; a lost session drops to guest.
      try {
        const user = await auth.fetchMe();
        if (!user) toGuest();
        else {
          const look = await loadLook(user.id);
          if (alive) setState((p) => (p.mode === 'registered' ? { ...p, user: { ...user, ...look } } : p));
        }
      } catch (e) {
        if (!meFailureKeepsSession(e)) toGuest();
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, []);

  const update = useCallback((patch: Partial<State>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toStored(next))).catch(() => {});
      return next;
    });
  }, []);

  // A refresh that fails for good (revoked / expired refresh token): back to guest.
  useEffect(() => {
    setAuthLostHandler(() => setState((p) => ({ ...p, mode: 'guest', user: null })));
    return () => setAuthLostHandler(() => {});
  }, []);

  const value = useMemo<Session>(
    () => ({
      ...state,
      hydrated,
      isGuest: state.mode !== 'registered',
      finishOnboarding: (mode) => {
        // "Continue as guest" after an unfinished sign-in: drop those tokens, or the next launch would be signed in.
        if (mode === 'guest') {
          auth.hasStoredSession().then((has) => (has ? auth.logout() : undefined)).catch(() => {});
        }
        update({ hasOnboarded: true, mode, ...(mode === 'guest' && { user: null }) });
      },
      signIn: (user, profileComplete) => {
        update({ mode: 'registered', user, hasOnboarded: profileComplete });
        loadLook(user.id).then((look) => setState((p) => (p.user?.id === user.id ? { ...p, user: { ...p.user, ...look } } : p)));
      },
      completeProfile: (user) => {
        saveLook(user);
        update({ hasOnboarded: true, mode: 'registered', user });
      },
      updateSkills: async (skills) => {
        const user = await auth.updateSkills(skills);
        update({ user: { ...user, ...(await loadLook(user.id)) } });
      },
      logOut: (save) => {
        const saved = savedAfterLogout(state.saved, state.user, save);
        update({ hasOnboarded: false, mode: 'guest', user: null, saved });
        if (save && state.user) {
          auth.logoutKeepingLogin().catch(() => {});
          return;
        }
        if (!saved) auth.forgetSavedLogin().catch(() => {});
        auth.logout().catch(() => {}); // revokes the login on the server and clears the tokens, also when offline
      },
      logInSaved: async () => {
        const user = await auth.continueSavedLogin();
        if (!user) return false;
        update({ hasOnboarded: true, mode: 'registered', user: { ...user, ...(await loadLook(user.id)) } });
        return true;
      },
      forgetSaved: () => {
        update({ saved: null });
        auth.forgetSavedLogin().catch(() => {});
      },
      resetOnboarding: async () => {
        await auth.forgetSavedLogin();
        await auth.logout();
        update({ hasOnboarded: false, mode: 'guest', user: null, saved: null });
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
