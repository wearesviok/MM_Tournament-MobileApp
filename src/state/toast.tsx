import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily, ob } from '@/theme';
import { useFontsReady } from './fontsReady';

type ToastCtx = { show: (msg: string) => void };
const Ctx = createContext<ToastCtx | null>(null);

/** App-wide toast: deep pill, lime text, top of the screen, 1.8 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const fonts = useFontsReady();
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(m);
    timer.current = setTimeout(() => setMsg(null), 1800);
  }, []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {msg && (
        <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(200)} pointerEvents="none" style={[styles.wrap, { top: insets.top + 10 }]} accessibilityLiveRegion="polite">
          <View style={styles.toast}>
            <Text style={[styles.text, fonts ? { fontFamily: fontFamily.bodyHeavy } : { fontWeight: '800' }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {msg}
            </Text>
          </View>
        </Animated.View>
      )}
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside <ToastProvider>');
  return c;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 100 },
  toast: { backgroundColor: ob.deep, borderRadius: 22, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', maxWidth: '90%' },
  text: { color: ob.lime, fontSize: 14 },
});
