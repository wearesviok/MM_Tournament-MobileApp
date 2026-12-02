import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FontsReadyContext, FontsSettledContext } from '@/state/fontsReady';
import { LoginGateProvider } from '@/state/loginGate';
import { SessionProvider } from '@/state/session';
import { colors, fontAssets } from '@/theme';

// Keep the native navy splash up until the animated splash has laid out
// (it calls hideAsync), so there is never a white flash between them.
NativeSplash.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);
  // Font loading must never block the app: treat failure as "ready" with system fonts.
  const [fontsSettled, setFontsSettled] = useState(false);
  useEffect(() => {
    if (loaded || error) setFontsSettled(true);
  }, [loaded, error]);

  return (
    <SafeAreaProvider>
      <FontsReadyContext.Provider value={loaded}>
        <FontsSettledContext.Provider value={fontsSettled}>
          <SessionProvider>
            <LoginGateProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen name="index" options={{ animation: 'none', contentStyle: { backgroundColor: colors.navy } }} />
                <Stack.Screen name="welcome" options={{ animation: 'none', gestureEnabled: false }} />
                <Stack.Screen name="(tabs)" options={{ animation: 'none', gestureEnabled: false }} />
                <Stack.Screen name="auth" options={{ presentation: 'modal' }} />
              </Stack>
            </LoginGateProvider>
          </SessionProvider>
        </FontsSettledContext.Provider>
      </FontsReadyContext.Provider>
    </SafeAreaProvider>
  );
}
