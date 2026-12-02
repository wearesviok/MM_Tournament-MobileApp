import { router } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { SplashScreen } from '@/screens/SplashScreen';
import { useFontsSettled } from '@/state/fontsReady';
import { useSession } from '@/state/session';

/** DESIGN PREVIEW ONLY: `/?splashHold` on web simulates a slow load (holds until the 6 s cap). */
const forceHold = Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('splashHold');

/** Route "/": the animated splash, then Welcome (first launch) or Home. */
export default function SplashRoute() {
  const fontsSettled = useFontsSettled();
  const { hydrated, hasOnboarded } = useSession();

  const onFinish = useCallback(() => {
    router.replace(hasOnboarded ? '/(tabs)' : '/welcome');
  }, [hasOnboarded]);

  return <SplashScreen appReady={!forceHold && fontsSettled && hydrated} onFinish={onFinish} />;
}
