import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Toast } from '@/screens/onboarding/kit';
import { OnboardingProvider } from '@/state/onboarding';
import { ob } from '@/theme';

/** Onboarding stack: Welcome → Phone + OTP (one page) → About you → Sports → Done. Every screen is Maidaan Blue. */
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <View style={styles.root}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: ob.blue },
            animation: 'slide_from_right',
            animationDuration: 450,
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen
            name="done"
            // Straight from "Verified": the same round stays in place, so nothing may slide.
            options={({ route }) => ({ gestureEnabled: false, animation: (route.params as { verified?: string } | undefined)?.verified ? 'none' : 'slide_from_right' })}
          />
        </Stack>
        <Toast />
      </View>
    </OnboardingProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: ob.blue } });
