import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, TextInput, View, type LayoutRectangle, type ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { flag, INDIA } from '@/data/countries';
import { isActiveSport } from '@/data/types';
import { sendOtp } from '@/services/auth';
import { authErrorMessage } from '@/services/authErrors';
import { formatNational, isValidMobile, parseTyped, toE164 } from '@/services/phone';
import { INITIAL, nextRouteAfterVerify, useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { fontFamily, ob } from '@/theme';
import { CountrySheet } from './CountrySheet';
import { BackButton, CtaRow, PressScale, Progress, Screen, Sub, T, Title } from './kit';
import { OTP_LEN, OtpSection, useOtpCode } from './OtpSection';
import { VERIFIED_MS, VerifiedOverlay } from './VerifiedOverlay';

/** Multicolour Google "G" (brand mark). */
function GoogleG() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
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

/**
 * Log in on one page: country (India unless changed) + mobile number, then "Get OTP" locks the number (Edit opens it
 * again) and the code boxes appear below. A right code turns the whole page into "Verified" and the next page opens by
 * itself. Google / Apple are shown but not available yet.
 */
export function PhoneStep() {
  const { country, phone, set, showToast } = useOnboarding();
  const { saved, signIn } = useSession();
  const { returnTo, useSaved, signIn: signingIn } = useLocalSearchParams<{ returnTo?: string; useSaved?: string; /** "Sign in" was tapped, not "Create account". */ signIn?: string }>();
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
  const [sent, setSent] = useState(false);
  const [merging, setMerging] = useState<LayoutRectangle | null>(null);
  const numberInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const boxes = useRef<React.ComponentRef<typeof View>>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const number = toE164(country, phone);
  const valid = isValidMobile(country, phone);
  // Only India has a fixed length, so only there can we tell a finished number is wrong.
  const invalid = country === INDIA && phone.length === 10 && !valid;

  const otp = useOtpCode(number, (res, resetCode) => {
    const next = nextRouteAfterVerify(res);
    boxes.current?.measureInWindow((x, y, width, height) => setMerging({ x, y, width, height }));
    Keyboard.dismiss();
    signIn(res.user, res.profileComplete);
    // Pre-fill About you and the sports, and let Done greet a returning player by name.
    set({ name: res.user.name, dob: res.user.dob ?? INITIAL.dob, gender: res.user.gender ?? null, sports: (res.user.skills ?? []).filter((s) => isActiveSport(s.sport)), isGuest: false });
    setTimeout(() => {
      // A returning player: Welcome takes over the Verified page in place, without a page slide.
      if (next === '/onboarding/done') router.push({ pathname: next, params: { verified: '1' } });
      else {
        if (signingIn && res.isNewUser) showToast('No account with this number yet. Let’s create one.');
        router.push(next);
      }
      // Once this page is covered, put it back to the number, for anyone who comes Back to it.
      setTimeout(() => {
        setMerging(null);
        setSent(false);
        resetCode();
      }, 700);
    }, VERIFIED_MS);
  });
  const checking = otp.state !== 'idle';

  const getOtp = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      const result = await sendOtp(number);
      otp.reset();
      setSent(true);
      if (result === 'already-sent') showToast('We already sent you a code. Enter it below.');
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const edit = () => {
    if (checking) return;
    otp.reset();
    setSent(false);
    setTimeout(() => numberInput.current?.focus(), 50); // once it is editable again
  };

  // Android Back: from the code to the number first, and nowhere while the code is being checked.
  const onHardwareBack = useRef(edit);
  useEffect(() => {
    onHardwareBack.current = edit;
  });
  useFocusEffect(
    useCallback(() => {
      if (!sent) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onHardwareBack.current();
        return true;
      });
      return () => sub.remove();
    }, [sent]),
  );

  // With the keyboard up, small phones have no room for everything: keep the number and the code in view.
  useEffect(() => {
    if (!sent) return;
    const show = () => scroll.current?.scrollToEnd({ animated: true });
    const t = setTimeout(show, 120);
    const sub = Keyboard.addListener('keyboardDidShow', show);
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [sent]);

  // Still takes the press (a `disabled` Pressable would swallow it) so we can say why.
  const social = () => showToast('Google and Apple sign-in are coming soon');

  return (
    <View style={styles.page}>
      <Screen
        scrollRef={scroll}
        header={
          <View style={styles.head}>
            <BackButton onPress={sent ? edit : undefined} />
            <Progress filled={sent ? 2 : 1} />
          </View>
        }
        footer={
          sent ? (
            <CtaRow label={otp.state === 'checking' || otp.state === 'ok' ? 'Checking…' : 'Verify'} onPress={otp.verify} disabled={otp.code.length !== OTP_LEN || checking || otp.locked} />
          ) : (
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
                  accessibilityHint="Coming soon"
                  style={styles.social}
                >
                  <GoogleG />
                </PressScale>
                <PressScale
                  scale={0.97}
                  onPress={social}
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Apple"
                  accessibilityHint="Coming soon"
                  style={styles.social}
                >
                  <Ionicons name="logo-apple" size={22} color={ob.black} />
                </PressScale>
              </View>
              <T size={11.5} color={ob.white50} align="center" lh={16}>
                By continuing you agree to our Terms and Privacy Policy
              </T>
            </>
          )
        }
      >
        <Title>{"What's your\nmobile number?"}</Title>
        <Sub>{signingIn ? 'Use the number of your account. The OTP is all you need to sign in.' : "We'll send a 6-digit OTP to verify it"}</Sub>

        <View style={[styles.field, { borderBottomColor: sent ? ob.white18 : focused ? ob.lime : ob.white30 }]}>
          <Pressable
            onPress={() => setPicking(true)}
            disabled={busy || sent}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Country: ${country.name}, plus ${country.dial}`}
            accessibilityHint="Opens the list of countries"
            style={styles.country}
          >
            <T size={22} maxFontSizeMultiplier={1}>
              {flag(country.iso)}
            </T>
            <T size={24} w={700} color={sent ? ob.white50 : ob.white72} maxFontSizeMultiplier={1}>
              +{country.dial}
            </T>
            {!sent && <Ionicons name="chevron-down" size={16} color={ob.white55} />}
          </Pressable>
          <TextInput
            ref={numberInput}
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
            editable={!busy && !sent}
            textContentType="telephoneNumber"
            autoComplete="tel-national"
            maxLength={20} // room to paste "+91 98765 43210"
            autoFocus
            selectionColor={ob.lime}
            accessibilityLabel="Mobile number"
            style={[styles.input, sent && styles.inputLocked]}
          />
          {sent && (
            <PressScale onPress={edit} disabled={checking} accessibilityRole="button" accessibilityLabel="Edit mobile number" hitSlop={4} style={styles.edit}>
              <Ionicons name="pencil" size={18} color={ob.lime} />
            </PressScale>
          )}
        </View>
        {sent && <OtpSection number={number} otp={otp} boxesRef={boxes} hideBoxes={!!merging} />}
        {invalid && (
          <T size={13} w={600} color={ob.lime} style={styles.error} accessibilityLiveRegion="polite">
            Enter a valid Indian mobile number
          </T>
        )}
        <CountrySheet visible={picking} selected={country} onPick={(c) => set({ country: c, phone: parseTyped(phone, c).digits })} onClose={() => setPicking(false)} />
      </Screen>
      {merging && <VerifiedOverlay from={merging} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  head: { gap: 18 },
  field: { marginTop: 40, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2.5, paddingBottom: 8 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  input: { outlineWidth: 0, outlineStyle: 'solid', flex: 1, minWidth: 0, fontFamily: fontFamily.bodyHeavy, fontSize: 26, letterSpacing: 1, color: ob.white, paddingVertical: 4 },
  inputLocked: { color: ob.white50, fontSize: 22, letterSpacing: 0 },
  edit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: ob.lime14 },
  error: { marginTop: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: ob.white20 },
  socialRow: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  social: { width: 44, height: 44, borderRadius: 22, backgroundColor: ob.white, alignItems: 'center', justifyContent: 'center' },
});
