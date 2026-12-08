import { Redirect, router } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { useCallback, useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { PillSplash } from '@/screens/onboarding/PillSplash';
import { useFontsSettled } from '@/state/fontsReady';
import { useSession } from '@/state/session';
import { ob } from '@/theme';

const hideNative = () => NativeSplash.hideAsync().catch(() => {});

/** DESIGN PREVIEW (web, dev only): open `/?onboarding` to wipe the saved session and replay splash + onboarding. */
const replay = __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('onboarding');

/**
 * Route "/" (app launch): signed-in players go straight to Home. Guests (and
 * anyone not signed in) get the swipe-up splash + onboarding on every launch,
 * even if they finished onboarding as a guest before (owner decision, Dec 2026).
 */
export default function SplashRoute() {
  const fontsSettled = useFontsSettled();
  const { hydrated, hasOnboarded: onboarded, mode, resetOnboarding } = useSession();
  // Only a registered (signed-in) session skips the splash; guests always see it.
  const hasOnboarded = onboarded && mode === 'registered';
  const ready = fontsSettled && hydrated;

  useEffect(() => {
    if (replay && hydrated && onboarded) resetOnboarding();
  }, [hydrated, onboarded, resetOnboarding]);

  useEffect(() => {
    if (ready && hasOnboarded) hideNative();
  }, [ready, hasOnboarded]);

  const onOpen = useCallback(() => router.replace('/onboarding'), []);

  // Same blue as the native splash while fonts / storage load.
  if (!ready) return <View style={styles.hold} />;
  if (onboarded && replay) return <View style={styles.hold} />; // resetting, splash next
  if (hasOnboarded) return <Redirect href="/(tabs)" />;
  return <PillSplash onOpen={onOpen} onLayout={hideNative} />;
}

const styles = StyleSheet.create({
  hold: { flex: 1, backgroundColor: ob.blue },
});
