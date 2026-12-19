import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { ApiError } from '@/api/errors';
import { otpChannel, otpResendAt, resendOtp, verifyOtp } from '@/services/auth';
import type { VerifyOutcome } from '@/services/auth.model';
import { authErrorMessage } from '@/services/authErrors';
import { countdownText, useOnboarding } from '@/state/onboarding';
import { ob } from '@/theme';
import { T } from './kit';

export const OTP_LEN = 6;
export const BOX_H = 60;
export const BOX_RADIUS = 14;
export const BOX_GAP = 8;
const LINE = 2.5;
/** The glow line is wider than the box border, so its drawing area reaches a little outside the box. */
const PAD = 5;
/** One lap of the neon line. The check never looks shorter than this, however fast the server is. */
const LAP_MS = 1100;
const CLOSE_MS = 420;
const WRONG_MS = 1100;

type OtpState = 'idle' | 'checking' | 'ok' | 'wrong';
type Verified = Extract<VerifyOutcome, { ok: true }>;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Whole seconds until a new code may be asked for. From a fixed time, so it stays right after a trip to the SMS app. */
const secondsLeft = () => Math.max(0, Math.ceil((otpResendAt() - Date.now()) / 1000));
const haptic = (t: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(t).catch(() => {});
};

/** The typed code and its check. `onVerified` runs once the neon line has closed round every box. */
export function useOtpCode(number: string, onVerified: (res: Verified, reset: () => void) => void) {
  const { showToast } = useOnboarding();
  const [code, setCode] = useState('');
  const [state, setState] = useState<OtpState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false); // too many wrong tries: wait for a new code
  const busy = useRef(false); // autofill can report the same six digits twice before a re-render

  const reset = () => {
    busy.current = false;
    setCode('');
    setError(null);
    setLocked(false);
    setState('idle');
  };

  const verify = async (value: string) => {
    if (value.length !== OTP_LEN || busy.current || locked) return;
    busy.current = true;
    setError(null);
    setState('checking');
    let res: VerifyOutcome;
    try {
      [res] = await Promise.all([verifyOtp(number, value), wait(LAP_MS)]);
    } catch (e) {
      haptic(Haptics.NotificationFeedbackType.Error);
      showToast(authErrorMessage(e));
      setState('idle'); // offline: keep the typed code so Verify can be tapped again
      busy.current = false;
      return;
    }
    if (res.ok) {
      setState('ok');
      haptic(Haptics.NotificationFeedbackType.Success);
      await wait(CLOSE_MS);
      onVerified(res, reset); // stays busy: reset() opens it again
      return;
    }
    haptic(Haptics.NotificationFeedbackType.Error);
    setError(authErrorMessage(new ApiError(0, res.code, res.message)));
    if (res.code === 'OTP_ATTEMPTS_EXCEEDED') setLocked(true);
    setState('wrong');
    await wait(WRONG_MS);
    setCode('');
    setState('idle');
    busy.current = false;
  };

  /** The sixth digit starts the check by itself. */
  const type = (v: string) => {
    if (busy.current) return;
    const digits = v.replace(/\D/g, '').slice(0, OTP_LEN);
    setCode(digits);
    if (digits) setError(null);
    if (digits.length === OTP_LEN) verify(digits);
  };

  return { code, state, error, locked, type, verify: () => verify(code), reset };
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** Neon line round one box: runs in circles while checking, then closes into a full border. */
function NeonLine({ state, index, width }: { state: OtpState; index: number; width: number }) {
  const reduced = useReducedMotion();
  const w = width - LINE;
  const h = BOX_H - LINE;
  const r = BOX_RADIUS - LINE / 2;
  const length = 2 * (w + h) - 8 * r + 2 * Math.PI * r;
  const run = useSharedValue(0);
  const close = useSharedValue(0);
  useEffect(() => {
    if (state !== 'checking' || reduced) return;
    run.set(0);
    run.set(withDelay(index * 60, withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear }), -1)));
    return () => cancelAnimation(run);
  }, [state, reduced, index, run]);
  useEffect(() => {
    close.set(state === 'ok' ? withTiming(1, { duration: reduced ? 0 : CLOSE_MS - 60, easing: Easing.out(Easing.cubic) }) : 0);
  }, [state, reduced, close]);
  const runProps = useAnimatedProps(() => ({ strokeDashoffset: -length * run.get() }));
  const closeProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - close.get()) }));
  const box = { x: PAD + LINE / 2, y: PAD + LINE / 2, width: w, height: h, rx: r, ry: r, fill: 'none' as const, stroke: ob.lime };
  if (state !== 'checking' && state !== 'ok') return null;
  return (
    <Svg width={width + PAD * 2} height={BOX_H + PAD * 2} style={styles.neon} pointerEvents="none">
      <AnimatedRect {...box} strokeWidth={LINE + 5} strokeOpacity={0.22} strokeLinecap="round" strokeDasharray={[length * 0.35, length * 0.65]} animatedProps={runProps} />
      <AnimatedRect {...box} strokeWidth={LINE} strokeLinecap="round" strokeDasharray={[length * 0.35, length * 0.65]} animatedProps={runProps} />
      {state === 'ok' && <AnimatedRect {...box} strokeWidth={LINE} strokeDasharray={[length, length]} animatedProps={closeProps} />}
    </Svg>
  );
}

/**
 * "Enter the OTP", shown under the locked mobile number. Six boxes driven by one hidden input, so typing,
 * Backspace, paste and iOS one-time-code autofill all just work.
 */
export function OtpSection({
  number,
  otp,
  boxesRef,
  hideBoxes,
}: {
  number: string;
  otp: ReturnType<typeof useOtpCode>;
  /** Measured when the boxes merge into the Verified box. */
  boxesRef: React.Ref<React.ComponentRef<typeof View>>;
  /** The Verified overlay has taken the boxes over. */
  hideBoxes: boolean;
}) {
  const { showToast } = useOnboarding();
  const reduced = useReducedMotion();
  const { code, state, error } = otp;
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(true);
  const [left, setLeft] = useState(secondsLeft);
  const [resending, setResending] = useState(false);
  const [boxW, setBoxW] = useState(0);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  // Own fade instead of `entering`: in a browser that keeps the section hidden at first, and a hidden field can't take focus.
  const appear = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    appear.set(withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
  }, [appear]);
  const appearStyle = useAnimatedStyle(() => ({ opacity: appear.get(), transform: [{ translateY: 22 * (1 - appear.get()) }] }));
  // After the number field has let go of the focus.
  useEffect(() => {
    const t = setTimeout(() => input.current?.focus(), 120);
    return () => clearTimeout(t);
  }, []);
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
  useEffect(() => {
    if (state !== 'wrong' || reduced) return;
    const step = (x: number) => withTiming(x, { duration: 60 });
    shake.set(withSequence(step(-6), step(6), step(-6), step(6), step(-3), step(0)));
  }, [state, reduced, shake]);

  const resend = async () => {
    if (resending || state !== 'idle') return;
    setResending(true);
    try {
      await resendOtp(number);
      otp.reset();
      setLeft(secondsLeft());
      showToast('New code sent');
      input.current?.focus();
    } catch (e) {
      showToast(authErrorMessage(e));
    } finally {
      setResending(false);
    }
  };

  const wrong = state === 'wrong';
  const quiet = state === 'checking' || state === 'ok'; // boxes step back, the neon line takes over
  const note = quiet ? 'Verifying…' : error;

  return (
    <Animated.View style={appearStyle}>
      <T size={24} w={900} accessibilityRole="header" style={styles.title}>
        Enter the OTP
      </T>
      {otpChannel() === 'whatsapp' && (
        <T size={14} color={ob.white72} style={styles.channel}>
          Sent on WhatsApp
        </T>
      )}
      <Pressable onPress={() => input.current?.focus()} accessible={false} style={[styles.boxesWrap, hideBoxes && styles.gone]}>
        <Animated.View style={shakeStyle}>
          <View ref={boxesRef} collapsable={false} style={styles.boxes}>
            {Array.from({ length: OTP_LEN }, (_, i) => {
              const filled = i < code.length;
              const here = focused && state === 'idle' && i === code.length;
              return (
                <View
                  key={i}
                  onLayout={i === 0 ? (e) => setBoxW(e.nativeEvent.layout.width) : undefined}
                  style={[styles.box, here && styles.boxHere, filled && !quiet && !wrong && styles.boxFilled, quiet && styles.boxQuiet, wrong && styles.boxWrong]}
                >
                  {filled && (
                    <Animated.View entering={reduced ? undefined : FadeInDown.duration(220)}>
                      <T size={26} w={800} color={wrong ? ob.error : quiet ? ob.white60 : ob.lime} maxFontSizeMultiplier={1}>
                        {code[i]}
                      </T>
                    </Animated.View>
                  )}
                  {boxW > 0 && <NeonLine state={state} index={i} width={boxW} />}
                </View>
              );
            })}
          </View>
        </Animated.View>
        <TextInput
          ref={input}
          value={code}
          onChangeText={otp.type}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LEN}
          autoFocus
          caretHidden
          style={styles.hidden}
          accessibilityLabel={`One-time code, ${code.length} of ${OTP_LEN} digits entered`}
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
          <Pressable onPress={resend} disabled={resending || state !== 'idle'} hitSlop={12} accessibilityRole="button" accessibilityLabel="Resend OTP">
            <T size={14} w={800} color={resending ? ob.lime60 : ob.lime}>
              {resending ? 'Sending…' : 'Resend OTP'}
            </T>
          </Pressable>
        )}
      </View>
      <T size={14} w={700} align="center" color={quiet ? ob.white72 : ob.error} style={styles.note} accessibilityLiveRegion="polite">
        {note ?? ''}
      </T>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 28 },
  channel: { marginTop: 4 },
  boxesWrap: { marginTop: 14 },
  gone: { opacity: 0 },
  boxes: { flexDirection: 'row', gap: BOX_GAP },
  box: { flex: 1, height: BOX_H, borderRadius: BOX_RADIUS, backgroundColor: ob.white8, borderWidth: 2, borderColor: ob.white22, alignItems: 'center', justifyContent: 'center' },
  boxHere: { borderColor: ob.lime60 },
  // Entered digit: box lights up Neon Lime (border + tint + soft glow).
  boxFilled: { borderColor: ob.lime, backgroundColor: ob.lime14, boxShadow: `0px 0px 14px ${ob.lime40}` },
  boxQuiet: { borderColor: ob.white10, backgroundColor: ob.white8 },
  boxWrong: { borderColor: ob.error, backgroundColor: ob.errorTint },
  // Children are placed inside the 2 px border, so step back over it too.
  neon: { position: 'absolute', left: -PAD - 2, top: -PAD - 2 },
  // Real input sits over the boxes, invisible, so taps focus it and the OS can autofill.
  hidden: { outlineWidth: 0, outlineStyle: 'solid', position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.011, color: ob.blue },
  resendRow: { marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  note: { minHeight: 20 },
});
