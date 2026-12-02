import { router } from 'expo-router';
import { useCallback } from 'react';
import { SplashScreen } from '@/screens/SplashScreen';
import { useFontsSettled } from '@/state/fontsReady';
import { useSession } from '@/state/session';

/** Route "/": the animated splash, then Welcome (first launch) or Home. */
export default function SplashRoute() {
  const fontsSettled = useFontsSettled();
  const { hydrated, hasOnboarded } = useSession();

  const onFinish = useCallback(() => {
    router.replace(hasOnboarded ? '/(tabs)' : '/welcome');
  }, [hasOnboarded]);

  return <SplashScreen appReady={fontsSettled && hydrated} onFinish={onFinish} />;
}
