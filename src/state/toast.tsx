import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ch, fontFamily, ob } from '@/theme';
import { useFontsReady } from './fontsReady';

/** Optional inline action (e.g. Undo): the toast stays 5 s instead of 1.8 s and becomes tappable. */
export type ToastAction = { label: string; onPress: () => void };
/** `bottom`: show above the bottom edge instead of the top; `ms`: how long it stays;
 *  `bar`: full-width navy bar (18 px from the sides, 24 px from the bottom, lime check, white text, underlined lime link, 3 s);
 *  `lift`: the bar sits this much higher, clear of a fixed button or the dock; `alert`: not a success, so no check. */
export type ToastOptions = { bottom?: boolean; ms?: number; bar?: boolean; lift?: number; alert?: boolean };
type ToastCtx = { show: (msg: string, action?: ToastAction, opts?: ToastOptions) => void };
const Ctx = createContext<ToastCtx | null>(null);

/** App-wide toast: deep pill, lime text, top of the screen, 1.8 s (5 s with an action such as Undo). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const fonts = useFontsReady();
  const [msg, setMsg] = useState<string | null>(null);
  const [action, setAction] = useState<ToastAction | null>(null);
  const [bottom, setBottom] = useState(false);
  const [bar, setBar] = useState(false);
  const [look, setLook] = useState({ lift: 0, alert: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(null);
    setAction(null);
  }, []);
  const show = useCallback(
    (m: string, a?: ToastAction, o?: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setMsg(m);
      setAction(a ?? null);
      setBottom(!!o?.bottom || !!o?.bar);
      setBar(!!o?.bar);
      setLook({ lift: o?.lift ?? 0, alert: !!o?.alert });
      timer.current = setTimeout(hide, o?.ms ?? (o?.bar ? 3000 : a ? 5000 : 1800));
    },
    [hide],
  );
  const value = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {msg && bar && (
        <Animated.View
          entering={FadeInDown.duration(220)}
          exiting={FadeOutDown.duration(200)}
          pointerEvents="box-none"
          style={[styles.barWrap, { bottom: insets.bottom + 24 + look.lift }]}
          accessibilityLiveRegion="polite"
          role="status"
        >
          <View style={styles.bar}>
            <Ionicons name={look.alert ? 'alert-circle' : 'checkmark-circle'} size={22} color={ch.neon} />
            <Text style={[styles.barText, fonts ? { fontFamily: fontFamily.bodySemiBold } : { fontWeight: '600' }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {msg}
            </Text>
            {action && (
              <Pressable
                onPress={() => {
                  hide();
                  action.onPress();
                }}
                accessibilityRole="link"
                accessibilityLabel={action.label}
                hitSlop={10}
              >
                <Text style={[styles.barLink, fonts ? { fontFamily: fontFamily.bodyBold } : { fontWeight: '700' }]} maxFontSizeMultiplier={1.3}>
                  {action.label}
                </Text>
              </Pressable>
            )}
            <Pressable onPress={hide} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={10} style={styles.barClose}>
              <Ionicons name="close" size={20} color={ch.white} />
            </Pressable>
          </View>
        </Animated.View>
      )}
      {msg && !bar && (
        <Animated.View
          entering={(bottom ? FadeInDown : FadeInUp).duration(220)}
          exiting={(bottom ? FadeOutDown : FadeOutUp).duration(200)}
          pointerEvents={action ? 'box-none' : 'none'}
          style={[styles.wrap, bottom ? { bottom: insets.bottom + 24 } : { top: insets.top + 10 }]}
          accessibilityLiveRegion="polite"
        >
          <View style={[styles.toast, action && styles.withAction]}>
            <Text
              style={[styles.text, action && styles.flexText, fonts ? { fontFamily: fontFamily.bodyHeavy } : { fontWeight: '800' }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.3}
            >
              {msg}
            </Text>
            {action && (
              <Pressable
                onPress={() => {
                  hide();
                  action.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                hitSlop={8}
                style={styles.action}
              >
                <Text style={[styles.actionText, fonts ? { fontFamily: fontFamily.bodyHeavy } : { fontWeight: '800' }]} maxFontSizeMultiplier={1.3}>
                  {action.label}
                </Text>
              </Pressable>
            )}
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
  withAction: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 6 },
  flexText: { flexShrink: 1 },
  action: { minHeight: 36, minWidth: 64, paddingHorizontal: 14, borderRadius: 18, backgroundColor: ob.lime, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: ob.deep, fontSize: 14 },
  barWrap: { position: 'absolute', left: 18, right: 18, zIndex: 100 },
  bar: {
    backgroundColor: ch.navy,
    borderRadius: 16,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: ch.cardShadow,
  },
  barText: { flex: 1, color: ch.white, fontSize: 15 },
  barLink: { color: ch.neon, fontSize: 14, textDecorationLine: 'underline' },
  barClose: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginRight: -4 },
});
