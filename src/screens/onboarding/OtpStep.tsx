import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { otpChannel, otpResendAt, resendOtp, verifyOtp } from '@/services/auth';
import { authErrorMessage } from '@/services/authErrors';
import { formatNational, toE164 } from '@/services/phone';
import { countdownText, INITIAL, nextRouteAfterVerify, useOnboarding } from '@/state/onboarding';
import { useSession } from '@/state/session';
import { ApiError } from '@/api/errors';
import { isActiveSport } from '@/data/types';
import { ob } from '@/theme';
import { BackButton, CtaRow, Progress, Screen, Sub, T, Title } from './kit';

const LEN = 6;
/** Whole seconds until a new code may be asked for. From a fixed time, so it stays right after a trip to the SMS app. */
const secondsLeft = () => Math.max(0, Math.ceil((otpResendAt() - Date.now()) / 1000));
const haptic = (t: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(t).catch(() => {});
};

/**
 * Step 2 of 2: six OTP boxes driven by one hidden input (so typing, Backspace,
 * paste and iOS one-time-code autofill all just work). Each entered digit lights
 * its box Neon Lime; the arrow enables only at 6 digits and verifies only when tapped.
 */
export function OtpStep() {
  const { country, phone, set, showToast } = useOnboarding();
  const number = toE164(country, phone);
  const { signIn } = useSession();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [state, setState] = useState<'idle' | 'checking' | 'ok'>('idle');
  const [left, setLeft] = useState(secondsLeft);
  const [resending, setResending] = useState(false);
  const [locked, setLocked] = useState(false); // too many wrong tries: wait for a new code
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(secondsLeft()), 1000);
    return () => clearTimeout(t);
  }, [left]);
  // Back from the SMS app: timers may have been paused, so read the clock again.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setLeft(secondsLeft());
    });
    return () => sub.remove();
  }, []);

  const verify = async (value: string) => {
    if (value.length !== LEN || state !== 'idle' || locked) return;
    setState('checking');
    let res: Awaited<ReturnType<typeof verifyOtp>>;
    try {
      res = await verifyOtp(number, value);
    } catch (e) {
      haptic(Haptics.NotificationFeedbackType.Error);
      showToast(authErrorMessage(e));
      setState('idle'); // offline: keep the typed code so Verify can be tapped again
      return;
    }
    if (res.ok) {
      const next = nextRouteAfterVerify(res);
      setState('ok');
      haptic(Haptics.NotificationFeedbackType.Success);
      signIn(res.user, res.profileComplete);
      // Pre-fill About you and the sports, and let Done greet a returning player by name.
      set({ name: res.user.name, dob: res.user.dob ?? INITIAL.dob, gender: res.user.gender ?? null, sports: (res.user.skills ?? []).filter((s) => isActiveSport(s.sport)), isGuest: false });
      setTimeout(() => router.push(next), 400);
    } else {
      haptic(Haptics.NotificationFeedbackType.Error);
      const d = 350 / 6;
      shake.set(
        withSequence(
          withTiming(-6, { duration: d }),
          withTiming(6, { duration: d }),
          withTiming(-6, { duration: d }),
          withTiming(6, { duration: d }),
          withTiming(-3, { duration: d }),
          withTiming(0, { duration: d }),
        ),
      );
      setCode('');
      setState('idle');
      showToast(authErrorMessage(new ApiError(0, res.code, res.message)));
      if (res.code === 'OTP_ATTEMPTS_EXCEEDED') setLocked(true);
      else input.current?.focus();
    }
  };

  const onChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, LEN);
    setCode(digits);
  };

  const resend = async () => {
    if (resending || state !== 'idle') return;
    setResending(true);
    try {
      await resendOtp(number);
      setLocked(false);
      setCode('');
      setLeft(secondsLeft());
      showToast('New code sent');
      input.current?.focus();
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setResending(false);
    }
  };

  const ok = state === 'ok';
  const active = Math.min(code.length, LEN - 1);

  return (
    <Screen
      header={
        <View style={styles.head}>
          <BackButton />
          <Progress filled={2} />
        </View>
      }
      footer={<CtaRow label={state === 'checking' ? 'Checking…' : 'Verify'} onPress={() => verify(code)} disabled={code.length !== LEN || state !== 'idle' || locked} />}
    >
      <Title>Enter the OTP</Title>
      <Sub>
        {otpChannel() === 'whatsapp' ? 'Sent on WhatsApp to' : 'Sent to'} +{country.dial} {formatNational(country, phone)} ·{' '}
        <T size={15} w={700} color={ob.lime} style={styles.edit} onPress={() => router.back()} accessibilityRole="link" accessibilityLabel="Edit mobile number">
          Edit
        </T>
      </Sub>

      <Pressable onPress={() => input.current?.focus()} accessibilityLabel={`One-time code, ${code.length} of ${LEN} digits entered`} style={styles.boxesWrap}>
        <Animated.View style={[styles.boxes, shakeStyle]}>
          {Array.from({ length: LEN }, (_, i) => {
            const isFocus = focused && !ok && i === active && state === 'idle' && code.length < LEN;
            const filled = i < code.length;
            return (
              <View key={i} style={[styles.box, isFocus && styles.boxFocus, filled && styles.boxFilled, ok && styles.boxOk]}>
                <T size={26} w={800} color={ok ? ob.ink : filled ? ob.lime : ob.white} maxFontSizeMultiplier={1}>
                  {code[i] ?? ''}
                </T>
              </View>
            );
          })}
        </Animated.View>
        <TextInput
          ref={input}
          value={code}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={LEN}
          autoFocus
          caretHidden
          editable={state === 'idle'}
          style={styles.hidden}
          accessibilityLabel="One-time code"
        />
      </Pressable>

      <View style={styles.resendRow}>
        <T size={14} color={ob.white65}>
          {"Didn't get it?"}
        </T>
        {left > 0 ? (
          <T size={14} w={700} color={ob.lime60}>
            Resend in {countdownText(left)}
          </T>
        ) : (
          <Pressable onPress={resend} disabled={resending} hitSlop={12} accessibilityRole="button" accessibilityLabel="Resend OTP">
            <T size={14} w={800} color={resending ? ob.lime60 : ob.lime}>
              {resending ? 'Sending…' : 'Resend OTP'}
            </T>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 18 },
  edit: { textDecorationLine: 'underline' },
  boxesWrap: { marginTop: 36 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 64, borderRadius: 14, backgroundColor: ob.white8, borderWidth: 2, borderColor: ob.white22, alignItems: 'center', justifyContent: 'center' },
  boxFocus: { borderColor: ob.lime60 },
  // Entered digit: box lights up Neon Lime (border + tint + soft glow).
  boxFilled: { borderColor: ob.lime, backgroundColor: ob.lime14, boxShadow: `0px 0px 14px ${ob.lime40}` },
  boxOk: { backgroundColor: ob.lime, borderColor: ob.lime },
  // Real input sits over the boxes, invisible, so taps focus it and the OS can autofill.
  hidden: { outlineWidth: 0, position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.011, color: ob.blue },
  resendRow: { marginTop: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
});
