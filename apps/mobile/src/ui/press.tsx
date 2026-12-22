// A thing to press that answers the finger: it gives a little under it and
// springs back when let go, the way the phone's own buttons do — in place of
// the fade the app had. `haptic` adds the phone's tap on a press.
//
// The style is a plain style (not the function of `pressed` a Pressable
// takes): the press is drawn by the size, on the UI thread, and the screen
// is not drawn again for it.
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptic as phone, SPRING_PRESS } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How small it gets under the finger: 0.97 for a button, less for a long row. */
  scaleTo?: number;
  /** Dims a little too, for what has no edge of its own (an icon, a row). */
  dim?: boolean;
  haptic?: 'tap' | 'select' | false;
};

export function Press({ style, scaleTo = 0.97, dim = false, haptic = false, onPressIn, onPressOut, onPress, disabled, ...rest }: PressProps) {
  const down = useSharedValue(0);
  const look = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scaleTo) * down.value }],
    ...(dim ? { opacity: 1 - 0.35 * down.value } : null),
  }));
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => { down.value = withTiming(1, { duration: 90 }); onPressIn?.(e); }}
      onPressOut={(e) => { down.value = withSpring(0, SPRING_PRESS); onPressOut?.(e); }}
      onPress={onPress ? (e) => { if (haptic) phone[haptic](); onPress(e); } : undefined}
      style={[style, look]}
    />
  );
}
