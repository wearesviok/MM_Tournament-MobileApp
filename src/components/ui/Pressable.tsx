import { Pressable as RNPressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed (ignored when Reduce Motion is on). */
  pressedScale?: number;
};

/** Pressable with restrained press feedback: slight dim + scale. */
export function PressableScale({ style, pressedScale = 0.98, ...rest }: PressableScaleProps) {
  const reduced = useReducedMotion();
  return (
    <RNPressable
      {...rest}
      style={({ pressed }) => [
        style,
        pressed && { opacity: 0.88 },
        pressed && !reduced && { transform: [{ scale: pressedScale }] },
      ]}
    />
  );
}
