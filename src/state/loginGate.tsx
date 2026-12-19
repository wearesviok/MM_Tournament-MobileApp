import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { en } from '@/i18n/en';
import { colors, shadow, spacing } from '@/theme';
import { setAccountGate } from './accountGate';
import { firstNameOf } from './savedLogin';
import { useSession } from './session';

/** Every login-required action. Copy lives in i18n `gate.<action>`. */
export type GateAction = keyof typeof en.gate;

type Gate = {
  /**
   * Run `onAllowed` if signed in. Otherwise show the contextual Login Required
   * sheet, remember `onAllowed` as the pending intent, and RESUME it once the
   * user has signed in (after returning to the screen they started from).
   */
  requireAuth: (action: GateAction, onAllowed?: () => void) => void;
  /** A new account starts on Home (owner's rule, Dec 2026): what the guest had tapped is not resumed. */
  dropPending: () => void;
};

const Ctx = createContext<Gate | null>(null);

const ICON: Record<GateAction, keyof typeof Ionicons.glyphMap> = {
  joinTournament: 'trophy',
  follow: 'notifications',
  save: 'bookmark',
  like: 'heart',
  bookGround: 'calendar',
  createTeam: 'people',
  passport: 'id-card',
  joinGame: 'flash',
  talentId: 'sparkles',
  liveScoring: 'stopwatch',
  dashboard: 'grid',
  createTournament: 'clipboard',
  sendChallenge: 'flash',
  joinGroup: 'people-circle',
  squad: 'shield',
  account: 'person-circle',
  highlights: 'play-circle',
  comment: 'chatbubble-ellipses',
};

/** Home, from any tab or a page opened over the tabs. (dismissTo alone leaves another tab open.) */
const openHome = () => {
  if (router.canDismiss()) router.dismissAll();
  router.navigate('/(tabs)');
};

export function LoginGateProvider({ children }: { children: ReactNode }) {
  const { isGuest, saved, logInSaved } = useSession();
  const { t } = useT();
  const pathname = usePathname();
  const [action, setAction] = useState<GateAction | null>(null);
  const [visible, setVisible] = useState(false);
  /** Logging in with the saved login: running, and whether the last try found no connection. */
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const returnTo = useRef('/');
  /** Intended action to resume after a successful sign-in. */
  const pending = useRef<(() => void) | null>(null);

  // Resume the intended action once the guest becomes signed in.
  // Wait until the user is back on the page they started from (sign-in runs in
  // the onboarding flow, which ends with a "You're in" screen).
  useEffect(() => {
    if (isGuest || !pending.current || pathname !== returnTo.current) return;
    const run = pending.current;
    pending.current = null;
    const id = setTimeout(run, 400);
    return () => clearTimeout(id);
  }, [isGuest, pathname]);

  const requireAuth = useCallback(
    (a: GateAction, onAllowed?: () => void) => {
      if (!isGuest) {
        onAllowed?.();
        return;
      }
      returnTo.current = pathname;
      pending.current = onAllowed ?? null;
      setAction(a);
      setOffline(false);
      setVisible(true);
    },
    [isGuest, pathname],
  );

  useEffect(() => {
    setAccountGate(requireAuth);
    return () => setAccountGate(null);
  }, [requireAuth]);

  const dropPending = useCallback(() => {
    pending.current = null;
  }, []);

  // Sign in: number and code only, then back here. Create account goes on to the profile, then opens Home.
  // `useSaved` fills in the number of the login kept on this phone.
  const go = ({ signIn = false, useSaved = false } = {}) => {
    setVisible(false);
    router.push({ pathname: '/onboarding/phone', params: { returnTo: returnTo.current, ...(signIn && { signIn: '1' }), ...(useSaved && { useSaved: '1' }) } });
  };

  // The saved player is back in one tap, without a code, and always lands on Home (the effect above opens it).
  const goSaved = async () => {
    const tapped = pending.current;
    pending.current = openHome;
    setBusy(true);
    setOffline(false);
    try {
      if (await logInSaved()) setVisible(false);
      else go({ signIn: true, useSaved: true }); // the login has ended: their number is filled in and a code is sent
    } catch {
      pending.current = tapped; // still a guest: another account resumes what they tapped
      setOffline(true);
    } finally {
      setBusy(false);
    }
  };

  const value = useMemo(() => ({ requireAuth, dropPending }), [requireAuth, dropPending]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <BottomSheet visible={visible} onClose={() => {
          pending.current = null;
          setVisible(false);
        }}
        hideClose accessibilityLabel={action ? t(`gate.${action}.title`) : undefined}>
        {action && (
          <View style={styles.body}>
            <View style={styles.icon}>
              <Ionicons name={ICON[action]} size={28} color={colors.lime} />
            </View>
            <Text variant="displayM" align="center" accessibilityRole="header">
              {t(`gate.${action}.title`)}
            </Text>
            <Text variant="body" color="textSecondary" align="center" style={styles.copy}>
              {saved ? t('savedLogin.body') : t(`gate.${action}.body`)}
            </Text>
            <View style={styles.actions}>
              {saved ? (
                <>
                  <PressableScale onPress={goSaved} disabled={busy} accessibilityRole="button" accessibilityLabel={t('savedLogin.continueAs', { name: saved.name })} accessibilityState={{ busy, disabled: busy }} style={styles.saved}>
                    <MyAvatar user={saved} size={52} />
                    <View style={styles.who}>
                      <Text variant="button" color="onLime" numberOfLines={1}>
                        {t('savedLogin.continueAs', { name: firstNameOf(saved.name) })}
                      </Text>
                      <Text variant="caption" color="onLime" numberOfLines={1}>
                        {saved.id}
                      </Text>
                    </View>
                    <View style={styles.arrow}>{busy ? <ActivityIndicator color={colors.lime} /> : <Ionicons name="arrow-forward" size={20} color={colors.lime} />}</View>
                  </PressableScale>
                  {offline && (
                    <Text variant="caption" align="center" accessibilityRole="alert">
                      {t('savedLogin.offline')}
                    </Text>
                  )}
                  <Button label={t('savedLogin.another')} onPress={() => go({ signIn: true })} variant="secondary" fullWidth />
                </>
              ) : (
                <>
                  <Button label={t('auth.createAccount')} onPress={() => go()} fullWidth />
                  <Button label={t('auth.signIn')} onPress={() => go({ signIn: true })} variant="secondary" fullWidth />
                </>
              )}
              <Button
                label={t('auth.continueGuest')}
                onPress={() => {
                  pending.current = null;
                  setVisible(false);
                }}
                variant="ghost"
                style={styles.ghost}
              />
            </View>
          </View>
        )}
      </BottomSheet>
    </Ctx.Provider>
  );
}

export function useLoginGate(): Gate {
  const g = useContext(Ctx);
  if (!g) throw new Error('useLoginGate must be used inside <LoginGateProvider>');
  return g;
}

/** Opens a tournament's details. Guests get the sign-in sheet first; a shared link still opens the page directly. */
export function useOpenTournament(): (id: string) => void {
  const { requireAuth } = useLoginGate();
  return useCallback((id: string) => requireAuth('joinTournament', () => router.push({ pathname: '/tournament/[id]', params: { id } })), [requireAuth]);
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  copy: { maxWidth: 340, marginBottom: spacing.md },
  actions: { alignSelf: 'stretch', gap: spacing.md },
  saved: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 72, borderRadius: 36, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, backgroundColor: colors.lime, boxShadow: shadow.limeGlow },
  who: { flex: 1, minWidth: 0 },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  ghost: { alignSelf: 'center' },
});
