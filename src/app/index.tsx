import { Redirect, router } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { PillSplash } from '@/screens/onboarding/PillSplash';
import { useFontsSettled } from '@/state/fontsReady';
import { useSession } from '@/state/session';
import { ob } from '@/theme';

const hideNative = () => NativeSplash.hideAsync().catch(() => {});

/**
 * Route "/": players who finished onboarding go straight to Home. Everyone
 * else gets the swipe-up splash, which opens into the onboarding flow.
 */
export default function SplashRoute() {
  const fontsSettled = useFontsSettled();
  const { hydrated, hasOnboarded } = useSession();
  const ready = fontsSettled && hydrated;

  useEffect(() => {
    if (ready && hasOnboarded) hideNative();
  }, [ready, hasOnboarded]);

  const onOpen = useCallback(() => router.replace('/onboarding'), []);

  // Same blue as the native splash while fonts / storage load.
  if (!ready) return <View style={styles.hold} />;
  if (hasOnboarded) return <Redirect href="/(tabs)" />;
  return <PillSplash onOpen={onOpen} onLayout={hideNative} />;
}

const styles = StyleSheet.create({
  hold: { flex: 1, backgroundColor: ob.blue },
});
