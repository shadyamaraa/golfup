// Whether the phone asks for the screen to keep still: its «Reduce Motion»
// setting is on, or a screen reader is reading the screen aloud — and what
// moves by itself would be moved out from under it. Whatever slides on a
// timer asks this first.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useStill(): boolean {
  // Until the phone has answered, nothing moves by itself.
  const [still, setStill] = useState(true);
  useEffect(() => {
    let alive = true;
    const read = () => {
      Promise.all([AccessibilityInfo.isReduceMotionEnabled(), AccessibilityInfo.isScreenReaderEnabled()])
        .then(([reduce, reader]) => { if (alive) setStill(reduce || reader); })
        .catch(() => {});
    };
    read();
    const told = [
      AccessibilityInfo.addEventListener('reduceMotionChanged', read),
      AccessibilityInfo.addEventListener('screenReaderChanged', read),
    ];
    return () => { alive = false; for (const sub of told) sub.remove(); };
  }, []);
  return still;
}
