import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { sendOtp, verifyOtp } from '@/services/auth';
import { formatMobile, useOnboarding } from '@/state/onboarding';
import { ob } from '@/theme';
import { BackButton, CtaRow, Progress, Screen, Sub, T, Title } from './kit';

const LEN = 4;
const RESEND_S = 30;
const haptic = (t: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(t).catch(() => {});
};

/**
 * Step 2 of 2: four OTP boxes driven by one hidden input (so typing, Backspace,
 * paste and iOS one-time-code autofill all just work). Each entered digit lights
 * its box Neon Lime; the arrow enables only at 4 digits and verifies only when tapped.
 */
export function OtpStep() {
  const { phone } = useOnboarding();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [state, setState] = useState<'idle' | 'checking' | 'ok'>('idle');
  const [left, setLeft] = useState(RESEND_S);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const verify = async (value: string) => {
    if (value.length !== LEN || state !== 'idle') return;
    setState('checking');
    const ok = await verifyOtp(phone, value);
    if (ok) {
      setState('ok');
      haptic(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => router.push('/onboarding/about'), 400);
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
      input.current?.focus();
    }
  };

  const onChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, LEN);
    setCode(digits);
  };

  const resend = () => {
    sendOtp(phone).catch(() => {});
    setLeft(RESEND_S);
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
      footer={<CtaRow label="Verify" onPress={() => verify(code)} disabled={code.length !== LEN || state !== 'idle'} />}
    >
      <Title>Enter the OTP</Title>
      <Sub>
        Sent to +91 {formatMobile(phone)} ·{' '}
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
                <T size={30} w={800} color={ok ? ob.ink : filled ? ob.lime : ob.white} maxFontSizeMultiplier={1}>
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
            Resend in 0:{String(left).padStart(2, '0')}
          </T>
        ) : (
          <Pressable onPress={resend} hitSlop={12} accessibilityRole="button" accessibilityLabel="Resend OTP">
            <T size={14} w={800} color={ob.lime}>
              Resend OTP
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
  boxes: { flexDirection: 'row', gap: 12 },
  box: { flex: 1, height: 72, borderRadius: 16, backgroundColor: ob.white8, borderWidth: 2, borderColor: ob.white22, alignItems: 'center', justifyContent: 'center' },
  boxFocus: { borderColor: ob.lime60 },
  // Entered digit: box lights up Neon Lime (border + tint + soft glow).
  boxFilled: { borderColor: ob.lime, backgroundColor: ob.lime14, boxShadow: `0px 0px 14px ${ob.lime40}` },
  boxOk: { backgroundColor: ob.lime, borderColor: ob.lime },
  // Real input sits over the boxes, invisible, so taps focus it and the OS can autofill.
  hidden: { outlineWidth: 0, position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.011, color: ob.blue },
  resendRow: { marginTop: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
});
