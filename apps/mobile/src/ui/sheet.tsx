// What comes up over a screen: a panel from the bottom for one choice (a
// date, a tee time, a format, the players to invite), and the short question
// in the middle of it.
//
// A screen has ONE <Overlay> — React Native's Modal, so the phone's back
// button closes it and a screen reader stays inside it — and puts a <Sheet>
// or a <Dialog> in it. Going from one to the next (a question whose answer
// opens a picker) only swaps what the overlay holds: a second Modal opened
// while the first is still closing does not come up on iOS. A panel is
// mounted only while it is open, so what a member typed in it starts fresh
// the next time.
//
// Since step 1 of «smooth» the overlay moves as the phone's own sheets do:
// a panel slides up on a spring and the screen behind dims with it; it
// slides back down when it closes (the overlay keeps what it held until it
// is gone), and a finger can pull it down by its top — the grabber and the
// title — to close it. A question grows in from a little smaller.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { CloseIcon } from './icons';
import { IconButton } from './kit';
import { haptic, LEAVE, SPRING_PANEL } from './motion';

/** How far the overlay is open (0 shut, 1 open) and how far a finger has pulled its panel down. */
type Motion = { open: SharedValue<number>; drag: SharedValue<number> };
const MotionOf = createContext<Motion | null>(null);

/** How far down a panel is pulled, or how fast, before letting go closes it. */
const CLOSE_PULL = 96;
const CLOSE_SPEED = 800;

/** The layer a <Sheet> or a <Dialog> comes up in. Give it nothing and it goes. */
export function Overlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const showing = !!children;
  // What the overlay held, kept while it slides away after it is given nothing.
  const held = useRef<ReactNode>(null);
  if (showing) held.current = children;
  // The Modal stays up from the first open until the panel is out of sight.
  const [up, setUp] = useState(showing);
  if (showing && !up) setUp(true);

  useEffect(() => {
    if (showing) {
      drag.value = 0;
      open.value = withSpring(1, SPRING_PANEL);
    } else {
      open.value = withTiming(0, LEAVE, (done) => {
        'worklet';
        if (done) scheduleOnRN(setUp, false);
      });
    }
  }, [showing, open, drag]);

  return (
    <Modal visible={showing || up} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <MotionOf.Provider value={{ open, drag }}>
          {/* A panel on its way out takes no more presses. */}
          <View style={{ flex: 1 }} pointerEvents={showing ? 'auto' : 'none'}>{showing ? children : held.current}</View>
        </MotionOf.Provider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function useMotion(): Motion {
  const m = useContext(MotionOf);
  // Outside an Overlay (a picture of a panel, a test): drawn open, still.
  const open = useSharedValue(1);
  const drag = useSharedValue(0);
  return m ?? { open, drag };
}

/** The dimmed screen behind: it fades with the panel, and a press on it closes. */
function Scrim({ onClose }: { onClose: () => void }) {
  const { open } = useMotion();
  const look = useAnimatedStyle(() => ({ opacity: interpolate(open.value, [0, 1], [0, 1], Extrapolation.CLAMP) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.scrimInk, look]}>
      {/* A screen reader uses the button beside the title. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
    </Animated.View>
  );
}

/**
 * A panel from the bottom edge. `tall` takes nearly the whole screen, for a
 * list with a search field: the field stays in view above the keyboard.
 * `top` is what does not scroll, under the title; `footer` what stays under
 * the list. The title has one line and is cut short past it, unless the
 * panel says how many it may take (`titleLines`; 0: as many as it needs —
 * for a title that is said nowhere else, a member's name).
 */
export function Sheet({ title, hint, top, footer, tall = false, titleLines = 1, onClose, children }: {
  title: string; hint?: string; top?: ReactNode; footer?: ReactNode; tall?: boolean; titleLines?: number; onClose: () => void; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { open, drag } = useMotion();

  const close = () => { haptic.snap(); onClose(); };
  // Pulled by its top: down follows the finger, up gives only a little.
  const pull = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      'worklet';
      drag.value = e.translationY > 0 ? e.translationY : e.translationY * 0.15;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > CLOSE_PULL || e.velocityY > CLOSE_SPEED) scheduleOnRN(close);
      else drag.value = withSpring(0, { ...SPRING_PANEL, velocity: e.velocityY });
    },
  });

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(open.value, [0, 1], [height, 0], Extrapolation.CLAMP) + drag.value }],
  }));

  return (
    <KeyboardAvoidingView behavior="padding" style={s.bottom}>
      <Scrim onClose={onClose} />
      <Animated.View style={[s.panel, tall ? s.tall : s.short, { paddingBottom: Math.max(insets.bottom, 12) }, slide]} accessibilityViewIsModal>
        <GestureDetector gesture={pull}>
          <View>
            <View style={s.grabber} accessible={false} importantForAccessibility="no-hide-descendants" />
            <View style={s.head}>
              <Text style={[s.title, titleLines !== 1 && s.titleLong]} accessibilityRole="header" numberOfLines={titleLines}>{title}</Text>
              <IconButton label={t('close')} onPress={onClose}><CloseIcon color={color.ink} /></IconButton>
            </View>
            {hint ? <Text style={s.hint}>{hint}</Text> : null}
          </View>
        </GestureDetector>
        {top}
        <ScrollView
          style={tall ? { flex: 1 } : undefined} contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView>
        {footer ? <View style={s.foot}>{footer}</View> : null}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

/** A question to answer before going on: a title, a line or two, and the answers as buttons. */
export function Dialog({ title, text, onClose, children }: { title: string; text?: string; onClose: () => void; children?: ReactNode }) {
  const { open } = useMotion();
  const grow = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0, 0.6], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(open.value, [0, 1], [0.94, 1], Extrapolation.CLAMP) }],
  }));
  return (
    <View style={s.middle}>
      <Scrim onClose={onClose} />
      <Animated.View style={[s.dialog, grow]} accessibilityViewIsModal>
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {text ? <Text style={s.dialogText}>{text}</Text> : null}
        <View style={{ gap: 8, paddingTop: 4 }}>{children}</View>
      </Animated.View>
    </View>
  );
}

const SCRIM = 'rgba(11, 31, 51, 0.55)';
const s = StyleSheet.create({
  bottom: { flex: 1, justifyContent: 'flex-end' },
  scrimInk: { backgroundColor: SCRIM },
  panel: { backgroundColor: color.tile, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.field, marginTop: 6, marginBottom: 2 },
  short: { maxHeight: '88%' },
  tall: { height: '92%' },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingLeft: 16, paddingRight: 4 },
  title: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  // A title of several lines keeps the room over and under it that one line has in the head's 48.
  titleLong: { paddingVertical: 13 },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, paddingHorizontal: 16, paddingBottom: 10 },
  body: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  foot: { paddingHorizontal: 16, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: color.tile, borderRadius: 14, padding: 16, gap: 8 },
  dialogText: { fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.ink },
});
