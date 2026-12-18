import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { flag, INDIA } from '@/data/countries';
import { sendOtp } from '@/services/auth';
import { authErrorMessage } from '@/services/authErrors';
import { formatNational, isValidMobile, parseTyped, toE164 } from '@/services/phone';
import { useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { fontFamily, ob } from '@/theme';
import { CountrySheet } from './CountrySheet';
import { BackButton, CtaRow, PressScale, Progress, Screen, Sub, T, Title } from './kit';

/** Multicolour Google "G" (brand mark). */
function GoogleG() {
  return (
    <Svg width={26} height={26} viewBox="0 0 48 48">
      <Path
        fill={ob.google.yellow}
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <Path fill={ob.google.red} d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill={ob.google.green} d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill={ob.google.blue} d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}

/** Step 1 of 2: country (India unless changed) + mobile number → OTP. Google / Apple are shown but not available yet. */
export function PhoneStep() {
  const { country, phone, set, showToast } = useOnboarding();
  const { saved } = useSession();
  const { returnTo, useSaved } = useLocalSearchParams<{ returnTo?: string; useSaved?: string }>();
  useEffect(() => {
    if (returnTo) set({ returnTo });
  }, [returnTo, set]);
  // "Welcome back": the number of the login kept on this phone. The code still proves it is theirs.
  const savedPhone = useSaved ? saved?.phone : undefined;
  useEffect(() => {
    if (!savedPhone) return;
    const { country: c, digits } = parseTyped(savedPhone, INDIA);
    set({ country: c, phone: digits });
  }, [savedPhone, set]);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const valid = isValidMobile(country, phone);
  // Only India has a fixed length, so only there can we tell a finished number is wrong.
  const invalid = country === INDIA && phone.length === 10 && !valid;

  const getOtp = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await sendOtp(toE164(country, phone));
      router.push('/onboarding/otp');
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // Still takes the press (a `disabled` Pressable would swallow it) so we can say why.
  const social = () => showToast('Google and Apple sign-in are coming soon');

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
          <CtaRow label={busy ? 'Sending…' : 'Get OTP'} onPress={getOtp} disabled={!valid || busy} />
          <View style={styles.divider}>
            <View style={styles.line} />
            <T size={11} w={800} em={0.32} color={ob.white60}>
              OR CONTINUE WITH
            </T>
            <View style={styles.line} />
          </View>
          <View style={styles.socialRow}>
            <PressScale
              scale={0.97}
              onPress={social}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              accessibilityState={{ disabled: true }}
              accessibilityHint="Coming soon"
              wrapStyle={styles.soon}
              style={styles.social}
            >
              <GoogleG />
            </PressScale>
            <PressScale
              scale={0.97}
              onPress={social}
              accessibilityRole="button"
              accessibilityLabel="Continue with Apple"
              accessibilityState={{ disabled: true }}
              accessibilityHint="Coming soon"
              wrapStyle={styles.soon}
              style={styles.social}
            >
              <Ionicons name="logo-apple" size={28} color={ob.black} />
            </PressScale>
          </View>
          <T size={11.5} color={ob.white50} align="center" lh={16}>
            By continuing you agree to our Terms and Privacy Policy
          </T>
        </>
      }
    >
      <Title>{"What's your\nmobile number?"}</Title>
      <Sub>{"We'll send a 6-digit OTP to verify it"}</Sub>

      <View style={[styles.field, { borderBottomColor: focused ? ob.lime : ob.white30 }]}>
        <Pressable
          onPress={() => setPicking(true)}
          disabled={busy}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Country: ${country.name}, plus ${country.dial}`}
          accessibilityHint="Opens the list of countries"
          style={styles.country}
        >
          <T size={22} maxFontSizeMultiplier={1}>
            {flag(country.iso)}
          </T>
          <T size={24} w={700} color={ob.white72} maxFontSizeMultiplier={1}>
            +{country.dial}
          </T>
          <Ionicons name="chevron-down" size={16} color={ob.white55} />
        </Pressable>
        <TextInput
          value={formatNational(country, phone)}
          onChangeText={(v) => {
            const typed = parseTyped(v, country);
            set({ country: typed.country, phone: typed.digits });
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={getOtp}
          placeholder={country === INDIA ? '00000 00000' : 'Mobile number'}
          placeholderTextColor={ob.white22}
          keyboardType="phone-pad"
          editable={!busy}
          textContentType="telephoneNumber"
          autoComplete="tel-national"
          maxLength={20} // room to paste "+91 98765 43210"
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
      <CountrySheet visible={picking} selected={country} onPick={(c) => set({ country: c, phone: parseTyped(phone, c).digits })} onClose={() => setPicking(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 18 },
  soon: { opacity: 0.5 },
  field: { marginTop: 40, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2.5, paddingBottom: 8 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, fontFamily: fontFamily.bodyHeavy, fontSize: 26, letterSpacing: 1, color: ob.white, paddingVertical: 4 },
  error: { marginTop: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: ob.white20 },
  socialRow: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  social: { width: 56, height: 56, borderRadius: 28, backgroundColor: ob.white, alignItems: 'center', justifyContent: 'center' },
});
