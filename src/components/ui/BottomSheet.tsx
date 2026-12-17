import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gutter, motion, radius, shadow, spacing, touch } from '@/theme';
import { Text } from './Text';

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  /** Hide the close (×) button, e.g. when the sheet has its own dismiss action. */
  hideClose?: boolean;
  accessibilityLabel?: string;
  /** Overlay colour (default: the app scrim). */
  scrimColor?: string;
  /** Extra sheet styles (padding, max height…) and grab-handle styles. */
  sheetStyle?: StyleProp<ViewStyle>;
  handleStyle?: StyleProp<ViewStyle>;
  /** Drag the handle / top of the sheet down to close. */
  swipeToClose?: boolean;
  /** A full-screen step drawn over the sheet, in the same modal (two modals at once can freeze iOS). */
  overlay?: ReactNode;
};

/**
 * Modal bottom sheet: scrim tap / Android back / × to dismiss.
 * Slides up (fade only under Reduce Motion).
 */
export function BottomSheet({ visible, onClose, children, title, hideClose, accessibilityLabel, scrimColor, sheetStyle, handleStyle, swipeToClose, overlay }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const p = useSharedValue(0);
  const drag = useSharedValue(0);
  // Mount as soon as it becomes visible (during render, not in an effect).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      drag.set(0);
      p.value = withTiming(1, { duration: motion.slow, easing: Easing.out(Easing.cubic) });
    } else if (mounted) {
      p.value = withTiming(0, { duration: motion.base, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const scrim = useAnimatedStyle(() => ({ opacity: p.value }));
  const sheet = useAnimatedStyle(() =>
    reduced ? { opacity: p.value, transform: [{ translateY: drag.value }] } : { transform: [{ translateY: (1 - p.value) * 420 + drag.value }] },
  );
  // Swipe down on the top of the sheet: past 90 pt (or a quick flick) closes, else springs back.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.set(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.8) onClose();
          else drag.set(withTiming(0, { duration: motion.base }));
        },
        onPanResponderTerminate: () => drag.set(withTiming(0, { duration: motion.base })),
      }),
    [drag, onClose],
  );

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimColor ? { backgroundColor: scrimColor } : null, scrim]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }, sheetStyle, sheet]}
          accessibilityViewIsModal={!overlay}
          accessibilityElementsHidden={!!overlay}
          importantForAccessibility={overlay ? 'no-hide-descendants' : 'auto'}
          accessibilityLabel={accessibilityLabel ?? title}
        >
          {swipeToClose ? (
            <View {...pan.panHandlers} style={styles.dragZone}>
              <View style={[styles.handle, handleStyle]} />
            </View>
          ) : (
            <View style={[styles.handle, handleStyle]} />
          )}
          {(title || !hideClose) && (
            <View style={styles.head}>
              <View style={styles.flex}>
                {title && (
                  <Text variant="h2" accessibilityRole="header">
                    {title}
                  </Text>
                )}
              </View>
              {!hideClose && (
                <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close} hitSlop={4}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              )}
            </View>
          )}
          {children}
        </Animated.View>
        {overlay ? <View style={StyleSheet.absoluteFill}>{overlay}</View> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: gutter,
    paddingTop: spacing.sm,
    boxShadow: shadow.sheet,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  dragZone: { alignSelf: 'stretch', marginTop: -10, paddingTop: 10, paddingBottom: 4, cursor: 'grab' },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: touch.min, marginBottom: spacing.sm },
  flex: { flex: 1 },
  close: {
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    marginRight: -spacing.xs,
  },
});
