// A wheel to pick one of a list by scrolling it, as a phone's own clock
// does (the owner's word of 2026-12-21: the minutes scrolled, or typed, not
// sixty buttons). The middle row is the one chosen; a row pressed is
// scrolled to the middle and chosen. Read aloud, it is one control whose
// value goes up and down.
import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { color, font, radius } from '../theme/tokens';

/** One row's height, and how many rows show: the chosen in the middle, two over it and two under. */
export const WHEEL_ROW = 44;
const SHOWN = 5;

export function Wheel({ items, value, label, width = 76, onChange }: {
  items: string[]; value: string; label: string; width?: number; onChange: (value: string) => void;
}) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = Math.max(0, items.indexOf(value));
  // The row the wheel stands at now: a value changed from outside (typed) turns it; one it turned to itself does not.
  const standing = useRef(at);
  const turnTo = (i: number, animated: boolean) => { standing.current = i; ref.current?.scrollTo({ y: i * WHEEL_ROW, animated }); };
  useEffect(() => { if (standing.current !== at) turnTo(at, true); }, [at]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / WHEEL_ROW)));
    standing.current = i;
    if (items[i] !== value) onChange(items[i]);
  };
  const step = (by: number) => {
    const i = Math.max(0, Math.min(items.length - 1, at + by));
    turnTo(i, true);
    onChange(items[i]);
  };

  return (
    <View
      style={[s.wheel, { width }]}
      accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View pointerEvents="none" style={s.lens} />
      <ScrollView
        ref={ref} nestedScrollEnabled showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ROW} decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: WHEEL_ROW * ((SHOWN - 1) / 2) }}
        onLayout={() => turnTo(at, false)}
        onMomentumScrollEnd={settle} onScrollEndDrag={settle}
      >
        {items.map((item, i) => (
          <Pressable key={item} style={s.row} onPress={() => { turnTo(i, true); onChange(item); }} importantForAccessibility="no" accessibilityElementsHidden>
            <Text style={[s.text, item === value && s.on]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wheel: { height: WHEEL_ROW * SHOWN, overflow: 'hidden' },
  lens: {
    position: 'absolute', left: 0, right: 0, top: WHEEL_ROW * ((SHOWN - 1) / 2), height: WHEEL_ROW,
    borderRadius: radius.button, backgroundColor: color.cell, borderWidth: 1, borderColor: color.line,
  },
  row: { height: WHEEL_ROW, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: font.textMedium, fontSize: 20, color: color.muted, fontVariant: ['tabular-nums'] },
  on: { fontFamily: font.display, fontSize: 26, color: color.navyInk },
});
