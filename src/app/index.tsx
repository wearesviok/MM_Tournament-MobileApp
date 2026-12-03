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
 * Route "/": players who finished onboarding go straight to Home. Everyone
 * else gets the swipe-up splash, which opens into the onboarding flow.
 */
export default function SplashRoute() {
  const fontsSettled = useFontsSettled();
  const { hydrated, hasOnboarded, resetOnboarding } = useSession();
  const ready = fontsSettled && hydrated;

  useEffect(() => {
    if (replay && hydrated && hasOnboarded) resetOnboarding();
  }, [hydrated, hasOnboarded, resetOnboarding]);

  useEffect(() => {
    if (ready && hasOnboarded) hideNative();
  }, [ready, hasOnboarded]);

  const onOpen = useCallback(() => router.replace('/onboarding'), []);

  // Same blue as the native splash while fonts / storage load.
  if (!ready) return <View style={styles.hold} />;
  if (hasOnboarded && replay) return <View style={styles.hold} />; // resetting, splash next
  if (hasOnboarded) return <Redirect href="/(tabs)" />;
  return <PillSplash onOpen={onOpen} onLayout={hideNative} />;
}

const styles = StyleSheet.create({
  hold: { flex: 1, backgroundColor: ob.blue },
});
