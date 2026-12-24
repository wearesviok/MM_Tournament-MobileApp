import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GuestWall } from '@/components/GuestWall';
import { ChallengeBridge } from '@/components/ChallengeBridge';
import { NotificationBridge } from '@/components/NotificationBridge';
import { MiniPlayer } from '@/screens/highlights/MiniPlayer';
import { useTrackLastScreen } from '@/services/support';
import { FontsReadyContext, FontsSettledContext } from '@/state/fontsReady';
import { guestCanOpen } from '@/state/guestPages';
import { JoinProvider } from '@/state/join';
import { LoginGateProvider } from '@/state/loginGate';
import { SessionProvider } from '@/state/session';
import { RazorpayHost } from '@/components/RazorpayHost';
import { ToastProvider } from '@/state/toast';
import { colors, fontAssets, ob } from '@/theme';

// Keep the native blue splash up until the animated splash has laid out
// (it calls hideAsync), so there is never a white flash between them.
NativeSplash.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useTrackLastScreen();
  const [loaded, error] = useFonts(fontAssets);
  // Font loading must never block the app: treat failure as "ready" with system fonts.
  const fontsSettled = loaded || !!error;

  return (
    <GestureHandlerRootView style={styles.root}>
    <SafeAreaProvider>
      <FontsReadyContext.Provider value={loaded}>
        <FontsSettledContext.Provider value={fontsSettled}>
          <SessionProvider>
            <ToastProvider>
            <JoinProvider>
            <LoginGateProvider>
              <NotificationBridge />
              <ChallengeBridge />
              <Stack
                screenLayout={({ route, children }) => <GuestWall open={guestCanOpen(route.name)}>{children}</GuestWall>}
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                  animation: 'slide_from_right',
                  animationDuration: 450,
                }}
              >
                <Stack.Screen name="index" options={{ animation: 'none', contentStyle: { backgroundColor: ob.blue } }} />
                {/* Splash hands over to Welcome with no slide (same blue). */}
                <Stack.Screen name="onboarding" options={{ animation: 'none', gestureEnabled: false, contentStyle: { backgroundColor: ob.blue } }} />
                <Stack.Screen name="(tabs)" options={{ animation: 'none', gestureEnabled: false }} />
                <Stack.Screen name="highlights/watch" options={{ animation: 'fade', animationDuration: 200 }} />
                <Stack.Screen name="tournament/map" options={{ animation: 'fade' }} />
                <Stack.Screen name="registered/[id]" options={{ gestureEnabled: false, contentStyle: { backgroundColor: ob.blue } }} />
              </Stack>
              <MiniPlayer />
            </LoginGateProvider>
            </JoinProvider>
              <RazorpayHost />
            </ToastProvider>
          </SessionProvider>
        </FontsSettledContext.Provider>
      </FontsReadyContext.Provider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
