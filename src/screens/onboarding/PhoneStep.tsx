import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { authErrorMessage } from '@/services/authErrors';
import { signInWithApple, signInWithGoogle, sendOtp, socialSignInAvailable } from '@/services/auth';
import { formatMobile, isValidIndianMobile, useOnboarding } from '@/state/onboarding';
import { fontFamily, ob } from '@/theme';
import { BackButton, CtaRow, PressScale, Progress, Screen, Sub, T, Title } from './kit';

/** Multicolour Google "G" (brand mark). */
function GoogleG() {
  return (
    <Svg width={22} height={22} viewBox="0 0 48 48">
      <Path fill={ob.google.yellow} d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <Path fill={ob.google.red} d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill={ob.google.green} d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill={ob.google.blue} d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}

/**
 * Google / Apple are not wired to mm-users yet: in API mode the buttons stay visible but dimmed and
 * announced as disabled. They still take the press (Pressable `disabled` would swallow it) so we can
 * say "coming soon".
 */
const socialA11y = socialSignInAvailable
  ? {}
  : { accessibilityState: { disabled: true }, accessibilityHint: 'Coming soon' };

/** Step 1 of 2: Indian mobile number → OTP. Google / Apple skip straight to About you. */
export function PhoneStep() {
  const { phone, set, showToast } = useOnboarding();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  useEffect(() => {
    if (returnTo) set({ returnTo });
  }, [returnTo, set]);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = isValidIndianMobile(phone);
  const invalid = phone.length === 10 && !valid;

  const getOtp = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await sendOtp(phone);
      router.push('/onboarding/otp');
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: 'google' | 'apple') => {
    if (!socialSignInAvailable) {
      showToast('Google and Apple sign-in are coming soon');
      return;
    }
    const res = await (provider === 'google' ? signInWithGoogle() : signInWithApple());
    if (res.name) set({ name: res.name });
    router.push('/onboarding/about');
  };

  return (
    <Screen
      header={
        <View style={styles.head}>
          <BackButton />
          <Progress filled={1} />
        </View>
      }
      footer={
        <>
          <CtaRow label="Get OTP" onPress={getOtp} disabled={!valid || busy} />
          <View style={styles.divider}>
            <View style={styles.line} />
            <T size={11} w={800} em={0.32} color={ob.white60}>
              OR CONTINUE WITH
            </T>
            <View style={styles.line} />
          </View>
          <View style={styles.socialRow}>
            <PressScale scale={0.97} onPress={() => social('google')} accessibilityRole="button" accessibilityLabel="Continue with Google" {...socialA11y} wrapStyle={[styles.flex, !socialSignInAvailable && styles.soon]} style={styles.social}>
              <GoogleG />
              <T size={15} w={700} color={ob.ink}>
                Google
              </T>
            </PressScale>
            <PressScale scale={0.97} onPress={() => social('apple')} accessibilityRole="button" accessibilityLabel="Continue with Apple" {...socialA11y} wrapStyle={[styles.flex, !socialSignInAvailable && styles.soon]} style={styles.social}>
              <Ionicons name="logo-apple" size={22} color={ob.black} />
              <T size={15} w={700} color={ob.ink}>
                Apple
              </T>
            </PressScale>
          </View>
          <T size={11.5} color={ob.white50} align="center" lh={16}>
            By continuing you agree to our Terms and Privacy Policy
          </T>
        </>
      }
    >
      <Title>{"What's your\nmobile number?"}</Title>
      <Sub>{"We'll send a 4-digit OTP to verify it"}</Sub>

      <View style={[styles.field, { borderBottomColor: focused ? ob.lime : ob.white30 }]}>
        <T size={28} w={700} color={ob.white55}>
          +91
        </T>
        <TextInput
          value={formatMobile(phone)}
          onChangeText={(v) => set({ phone: v.replace(/\D/g, '').slice(0, 10) })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={getOtp}
          placeholder="00000 00000"
          placeholderTextColor={ob.white22}
          keyboardType="number-pad"
          textContentType="telephoneNumber"
          autoComplete="tel-national"
          maxLength={11}
          autoFocus
          selectionColor={ob.lime}
          accessibilityLabel="Mobile number"
          style={styles.input}
        />
      </View>
      {invalid && (
        <T size={13} w={600} color={ob.lime} style={styles.error} accessibilityLiveRegion="polite">
          Enter a valid Indian mobile number
        </T>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 18 },
  flex: { flex: 1 },
  soon: { opacity: 0.5 },
  field: { marginTop: 40, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2.5, paddingBottom: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, fontFamily: fontFamily.bodyHeavy, fontSize: 30, letterSpacing: 1.2, color: ob.white, paddingVertical: 4 },
  error: { marginTop: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: ob.white20 },
  socialRow: { flexDirection: 'row', gap: 12 },
  social: { flex: 1, height: 56, borderRadius: 16, backgroundColor: ob.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
