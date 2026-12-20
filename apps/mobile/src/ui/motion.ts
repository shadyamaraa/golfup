// How the app moves (step 1 of «smooth»): one set of springs and the
// phone's small taps, so every panel, button and list moves alike.
//
// A spring, not a fixed time: what a finger lets go of keeps the speed it
// had and settles, as the phone's own sheets and lists do. Where the phone
// is set to reduce motion, Reanimated keeps the end and drops the way there.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { WithSpringConfig, WithTimingConfig } from 'react-native-reanimated';
import { Easing } from 'react-native-reanimated';

/** A panel coming up, a dragged panel going back: quick, no bounce past its place. */
export const SPRING_PANEL: WithSpringConfig = { damping: 30, stiffness: 320, mass: 1, overshootClamping: true };
/** A pressed thing coming back to its size: a little give. */
export const SPRING_PRESS: WithSpringConfig = { damping: 18, stiffness: 420, mass: 0.6 };
/** Going away is quicker than coming: nobody waits for a panel to leave. */
export const LEAVE: WithTimingConfig = { duration: 190, easing: Easing.in(Easing.cubic) };
/** Something new on the screen (a list that has come): a short fade. */
export const ARRIVE_MS = 220;

const native = Platform.OS === 'ios' || Platform.OS === 'android';

/** The phone's taps. Nothing on the web, and a phone that cannot is not asked twice. */
export const haptic = {
  /** A button that does something: the lightest knock. */
  tap() { if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); },
  /** A choice among several (a chip, a tab): the selection tick. */
  select() { if (native) Haptics.selectionAsync().catch(() => {}); },
  /** A panel dragged far enough to close. */
  snap() { if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); },
};
